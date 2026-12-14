# 0035. Split the Kąciki into dedicated collections and add film category pages

- Status: Accepted
- Date: 2026-12-14
- Amended: 2026-12-14 — added optional `tileNote` to film categories

## Context

"Kącik czytelniczy" and "Kącik filmowy" were ordinary Baza wiedzy sections
(ADR 0027). Books were `edukacja` articles with `section: kacik-czytelniczy`,
and both corners appeared only as sections inside the Baza wiedzy hub and nav.
Kącik filmowy had no articles and showed an empty state.

Editors asked for a Keystatic sidebar with a top-level "Kąciki" group containing
"Kącik czytelniczy" and "Kącik filmowy". Keystatic navigation groups whole
collections (and singletons); it cannot show a filtered subset of one collection
or custom links. Keeping books in `edukacja` therefore made the requested
sidebar impossible.

Kącik filmowy also needs clickable category tiles ("Dziecko", "Rehabilitacja"),
each opening its own page. Films will be added inside a category page over time.

## Decision

- Move book recommendations out of `edukacja` into a new `kacikCzytelniczy`
  collection (`src/content/kacik-czytelniczy/*.mdx`). Keep the filenames, so
  existing URLs stay `/baza-wiedzy/kacik-czytelniczy/<ksiazka>/`. Their covers
  move to `src/assets/images/kacik-czytelniczy/<ksiazka>/`.
- Add a `kacikFilmowy` collection (`src/content/kacik-filmowy/*.mdx`) whose
  entries are **film categories**, not individual films. Each entry has
  `title`, `order`, `summary`, `coverImage`/`coverAlt`, and an MDX body for
  future `YouTube` blocks.
- Register both collections under a top-level `Kąciki` group in
  `src/keystatic/navigation.ts`, giving the requested sidebar:
  Strona główna, Baza wiedzy, Kąciki, Przepisy, Współpraca.
- Render `kacik-filmowy` entries as fully clickable image tiles on
  `/baza-wiedzy/kacik-filmowy/` (`VideoCategoryTile`), linking to
  `/baza-wiedzy/kacik-filmowy/<kategoria>/`.
- Generate category pages from the collection in
  `src/pages/baza-wiedzy/kacik-filmowy/[category].astro`. An empty body shows a
  "Materiały w tej kategorii są w przygotowaniu" state so categories can ship
  before their first film.
- Merge `edukacja` and `kacikCzytelniczy` in `loadKnowledgeBase()` and the
  search index, so `/edukacja/`, the Baza wiedzy hub, breadcrumbs, navigation
  and search continue to treat books as knowledge-base articles.
- Validate film categories at build time: duplicate category slugs and
  collisions with article or topic routes in `kacik-filmowy` fail the build.
- Keep the `sekcje-bazy-wiedzy` JSON files. They still drive the Baza wiedzy
  hub tiles, the nav dropdown and both section pages.

## Consequences

- The reading corner is a content collection of books, while the film corner is
  a collection of categories. In Keystatic, "adding a film" means opening the
  category and adding a `YouTube` block to its body; adding a category creates
  a new tile and page automatically.
- Keystatic and `src/content.config.ts` now have two article-shaped schemas.
  Shared fields live behind `createArticleFields()` in
  `src/keystatic/baza-wiedzy.ts`; keep the collection and schema in sync.
- The `section` field in `kacikCzytelniczy` is fixed to `kacik-czytelniczy`, so
  editors cannot accidentally move a book out of the corner.
- Article helpers accept both collections. Code that reads `edukacja` directly
  must also read `kacikCzytelniczy` or it will silently miss books.
- Category pages are indexable and included in the sitemap, like section
  pages. Category slugs are URL-stable once published.
- The film-corner section page renders tiles instead of article cards. A film
  category must not share a slug with a flat article or topic in the same
  section; build-time validation enforces this.

## Amendment (2026-12-14)

Film categories gained an optional `tileNote` field, rendered by
`VideoCategoryTile` as a short note under the tile on the Kącik filmowy section
page. The tile grid is three columns on wide screens so all three categories sit
in one row, two columns on tablets and one column on phones.

## Amendment (2026-12-14) — block corner sections in the edukacja collection

Keystatic cannot filter the `sekcjeBazyWiedzy` relationship in the `edukacja`
collection, so an editor could still save an article with `section:
kacik-czytelniczy`. That file would live in `src/content/edukacja/`, so it would
never appear in the Keystatic "Kącik czytelniczy" collection. Build-time
validation (`src/utils/knowledge-validation.ts`) now rejects:

- an `edukacja` entry pointing at a section with `kind: kaciki`,
- a `kacikCzytelniczy` entry whose section is not `kacik-czytelniczy`.

The `edukacja` "Sekcja" field description also points editors to the Kąciki
collections.

## Amendment (2026-12-14) — two videos per row on film category pages

The MDX body wrapper on film category pages carries `kb-film-grid`: a
two-column grid on wide screens (single column at 760px and below). `YouTube`
blocks occupy one column, while paragraphs and other blocks span the full
width. Print styles fall back to a single stacked column.

## Amendment (2026-12-14) — tags and tag filters for film categories

`kacikFilmowy` entries gained an optional `tag` field (free text, e.g. "Ruch",
"Zdrowie", "Rodzicielstwo"), defined in both `src/content.config.ts` and the
Keystatic collection. `VideoCategoryTile` renders it as a badge and exposes it
as `data-tag` on the category item. On the Kącik filmowy section page, more than
one tag renders the same filter chips and `aria-live` counter as Kącik
czytelniczy; `src/scripts/kacik-filter.ts` now filters both article cards and
video category items. Tags are derived from content, so adding a category with a
new tag needs no code change.
