# 0033. Home-screen icons and a web app manifest

- Status: Accepted
- Date: 2026-12-07

## Context

Adding the site to a phone's home screen or creating a desktop shortcut fell
back to the browser's guess (the tab favicon or a screenshot). The badge used
on social profiles — the heart/spine/ECG mark inside a circular sticker with
the words "MEDYCYNA HOLISTYCZNA • TERAPIA MANUALNA" — was not exposed to the
platforms that pick that icon, and there was no web app manifest.

The site is a fully static build at `https://holimedicine.eu/` (ADR 0021), so
all icons must be plain files under `public/` with no runtime resizing.

## Decision

- Use the 2000×2000 brand badge (`public/images/app-icon.jpg`) as the single
  source for the home-screen icon. The existing `favicon.svg`/`favicon.ico`
  stay as the browser-tab icon, because the detailed badge is unreadable at
  16px.
- Generate static PNGs from it:
  - `public/apple-touch-icon.png` (180×180) for iOS/iPadOS;
  - `public/icons/icon-192.png` and `public/icons/icon-512.png` for Android and
    desktop installs;
  - `public/icons/icon-maskable-512.png` with the badge scaled to 80% on the
    artwork's cream background, so Android's adaptive mask keeps the text ring
    inside the safe zone.
- Add `public/site.webmanifest` with `name`, `short_name`, description, `lang`,
  `display: "standalone"`, and the site's `#f4f8f7` colour. `start_url`,
  `scope`, and icon `src` values are relative (`./`, `icons/…`) so the manifest
  keeps working if the base path ever changes.
- Link the manifest and touch icon, and set a short iOS title, from
  `src/layouts/Layout.astro` through `withBase()`.
- Cover the links and every manifest icon with an E2E assertion in
  `tests/e2e/seo.spec.ts`.

## Consequences

- iOS caches the touch icon aggressively; after changing it, the old icon can
  survive an "Add to Home Screen" until Safari's cache is cleared.
- Android and desktop installed shortcuts open without browser chrome
  (`display: "standalone"`); browser bookmarks and tabs still use the simple
  favicon.
- The maskable variant has a cream border around the badge because the artwork
  is a sticker, not a full-bleed background; that is intentional and matches
  the visual identity.
- Regenerating the icons is a manual image step from
  `public/images/app-icon.jpg`; nothing builds them at runtime.
