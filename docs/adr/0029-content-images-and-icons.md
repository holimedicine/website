# 0029. Content images and icons in MDX bodies

- Status: Accepted
- Date: 2026-12-01
- Amended: 2026-12-02 — uploads moved from `public/images` to `src/assets/images` and are rendered through `astro:assets`; see ADR 0030.

## Context

Article, recipe, and product bodies needed a way to include photos and small
icons without editing code. The MDX field already supports native image
insertion (toolbar, drag-and-drop, paste), but it was left unconfigured: uploads
had no destination, `alt` was optional, and there was no caption or layout
control. Raw `<figure>`/`<img>` markup is not an option either — Keystatic does
not support HTML tags in MDX and drops unknown nodes when an entry is saved (see
ADR 0028).

The solution had to work for existing and future entries, with no migration of
current bodies, and cover three collections: `edukacja`, `przepisy`, and
`produkty`.

## Decision

- Configure `options.image` on the `edukacja`, `przepisy`, and `produkty` MDX
  fields. Uploads go to `public/images/<collection>/<entry-slug>/` and are
  referenced as `<publicPath>/<entry-slug>/<filename>`. `alt` is required; the
  native image `title` is rendered as a visible caption.
- Add an `Obraz` block content component for controlled layouts: `src`, required
  `alt`, optional `caption`, and `layout` (`full`, `center`, `left`, `right`).
  Left/right images float, so the surrounding text flows around them.
- Add an `Ikona` inline content component for icons inside a sentence. Editors
  pick one of the built-in icons from `src/utils/content-icons.ts` or upload an
  SVG/PNG that overrides the preset. An optional label becomes the accessible
  name; without it the icon is decorative.
- Define both components as factories in
  `src/keystatic/content-components.ts` and pass the collection-specific upload
  folder, so all three MDX fields share one schema. Uploaded filenames are
  normalized (ASCII slug + short suffix) to avoid collisions.
- Render bodies through `src/components/ContentRenderer.astro`, which maps
  `Obraz` → `ContentImage`, `Ikona` → `ContentIcon`, native `img` →
  `ContentImageInline`, and `YouTube` → `YouTubeEmbed`. Keeping the map in one
  place stops article, recipe, and product pages from drifting apart.
- Local image paths go through `withBase()`; images use `loading="lazy"` and
  `decoding="async"`. Floating layouts collapse to full width at 720px.
- No client-side JavaScript, gallery, or lightbox. No Astro `<Image>`
  optimization because the files live in `public/`.

## Consequences

- Editors can add a photo by dropping it into the editor (full width, optional
  caption) or by inserting `Obraz` when they want a caption and a layout.
  Existing entries keep rendering unchanged.
- New empty folders `public/images/edukacja/` and `public/images/produkty/` hold
  uploads; `public/images/przepisy/` already followed the same per-entry layout
  for cover images.
- Files in `public/` are served exactly as uploaded: no resizing, compression, or
  WebP/AVIF conversion. Moving bodies to `src/assets` plus `<Image>` is the
  follow-up if weight becomes a problem.
- `ContentImage` throws during the build when a saved `Obraz` block has no file,
  so a half-configured image fails loudly instead of rendering an empty figure.
- Content components only work in `.mdx`. Keystatic writes `.mdx`; a manually
  created `.md` file cannot use `Obraz` or `Ikona`.
- The mock component preview in `/keystatic/` shows the form, not the rendered
  image; the layout is visible in the dev site or after upload.

## Amendment (2026-12-02)

The `public/` storage decision was reversed one day after this ADR was accepted.
Uploads now live in `src/assets/images/<collection>/<entry-slug>/`, the stored
value is `/src/assets/images/...`, and `ContentImage`/`ContentImageInline`/
`ContentIcon` render through `src/components/ResponsiveImage.astro` and
`astro:assets`. The components, their schemas, and the `ContentRenderer` map are
unchanged; only the storage location, the resolver, and the output markup are
different. See ADR 0030 for the pipeline and its trade-offs.
