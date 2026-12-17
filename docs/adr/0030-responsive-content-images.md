# 0030. Responsive content images through astro:assets

- Status: Accepted
- Date: 2026-12-02
- Amended: 2026-12-04 — article cards and article pages render optional `edukacja` covers through the same resolver
- Amended: 2026-12-16 — heavy CMS image uploads are downscaled in the dev GitHub
  proxy so `createCommitOnBranch` payloads fit GitHub's upload limits

## Context

All uploads lived in `public/images/` and were served byte-for-byte: recipe
covers were 2.4–3 MB phone photos (up to 2528 px wide), the couple photo was
2.1 MB, and there was no `srcset`, no WebP/AVIF conversion, and no intrinsic
dimensions. `astro:assets` can only optimize files imported from `src/`, so the
storage location — not just the markup — had to change.

Keystatic supports this directly: `fields.image` takes a `directory` (where the
file is written) and a `publicPath` (the string stored in the entry). The admin
preview reads the file bytes from `directory`, so it does not depend on the file
being publicly served.

## Decision

- Store every raster content image under `src/assets/images/<collection>/<slug>/`
  and keep the per-entry folder layout. Keystatic writes the file to `directory`
  and stores `/src/assets/images/...` as the value.
- Keep the content schemas as `z.string()`. A single resolver,
  `src/utils/content-image.ts`, maps the stored path through
  `import.meta.glob('/src/assets/images/**/*')`: raster files become
  `ImageMetadata`, SVG/GIF are imported with `?url` so they keep their vector or
  animation, and absolute URLs pass through. A missing file throws at render
  time, and `scripts/check-content-assets.mjs` validates every stored path
  (including drafts that never render) before the build.
- Render rasters through `src/components/ResponsiveImage.astro`, which uses
  `<Picture formats={['avif', 'webp']} fallbackFormat="webp">` with explicit
  `widths` and `sizes` per context (article body, card, modal, portrait,
  gallery, collaborator avatar, icon). The CSS class stays on the inner `<img>`,
  so existing selectors keep working.
- Do not call `withBase()` on Astro-generated URLs: `_astro/` already includes
  the base. `withBase()` remains for `public/` files and links.
- Keep static branding (`logo-mark.svg`, `hero-backdrop.svg`), the OG image, and
  PDFs in `public/`. `fields.file` documents are not images, and social
  crawlers need a stable OG URL.
- Treat `src/assets/**` as a content path in the content-only filters
  (`.husky/pre-commit`, `ci.yml`, `deploy.yml`) and in ADR 0013.

## Consequences

- Editors still upload a JPG/PNG/WebP/GIF and never convert anything manually:
  the build generates AVIF and WebP at several widths plus a WebP fallback.
  HEIC is not accepted by Keystatic (and the prebuilt `sharp` may not decode
  it), so iPhone photos must be exported as JPG.
- The originals stay in Git at full quality; only the served variants are
  optimized. Astro prunes originals that are used only for image processing, so
  `dist` shrinks even though the repository does not.
- Image weight on mobile drops sharply (a 3 MB cover becomes ~40–150 KB), and
  intrinsic dimensions remove layout shift. The trade-off is a slower build
  (AVIF encoding) and more files in `dist/_astro`.
- `sizes` is coupled to the CSS layout. When a container width changes, the
  `widths`/`sizes` pairs in the components and pages must be revisited;
  otherwise browsers download a larger variant than needed.
- The stored `/src/assets/...` path is not a public URL. It is fine in Keystatic
  and in the site, but opening the raw MDX on GitHub shows a path that does not
  render there.
- `scripts/check-dist.mjs` validates `srcset` candidates in addition to
  `src`/`href`, so a typo in an image variant fails the build.

## Amendment (2026-12-04)

`edukacja` articles gained an optional `coverImage`/`coverAlt` pair. It uses the
same storage and resolver as every other content image; `ArticleCard` requests
widths `240/328/480` in a 2:3 `object-contain` frame, and the article page
requests `280/420/560` in a 280px column. A missing file still fails the build
or render instead of producing an empty image.

## Amendment (2026-12-16)

Keystatic commits new uploads base64-encoded inside a single GraphQL
`createCommitOnBranch` request. A ~13 MB photo produced an ~18 MB mutation that
GitHub's edge closed with HTTP 499 (large GraphQL commit payloads fail once the
upload takes too long). For dev saves whose image additions exceed ~1.2 MB, the
`/__keystatic-github-proxy__` middleware in `astro.config.mjs` now uses Sharp to
auto-orient, downscale to at most 1920 px wide and recompress JPG/PNG/WebP files
(keeping each file's format and path) before forwarding the mutation. Smaller
uploads and all production builds are untouched, so the "originals stay in Git"
rule above still applies to ordinary files, but very large uploads are now
stored optimized. This is a dev-only workaround for the Keystatic/GitHub payload
limit (see ADR 0003).
