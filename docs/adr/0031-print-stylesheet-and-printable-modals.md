# 0031. Print stylesheet and printable recipe/product modals

- Status: Accepted
- Date: 2026-12-05
- Amended: 2026-12-05 — the single `.print-footer` was replaced by running print chrome with a booking QR, and printing now resets the window scroll position (ADR 0032).

## Context

The site had no `@media print` rules. Printing an article produced the sticky
navigation, footer, gradients, shadows, and interactive buttons. Two layout
choices made the result worse: `.reveal` elements start at `opacity: 0`, and the
full recipe and product bodies live inside closed `<dialog>` elements, which are
`display: none` until opened. Supplement tables use `overflow-x: auto` and a
`min-width`, so they were clipped on paper.

The site is static and recipes/products intentionally have no per-item routes
(ADR 0015, ADR 0017). Adding printable pages would duplicate that content model.

## Decision

- Add `src/styles/print.css`, imported after `global.css` in
  `src/layouts/Layout.astro`. Its unlayered rules outrank Tailwind's
  `base`/`components`/`utilities` layers.
- Reset the page for A4 with `@page` margins, white background, no shadows or
  gradients, and compact typography. UI stays sans; long-form bodies
  (`.rich-text`, recipe/product content) use a print serif.
- Hide site chrome and interaction-only controls, force `.reveal` content
  visible, and print the active recipe category only.
- Print cards as compact text lists and print supplement tables at full width
  with a repeating `<thead>`.
- Print external content URLs after their links and cap image heights.
- Print only the open dialog: `body.has-open-dialog` (set by
  `src/scripts/modals.ts`) and `body:has(dialog[open])` hide the rest of the
  page; `dialog[open]` is reset to normal flow and its scroll container is
  expanded.
- Add `src/components/PrintButton.astro` and `src/scripts/print.ts`. The shared
  `data-print` handler calls `window.print()` and updates the print-only footer
  (`data-print-url`) with the current URL, including modal deep links.
- Render a `.print-footer` with the source URL for every page; it is hidden on
  screen and printed after the content (or after the open dialog).

## Consequences

- `Ctrl/Cmd+P` on an article prints a clean document; opening a recipe or
  product and pressing “Drukuj” prints only that item.
- No new routes or duplicate content are needed. A future dedicated `/druk/`
  route can reuse the same stylesheet if cross-browser modal printing proves
  unreliable.
- The dialog hide selector assumes dialogs are direct children of `<body>`.
  `modals.ts` mirrors the open state on `<body>` as a fallback, but a future
  layout wrapper would still require updating the print selector or adding an
  explicit class to the wrapper.
- Lazy-loaded images may not be loaded when the print dialog opens. The print
  stylesheet keeps them but cannot force network loading; test long articles
  with images in Safari and Firefox.
- Page numbers via `@page` margin boxes are not used because browser support is
  inconsistent.
- Keep the print tests (`tests/e2e/print.spec.ts`) content-driven; do not
  hardcode CMS copy or slugs.
