// @ts-check
import fs from 'node:fs/promises';
import path from 'node:path';
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import keystatic from '@keystatic/astro';

// Keystatic's admin + API routes are server-rendered. GitHub Pages is static,
// so the CMS is only mounted while running `npm run dev`. Content is compiled
// to static HTML at build time (`npm run build` sets KEYSTATIC_DISABLED=1).
const isBuild = process.env.KEYSTATIC_DISABLED === '1';
const keystaticEnabled = !isBuild;

// The site is served from the custom domain at the root (ADR 0021), so no
// project-page subpath is needed anymore. Dev and production both use `/`.
const base = '/';

const githubProxyPath = '/__keystatic-github-proxy__';
const githubProxyHosts = ['api.github.com', 'raw.githubusercontent.com'];

// Keystatic's GitHub storage calls api.github.com and raw.githubusercontent.com
// directly from the browser. Safari/ad blockers can reject those cross-origin
// requests with `TypeError: Load failed` (shown as `[Network] Load failed`),
// which blocks saving entries. In dev, route them through the local dev server
// so the browser only talks to the same origin.
const githubProxyClientShim = `(() => {
  const prefixes = ['https://api.github.com/', 'https://raw.githubusercontent.com/'];
  const toProxy = (url) => '${githubProxyPath}?url=' + encodeURIComponent(url);
  const nativeFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (prefixes.some((prefix) => rawUrl.startsWith(prefix))) {
      const proxied = toProxy(rawUrl);
      if (typeof input === 'string' || input instanceof URL) return nativeFetch(proxied, init);
      return nativeFetch(new Request(proxied, input), init);
    }
    return nativeFetch(input, init);
  };
})();`;

const graphqlImagePayloadLimit = 1_200_000;
const imageExtensions = new Set(['jpg', 'jpeg', 'png', 'webp']);

/**
 * Keystatic sends new image uploads base64-encoded inside the GraphQL
 * `createCommitOnBranch` mutation. Large payloads (multi-megabyte photos) make
 * GitHub's edge close the upload with HTTP 499 before it finishes. For dev saves
 * with heavy image additions, downscale/recompress them with Sharp before
 * forwarding the mutation so the commit fits comfortably.
 * @param {Buffer} body
 * @param {URL} targetUrl
 */
async function compressLargeGraphqlImages(body, targetUrl) {
  if (targetUrl.pathname !== '/graphql' || body.length < graphqlImagePayloadLimit) {
    return body;
  }

  let payload;
  try {
    payload = JSON.parse(body.toString('utf8'));
  } catch {
    return body;
  }

  const additions = payload?.variables?.input?.fileChanges?.additions;
  if (!Array.isArray(additions) || additions.length === 0) return body;

  let totalImageBytes = 0;
  for (const addition of additions) {
    if (typeof addition?.path !== 'string' || typeof addition?.contents !== 'string') {
      continue;
    }
    const ext = addition.path.split('.').pop()?.toLowerCase();
    if (imageExtensions.has(ext)) {
      totalImageBytes += Math.floor((addition.contents.length * 3) / 4);
    }
  }
  if (totalImageBytes < graphqlImagePayloadLimit) return body;

  let sharp;
  try {
    ({ default: sharp } = await import('sharp'));
  } catch (error) {
    console.error('[keystatic-github-proxy] sharp unavailable', error);
    return body;
  }

  let changed = false;
  for (const addition of additions) {
    if (typeof addition?.path !== 'string' || typeof addition?.contents !== 'string') {
      continue;
    }
    const ext = addition.path.split('.').pop()?.toLowerCase();
    if (!imageExtensions.has(ext)) continue;

    const original = Buffer.from(addition.contents, 'base64');
    if (original.length < 200_000) continue;

    try {
      const image = sharp(original, { failOn: 'none' });
      const metadata = await image.metadata();
      let pipeline = image.rotate();
      if (metadata.width && metadata.width > 1920) {
        pipeline = pipeline.resize({ width: 1920, withoutEnlargement: true });
      }
      if (ext === 'jpg' || ext === 'jpeg') {
        pipeline = pipeline.jpeg({ quality: 82, mozjpeg: true });
      } else if (ext === 'png') {
        pipeline = pipeline.png({ compressionLevel: 9, palette: true, quality: 85 });
      } else if (ext === 'webp') {
        pipeline = pipeline.webp({ quality: 82, effort: 4 });
      }
      const compressed = await pipeline.toBuffer();
      if (compressed.length < original.length) {
        addition.contents = compressed.toString('base64');
        changed = true;
        console.log(
          `[keystatic-github-proxy] compressed ${addition.path}: ` +
            `${original.length}B -> ${compressed.length}B`,
        );
      }
    } catch (error) {
      console.error(
        `[keystatic-github-proxy] failed to compress ${addition.path}`,
        error,
      );
    }
  }

  return changed ? Buffer.from(JSON.stringify(payload), 'utf8') : body;
}

