# 0038. Custom 404 page with recovery links

- Status: Accepted
- Date: 2026-12-20

## Context

The site is a static Astro build deployed to GitHub Pages. Unknown URLs (for
example `/baza-wiedzy/produkty` instead of `/produkty/`) hit the host's default
404 response, with no way back to the site. Astro emits `dist/404.html` from
`src/pages/404.astro`, which GitHub Pages serves automatically for missing
paths.

## Decision

Add `src/pages/404.astro` using `SiteLayout` and `PageHeader`. The page is
`noindex`, links to the homepage (`/`) and the search page (`/szukaj/`), and
offers quick links to the main sections. Exclude `/404` from the sitemap in
`astro.config.mjs`. Internal links use `withBase()` (ADR 0021).

## Consequences

- Missing routes return HTTP 404 with branded recovery links on production and
  the E2E preview server.
- The 404 page is excluded from the sitemap and search engines (`noindex`).
- Future base-path changes keep working because links go through `withBase()`.
