# 0034. Article table of contents

- Status: Accepted
- Date: 2026-12-09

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