/**
 * Reads a Node request body into a Buffer.
 * @param {import('node:http').IncomingMessage} req
 */
async function readRequestBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

/**
 * Proxies same-origin Keystatic GitHub API calls to GitHub.
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 */
async function proxyKeystaticGitHubRequest(req, res) {
  const requestUrl = new URL(req.url ?? '/', 'http://localhost');
  const target = requestUrl.searchParams.get('url');
  if (!target) {
    res.statusCode = 400;
    res.end('Missing url');
    return;
  }

  let targetUrl;
  try {
    targetUrl = new URL(target);
  } catch {
    res.statusCode = 400;
    res.end('Invalid url');
    return;
  }

  if (
    targetUrl.protocol !== 'https:' ||
    !githubProxyHosts.includes(targetUrl.hostname)
  ) {
    res.statusCode = 400;
    res.end('Host not allowed');
    return;
  }

  /** @type {Record<string, string>} */
  const upstreamHeaders = {
    'user-agent': 'holimedicine-local-keystatic-proxy',
  };
  for (const name of [
    'authorization',
    'accept',
    'content-type',
    'if-none-match',
    'if-modified-since',
  ]) {
    const value = req.headers[name];
    if (typeof value === 'string') upstreamHeaders[name] = value;
  }

  const method = req.method ?? 'GET';
  /** @type {Buffer | undefined} */
  let body =
    method === 'GET' || method === 'HEAD' ? undefined : await readRequestBody(req);
  if (body && method === 'POST') {
    body = await compressLargeGraphqlImages(body, targetUrl);
  }

  try {
    const upstream = await fetch(targetUrl, {
      method,
      headers: upstreamHeaders,
      body: body ? new Uint8Array(body) : undefined,
    });
    console.log(
      `[keystatic-github-proxy] ${method} ${targetUrl.pathname} ` +
        `req=${body?.length ?? 0}B -> ${upstream.status} ${upstream.statusText}`,
    );
    res.statusCode = upstream.status;
    // Node falls back to the literal status message "unknown" for non-standard
    // status codes (e.g. Cloudflare 520-524), which urql surfaces as a useless
    // `[Network] unknown` banner. Always include the numeric status instead.
    res.statusMessage = (
      upstream.statusText && upstream.statusText !== 'unknown'
        ? `${upstream.status} ${upstream.statusText}`
        : `GitHub HTTP ${upstream.status}`
    ).replace(/[^\t\x20-\x7e]/g, '');
    for (const name of ['content-type', 'etag', 'cache-control']) {
      const value = upstream.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    const responseBody = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('content-length', responseBody.length);
    res.end(responseBody);
  } catch (error) {
    console.error('[keystatic-github-proxy] upstream request failed', error);
    res.statusCode = 502;
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    res.end(`GitHub proxy error: ${error instanceof Error ? error.message : error}`);
  }
}

// Injects the fetch shim before any client island hydrates. `transformIndexHtml`
// does not run for Astro's server-rendered `/keystatic` route, so the shim is
// added as an Astro `before-hydration` script instead (dev only — the integration
// is mounted only when Keystatic is enabled).
const keystaticGithubProxyIntegration = {
  name: 'keystatic-github-proxy',
  hooks: {
    'astro:config:setup': (
      /** @type {{ injectScript: (stage: 'before-hydration', content: string) => void }} */ {
        injectScript,
      },
    ) => {
      injectScript('before-hydration', githubProxyClientShim);
    },
  },
};

// The GitHub App OAuth callback is registered for `http://localhost:4321` only
// (ADR 0003). Keystatic builds `redirect_uri` from the request origin, so if the
// dev server is opened at `http://127.0.0.1:4321` GitHub rejects the login with
// `redirect_uri_mismatch`. Normalize the Host header on Keystatic API requests
// in dev so either address starts the OAuth flow with the registered callback.
/** @type {import('vite').Plugin} */
const keystaticDevHost = {
  name: 'keystatic-dev-host',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (req.url?.startsWith(githubProxyPath)) {
        await proxyKeystaticGitHubRequest(req, res);
        return;
      }

      const host = req.headers.host;
      if (
        host &&
        /^(?:127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host) &&
        req.url?.startsWith('/api/keystatic/')
      ) {
        req.headers.host = host.replace(/^(?:127\.0\.0\.1|\[::1\])/i, 'localhost');
      }
      next();
    });
  },
};

