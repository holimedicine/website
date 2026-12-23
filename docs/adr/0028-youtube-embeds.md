# 0028. YouTube embeds as a Keystatic content component

- Status: Accepted
- Date: 2026-12-01

## Context

The "Bóle głowy" article recommends two YouTube exercise videos. Plain links
forced readers to leave the site and switch tabs. The players should open
in-page instead.

A raw `<iframe>` in MDX is not an option: Keystatic does not support HTML tags
or import statements in MDX, and its editor drops unknown nodes when the entry
is saved. The embed therefore has to be a content component that Keystatic knows
about.

## Decision

- Add a `YouTube` block content component to the `edukacja` MDX field in
  `src/keystatic/baza-wiedzy.ts` with `id` and `title` fields. The editor gets a
  native "Film YouTube" block; the MDX output is
  `<YouTube id="..." title="..." />`.
- Render it with `src/components/YouTubeEmbed.astro`, mapped through the
  `components` prop on `<Content />` in the article routes.
- Embed `https://www.youtube-nocookie.com/embed/<id>` with `loading="lazy"`,
  a 16:9 responsive frame, `allowfullscreen`, and an accessible `title`.
- Add an "Otwórz film na YouTube" fallback link below each player for ad
  blockers and privacy tools.
- Validate the 11-character video ID in both Keystatic and the Astro component;
  an invalid ID fails the build instead of rendering a broken player.
- Do not add JavaScript or a click-to-load facade.

## Consequences

- Videos play in place without leaving the article, and future videos can be
  added from `/keystatic/` without touching code.
- The page now makes third-party requests to Google when the embeds enter the
  viewport. `youtube-nocookie.com` avoids cookies until playback starts, but
  Google still receives the request. A privacy-focused click-to-load facade
  would be the next step if that becomes a requirement.
- `loading="lazy"` keeps the embeds out of the initial load, though two players
  still add weight and slow down the article on narrow connections.
- Keystatic previews the block as a component, not as the rendered player;
  editors see the actual result only in the dev site.
- The `edukacja` collection still accepts `.md` files, but the component only
  works in `.mdx`. Keystatic writes `.mdx`, so this is only a concern for manual
  content edits.
- If a Content Security Policy is introduced later, it must allow
  `https://www.youtube-nocookie.com` in `frame-src`.

## Amendment (2026-12-14) — optional description under the player

The block gained an optional `description` field. When present, the component
renders it as a one-sentence paragraph inside the `figcaption`, above the
"Otwórz film na YouTube" link. Editors use it for a quick summary and to credit
the author or channel; the fallback link to the original video stays visible.
Print styles keep the description and hide only the arrow glyph.

The Kącik filmowy category pages also render `YouTube` blocks, so the test in
`tests/e2e/youtube-embed.spec.ts` now checks film categories as well as
articles and asserts the rendered description.

## Amendment (2026-12-23) — vertical Shorts (`format="short"`)

The block gained an optional `format` field (`standard` by default, `short`
for vertical Shorts from `/shorts/` URLs). A `short` embed renders a 9:16
frame capped at 320px wide (`.youtube-embed--short` in `global.css`) instead
of 16:9, so vertical videos are not pillarboxed. Existing entries without
`format` keep the 16:9 rendering. The E2E test reads `format` from the MDX
and asserts the matching aspect ratio.
