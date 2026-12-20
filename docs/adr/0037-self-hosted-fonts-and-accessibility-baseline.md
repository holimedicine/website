# 0037. Self-hosted variable fonts and accessibility baseline

- Status: Accepted
- Date: 2026-12-20

## Context

The site loaded Montserrat and Public Sans from Google Fonts with a
render-blocking stylesheet on every page. That adds a third-party dependency,
sends visitors' IP addresses to Google, and leaves the display font swapping
late. The accessibility audit also found missing landmarks, low-contrast small
labels, sub-44px touch targets, recipe tabs without state, scrollable tables
without a focusable region, and required image alt fields enforced only by
convention.

Content images are already processed by `astro:assets` (ADR 0030), so delivery
compression is handled by the build. The remaining image gap was authoring:
`alt`/`coverAlt`/`imageAlt`/`photoAlt` were optional in the schema.

## Decision

- **Self-host the fonts** with `@fontsource-variable/montserrat` and
  `@fontsource-variable/public-sans`. `src/styles/fonts.css` defines only the
  `latin` and `latin-ext` variable faces, and `Layout.astro` imports it before
  `global.css` and preloads the two `latin-ext` WOFF2 files through `?url`
  imports so the hashed URLs include the base path. `@theme` uses
  `'Montserrat Variable'` and `'Public Sans Variable'`.
- **Skip link and main landmark.** `SiteLayout.astro` renders
  `<a href="#main" class="skip-link">` and wraps page content in
  `<main id="main" tabindex="-1">`. Print styles hide everything except the open
  dialog inside `main` when a modal is printed.
- **Contrast and targets.** Small uppercase labels use `text-accent-strong`
  instead of `text-accent`. Icon-only/mobile controls and modal close buttons
  meet a 44px touch target. Headings use `text-wrap: balance` and rich text
  wraps long words.
- **Stateful controls.** Recipe category tabs expose `aria-pressed` and
  `aria-controls` and stay in sync in `activateTab()`. Product table wrappers
  are focusable `role="region"` landmarks labelled with the section title.
- **Image alt is required by schema.** `src/content.config.ts` rejects entries
  that set an image without a non-empty alt field, and templates fall back to
  the title/name when rendering.
- **Reduced motion and print.** Smooth scrolling only applies under
  `prefers-reduced-motion: no-preference`. `print.ts` scrolls with
  `behavior: 'instant'` so printing still starts at the top of the page.

## Consequences

- No third-party font requests; font files are served from the site's own
  hashed assets. Polish diacritics use the preloaded `latin-ext` subset.
- The Tailwind PostCSS import inlines `@import` from `node_modules` and leaves
  relative `url(./files/...)` references broken, which is why fonts are declared
  in `src/styles/fonts.css` with paths relative to that file. Keep the subsets
  in `fonts.css` aligned with the preload links in `Layout.astro`.
- Adding an image to Keystatic content now fails `npm run typecheck` until its
  alt text is filled in.
- Dialogs are rendered inside `<main>`; any new print rule that hides page
  chrome around an open modal must account for that wrapper.