/**
 * Dev-only local queue for opinion-form submissions (ADR 0040).
 *
 * The production site is static (GitHub Pages), so the /opinie/ form cannot post
 * anywhere there yet. While running `astro dev` this middleware accepts
 * POST /api/opinie/, validates the payload, and writes the submission to
 * `.opinie-pending/<timestamp>.json` (gitignored) for manual moderation:
 * an accepted opinion becomes a `src/content/opinie/*.json` entry in Keystatic.
 * In production the form posts to PUBLIC_OPINIE_ENDPOINT_URL (e.g. a Cloudflare
 * Worker) when configured, or falls back to the visitor's mail client.
 */
const opinieLocalIntegration = {
  name: 'opinie-local-queue',
  hooks: {
    /** @param {{ server: import('vite').ViteDevServer }} ctx */
    'astro:server:setup': ({ server }) => {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost');
        if (req.method !== 'POST' || !['/api/opinie', '/api/opinie/'].includes(url.pathname)) {
          next();
          return;
        }

        const send = (/** @type {number} */ status, /** @type {unknown} */ payload) => {
          res.statusCode = status;
          res.setHeader('content-type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(payload));
        };

        let data;
        try {
          data = JSON.parse((await readRequestBody(req)).toString('utf8'));
        } catch {
          send(400, { ok: false, error: 'Nieprawidłowe dane formularza.' });
          return;
        }

        const fields = {
          firstName: String(data?.firstName ?? '').trim(),
          lastName: String(data?.lastName ?? '').trim(),
          email: String(data?.email ?? '').trim().toLowerCase(),
          rating: Number(data?.rating ?? 0),
          body: String(data?.body ?? '').trim(),
          usedService: data?.usedService === true,
          acceptTerms: data?.acceptTerms === true,
          consentRodo: data?.consentRodo === true,
          company: String(data?.company ?? ''),
        };

        const valid =
          fields.company === '' &&
          fields.firstName.length >= 1 &&
          fields.firstName.length <= 60 &&
          fields.lastName.length >= 1 &&
          fields.lastName.length <= 60 &&
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email) &&
          fields.email.length <= 120 &&
          Number.isInteger(fields.rating) &&
          fields.rating >= 1 &&
          fields.rating <= 5 &&
          fields.body.length >= 1 &&
          fields.body.length <= 1000 &&
          fields.usedService &&
          fields.acceptTerms &&
          fields.consentRodo;

        if (!valid) {
          send(400, { ok: false, error: 'Nieprawidłowe lub niekompletne zgłoszenie.' });
          return;
        }

        const now = new Date();
        const pending = {
          authorDisplay: `${fields.firstName} ${fields.lastName.charAt(0).toUpperCase()}.`,
          firstName: fields.firstName,
          lastName: fields.lastName,
          email: fields.email,
          rating: fields.rating,
          body: fields.body,
          submittedAt: now.toISOString(),
        };

        try {
          const dir = path.join(process.cwd(), '.opinie-pending');
          await fs.mkdir(dir, { recursive: true });
          const fileName = `${now.toISOString().replace(/[:.]/g, '-')}.json`;
          await fs.writeFile(path.join(dir, fileName), JSON.stringify(pending, null, 2) + '\n');
          console.log(`[opinie] zgłoszenie zapisane lokalnie: .opinie-pending/${fileName}`);
          send(201, { ok: true });
        } catch (error) {
          console.error('[opinie] nie udało się zapisać zgłoszenia', error);
          send(500, { ok: false, error: 'Nie udało się zapisać zgłoszenia.' });
        }
      });
    },
  },
};

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  site: 'https://holimedicine.eu',
  base,
  // Local content changes should show up on the next reload instead of being
  // served from the browser's heuristic cache (a stale tab used to make local
  // pages look older than the deployed site).
  server: {
    headers: {
      'Cache-Control': 'no-store',
    },
  },
  // Legacy top-level supplements URL, now nested in Baza wiedzy (ADR 0027).
  // Static output can only emit a meta-refresh page (HTTP 200 + noindex +
  // canonical), not a real 301; the fragment of old deep links is dropped.
  redirects: {
    '/produkty': '/baza-wiedzy/suplementy/',
  },
  integrations: [
    react(),
    mdx(),
    // `/szukaj/` is marked noindex and `/404.html` is an error page, so keep
    // both out of the sitemap.
    sitemap({ filter: (page) => !page.includes('/szukaj') && !page.includes('/404') }),
    ...(keystaticEnabled
      ? [keystatic(), keystaticGithubProxyIntegration]
      : []),
    opinieLocalIntegration,
  ],
  vite: {
    // `astro build` and `astro dev` must not share a dependency cache: the
    // Keystatic-disabled build overwrites optimize-deps metadata without the
    // CMS packages, which makes a running dev server return `504 Outdated
    // Optimize Dep` for `/keystatic`. Keep a separate cache for the static build.
    cacheDir: isBuild ? 'node_modules/.vite-build' : 'node_modules/.vite',
    plugins: keystaticEnabled ? [keystaticDevHost] : [],
  },
});
