# 0034. Article table of contents

- Status: Accepted
- Date: 2026-12-09
- Amended: 2026-12-11 — wide-screen sticky sidebar, collapsed overlay on narrow screens

## Context

Long knowledge-base articles run over several screens and have no persistent
outline. Readers on phones have to scroll back to the top to find a section, and
deep links to headings are hard to discover. We want a Google Docs-like outline:
a floating "Spis treści" button that expands into a list of sections, marks the
section currently being read, and jumps to it.

The article body is MDX rendered through `ContentRenderer`, with heading IDs
generated at build time by Astro. Coupling the outline to a CMS field would let
the two drift apart.

## Decision

- `src/components/TableOfContents.astro` renders the progressive-enhancement
  markup hidden. `src/scripts/toc.ts` builds the list at runtime from the `h2`
  and `h3` elements inside `.kb-article-content`, using the IDs Astro already
  generated. No CMS field and no duplicate heading-slug logic.
- The widget only appears when the rendered body is at least one viewport tall
  **and** has at least three headings (`MIN_HEIGHT_RATIO`, `MIN_HEADINGS` in the
  script). Eligibility is re-evaluated on load, resize, and content resizes.
- The floating toggle sits at the bottom-right, above the safe-area inset. The
  panel opens above it, is scrollable, and becomes a full-width bottom sheet
  below 520px. It is a non-modal disclosure (`aria-expanded`,
  `aria-controls`, `aria-labelledby`), not a dialog.
- Scroll-spy highlights the current section with `aria-current="location"`.
  Clicking a link updates the hash with `history.pushState`, scrolls with
  `scrollIntoView` (honouring `scroll-padding-top`), and respects
  `prefers-reduced-motion`. Escape and outside clicks close the panel and
  Escape restores focus to the toggle.
- The whole widget is hidden in print (ADR 0031) and stays hidden without
  JavaScript.

## Consequences

- The outline follows the content automatically, including H3-only sections and
  inline markdown in headings.
- Visibility depends on the viewport: the same article can show the outline on a
  phone and hide it on a wide desktop. Tests must therefore pick clearly long or
  heading-less articles instead of asserting a fixed count.
- The feature is limited to dedicated article pages; recipe and product modals
  are unchanged.
- Headings are focusable after a jump (`tabindex="-1"`) so keyboard and screen
  reader users land on the target section.

## Amendment — 2026-12-11

The outline is no longer always a floating overlay. Its layout now depends on
the viewport:

- At `min-width: 1280px` the widget is an always-present **sticky sidebar** in
  the right gutter. The reading column stays centred at `--measure-reading`, so
  article headers keep lining up with the body. The sidebar lists the headings
  in its own scroll area and opens by default on load.
- Below 1280px the previous floating toggle and overlay panel remain, collapsed
  by default (full-width bottom sheet below 520px).
- The same floating round toggle is visible in both modes and toggles the
  outline: on wide screens it collapses/expands the sidebar, on narrow screens
  it opens/closes the overlay.
- Default state is derived from the media query on every eligibility change; no
  preference is stored. Escape, outside clicks, and link clicks only close the
  panel in overlay mode, while the desktop sidebar stays open.
- The layout markup lives in `.kb-article-layout` / `.kb-article-column` on both
  article routes; the script scrolls `.article-toc-nav` rather than the panel so
  the „Spis treści” heading stays put.
