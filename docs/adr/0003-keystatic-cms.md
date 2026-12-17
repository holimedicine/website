# 0003. Use Keystatic as the CMS with GitHub storage

- Status: Accepted
- Date: 2026-10-01
- Amended: 2026-11-10 — added the `kategoriePrzepisow` collection; see ADR 0014.
- Amended: 2026-11-14 — added the `produkty` and `sekcjeProduktow` collections;
  see ADR 0017.
- Amended: 2026-12-16 — dev Keystatic API requests normalize `127.0.0.1` to
  `localhost` so OAuth always uses the registered callback URL; dev browser
  calls to GitHub are proxied through the local dev server.

## Context

A non-developer needs to edit `edukacja` articles and `przepisy` recipes. The
repo lives on GitHub and deploys statically, so the CMS must be able to read and
write files in the repository.

## Decision

Use **Keystatic** with **GitHub storage**.

- Config: `keystatic.config.ts`, `storage: { kind: 'github', repo: 'holimedicine/website' }`.
- Collections: `edukacja`, `przepisy`, `kategoriePrzepisow`, `produkty`, and
  `sekcjeProduktow` (see ADR 0004, ADR 0014, and ADR 0017 for the fields).
- Admin UI served by `@keystatic/astro` at `/keystatic/`.
- Authentication is a GitHub App. Required env vars (see `.env.example`):
  - `KEYSTATIC_GITHUB_CLIENT_ID`
  - `KEYSTATIC_GITHUB_CLIENT_SECRET`
  - `KEYSTATIC_SECRET`
  - `PUBLIC_KEYSTATIC_GITHUB_APP_SLUG`

GitHub App setup: homepage `http://localhost:4321`, callback
`http://localhost:4321/api/keystatic/github/oauth/callback`, and repository
permission **Contents: Read & write**.

## Consequences

- Editing content in the CMS creates a commit on `main`, which triggers the
  deploy workflow (ADR 0006). No manual rebuild needed.
- `.env` must exist locally for login; it is gitignored. Without the GitHub App
  credentials the admin redirects to `/keystatic/setup`.
- Keystatic's admin/API routes are server-rendered, so they cannot be part of the
  static build — see ADR 0005.

## Amendment (2026-12-16)

Keystatic builds the GitHub OAuth `redirect_uri` from the request origin, while
the GitHub App callback is registered only for `http://localhost:4321`. Opening
the dev server at `http://127.0.0.1:4321` therefore failed login with
`redirect_uri_mismatch`. The `keystaticDevHost` Vite dev plugin in
`astro.config.mjs` rewrites the `Host` header of `/api/keystatic/*` requests from
`127.0.0.1` or `[::1]` to `localhost`, so both dev addresses launch the OAuth
flow with the registered callback. The plugin only applies to `astro dev`;
production builds keep Keystatic disabled (ADR 0005).

Safari (and some content/ad blockers) rejected the admin's direct browser
requests to `api.github.com` / `raw.githubusercontent.com` with
`[Network] Load failed`, which blocked loading and saving entries. In dev the
`keystaticDevHost` Vite plugin also exposes `/__keystatic-github-proxy__?url=…`,
which forwards requests only to those two GitHub hosts, and the
`keystaticGithubProxyIntegration` integration injects a `before-hydration`
script that rewrites matching `window.fetch` calls to that same-origin proxy.
Both are mounted only when Keystatic is enabled and never in the static build.
