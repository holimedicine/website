# 0027. Baza wiedzy taxonomy, section pages and article pages

- Status: Accepted
- Date: 2026-11-27
- Amended: 2026-11-30 — topic sections group article cards under topic headings and flow them in a responsive three/two/one-column grid
- Amended: 2026-12-04 — articles gained optional `coverImage`/`coverAlt` fields rendered on cards and article pages
- Amended: 2026-12-05 — added the `kaciki` section type and the "Kącik filmowy" section
- Amended: 2026-12-14 — split book articles and film categories into dedicated Keystatic collections (ADR 0035)
- Amended: 2026-12-15 — replaced the empty "Ruch" section with "Dziecko", moved its four topic articles there, and renamed the "Ruchowy" topic to "Aparat ruchu"
- Amended: 2026-12-20 — moved the supplements page from `/produkty/` to `/baza-wiedzy/suplementy/` and redirected the old URL

## Context

"Baza wiedzy" was a hub with two CTA tiles (ADR 0023): a flat list of education
articles rendered in modals (ADR 0016) and the separate supplements page
(ADR 0017). The content plan needs a six-section tree (Zacznij tutaj, Styl
życia, Żywienie, Suplementy, Zdrowie według układów, Co mówi nauka?), with
topics under "Zdrowie według układów" and a place for planned articles.

A flat modal list does not scale to that structure: it hides the hierarchy, makes
section-level navigation impossible, and produces one ever-growing page. The
taxonomy also has to be editable in Keystatic without code changes.

## Decision

- Model the tree as three editable pieces:
  - `sekcje-bazy-wiedzy/*.json` — six top-level sections with `title`, `order`,
    `summary`, `kind` (`articles` or `supplements`) and an optional `href`.
  - `tematy-bazy-wiedzy/*.json` — topics with `title`, `order`, `section` and
    `summary`; used by "Zdrowie według układów".
  - `edukacja/*.mdx` articles carry `section` (required), `topic` (optional),
    `order` and `status` (`published` or `draft`).
- Give published articles dedicated pages instead of modals:
  - `/baza-wiedzy/<sekcja>/<artykul>/` for flat sections,
  - `/baza-wiedzy/<sekcja>/<temat>/<artykul>/` for articles inside a topic,
  - `/baza-wiedzy/<sekcja>/` for sections and
    `/baza-wiedzy/<sekcja>/<temat>/` for topics.
- Keep `/edukacja/` as an "Wszystkie artykuły" index. A small client script maps
  legacy `#edukacja-<slug>` deep links to the new article pages.
- Keep supplements at `/produkty/`: the "Suplementy" section uses
  `kind: supplements` and `href: /produkty/` instead of generating a duplicate
  section page.
- Show drafts as non-clickable "Wkrótce" cards on section/topic pages. Drafts
  have no page and are excluded from search and the sitemap.
- Generate the hub tiles and the "Baza wiedzy" nav dropdown from the section
  collection, so a new section appears everywhere after one CMS edit.
- Validate the taxonomy at build time: missing sections/topics, a topic from a
  different section, a topic/article slug collision in the same section,
  supplements without `href`, and relative `href` values all fail the build with
  one readable list.
- Split the Keystatic config into modules under `src/keystatic/` (`site`,
  `baza-wiedzy`, `przepisy`, `produkty`, `wspolpraca`, `fields`, `navigation`)
  and group the admin sidebar by site area.
- Rename the search entry type from `edukacja` to `artykul` and label its group
  "Baza wiedzy".

## Consequences

- The hierarchy is visible in URLs, navigation, breadcrumbs and the sitemap;
  articles can be shared and indexed individually.
- Renaming an article file changes its URL, as with the old hash deep links.
  Keep slugs stable once published.
- Old `#edukacja-*` links are redirected only through `/edukacja/`; they must
  include that path. Direct links to the new article pages are the canonical
  form.
- The "Suplementy" section has no `/baza-wiedzy/suplementy/` URL by design; it
  links to `/produkty/`. If nested URLs are needed later, add a section page and
  redirect.
- `pokarmowy` starts without published articles because "Zespół nieszczelnego
  jelita" belongs to "Co mówi nauka?" per the content plan. The topic page shows
  an empty state until an article is assigned.
- The Keystatic config and `src/content.config.ts` are separate sources that must
  be kept in sync; the `holimedicine-dev` skill documents the workflow.
- Content-driven E2E tests read sections, topics and articles from
  `src/content/**`; changing CMS copy does not require touching tests
  (ADR 0013).

## Amendment (2026-11-30)

The section page for a topic section first rendered one card per topic, so
reaching an article took two clicks and the cards read as tiles inside the
section tile. The "Zdrowie według układów" page now renders populated topics as
blocks (`.kb-topic-section`) with a heading and summary above their article
cards. The blocks flow in a responsive grid: three columns on wide screens, two
at `761px` and one on phones.

A topic with several articles spans as many columns as it has cards (up to
three), and its article grid uses the same column count, so single-card topics
sit side by side while a three-card topic takes a full row. Topics without
articles are not rendered as empty blocks; they are listed in a compact
"W przygotowaniu" line below the grid. Reading the whole section happens on one
page; article cards link straight to article pages.

Topic pages at `/baza-wiedzy/<sekcja>/<temat>/` still exist and are reachable
from article breadcrumbs, but the section page no longer links to them. The
topic card component and its styles were removed. Draft articles remain
non-clickable "Wkrótce" cards inside their topic block.

## Amendment (2026-12-04)

Articles can now carry an optional `coverImage`/`coverAlt` pair. The fields are
defined in `src/content.config.ts` and the Keystatic `edukacja` collection, and
files live in `src/assets/images/edukacja/<slug>/` like every other content
image. `ArticleCard` renders the cover above the card body; the article page
shows it above the body in a 280px column. Entries without a cover keep the
previous card and page layout.

The first users are the thirteen book recommendations in the "Kącik czytelniczy"
section. They are flat articles (no topic) with `status: published`, an `order`
from 1 to 13, the book author in `author`, and a two-sentence `teaser`.

## Amendment (2026-12-05)

The section `kind` enum gained a third value, `kaciki` ("Kąciki"). A `kaciki`
section behaves like a normal article section — it gets its own page at
`/baza-wiedzy/<sekcja>/`, appears as a hub tile and in the nav dropdown — but is
labelled separately in Keystatic so editors can tell the thematic corners apart
from the main article sections.

"Kącik czytelniczy" stays a top-level section and now uses `kind: kaciki`; its
thirteen book recommendations remain flat articles. A new "Kącik filmowy"
section (`sekcje-bazy-wiedzy/kacik-filmowy.json`, `kind: kaciki`) was added after
it. The hub and the nav therefore list: Zacznij tutaj, Styl życia, Żywienie,
Suplementy, Ruch, Zdrowie według układów, Co mówi nauka?, Kącik czytelniczy,
Kącik filmowy.

## Amendment (2026-12-07)

Book recommendations can carry an optional `tag` (free text) defined in
`src/content.config.ts` and the Keystatic `edukacja` collection. The tag is a
thematic category such as "Ruch", "Zdrowie" or "Rodzicielstwo"; ordinary
articles leave it empty. `ArticleCard` renders it as a badge and exposes it as
`data-tag`, and the article page shows it next to the author.

"Kącik czytelniczy" now groups its eighteen books by tag through the `order`
field. On any `kaciki` section page with more than one tag, the section page
renders filter chips ("Wszystkie" plus one chip per tag, in order of first
appearance). `src/scripts/kacik-filter.ts` filters the cards client-side and
updates an `aria-live` counter; without JavaScript every card stays visible.
Tags are derived from the content, so adding a book with a new tag needs no code
change.

## Amendment (2026-12-14)

Book recommendations moved out of the `edukacja` collection into
`kacikCzytelniczy` (`src/content/kacik-czytelniczy/*.mdx`), and "Kącik filmowy"
became the `kacikFilmowy` collection whose entries are categories rather than
articles. Both live in a new top-level "Kąciki" group in Keystatic. Book URLs and
section URLs are unchanged; `loadKnowledgeBase()` and the search index merge the
two article collections. See ADR 0035.

## Amendment (2026-12-15)

The empty "Ruch" section was removed and replaced by a top-level "Dziecko"
section (`sekcje-bazy-wiedzy/dziecko.json`, `kind: articles`, `order: 5`).
"Zdrowie według układów" moved to `order: 6`, so the hub and nav order is now:
Zacznij tutaj, Styl życia, Żywienie, Suplementy, Dziecko, Zdrowie według
układów, Co mówi nauka?, Kącik czytelniczy, Kącik filmowy.

The four articles previously filed under the "Dziecko" topic of "Zdrowie według
układów" (`kamienie-milowe`, `karmienie-piersia`, `komfort-dziecka`,
`kolka-gazy-i-wzdecia-u-niemowlecia`) are now flat articles of the new section,
so their URLs changed from `/baza-wiedzy/uklady/dziecko/<artykul>/` to
`/baza-wiedzy/dziecko/<artykul>/` and the topic page
`/baza-wiedzy/uklady/dziecko/` no longer exists. No redirects were added; the
only published article that moved is `kolka-gazy-i-wzdecia-u-niemowlecia`.

The empty "Ruchowy" topic was renamed to "Aparat ruchu"
(`tematy-bazy-wiedzy/aparat-ruchu.json`, `order: 5`), keeping the "Zdrowie
według układów" topic count at nine and leaving the "W przygotowaniu" line in
the same shape. The section summary now lists "aparat ruchu" instead of
"ruchowy" and no longer ends with "dziecko". No Keystatic or
`src/content.config.ts` change was needed: sections and topics are file-driven
collections.

## Amendment (2026-12-20)

The supplements page moved from `/produkty/` into the knowledge-base hierarchy
at `/baza-wiedzy/suplementy/` (`src/pages/baza-wiedzy/suplementy.astro`). The
"Suplementy" section keeps `kind: supplements`, but its `href` now points at the
nested URL; the generic section route still skips `supplements`, so the
dedicated page renders it. The URL is now consistent with the other sections,
and the page keeps its own title, canonical and product modal deep links
(`/baza-wiedzy/suplementy/#produkt-<slug>`).

Because GitHub Pages is static, a real HTTP 301 is not available. The old
`/produkty/` path is handled by Astro's `redirects` config, which emits a
meta-refresh page with `noindex` and a canonical link to the new URL. It works
for visitors and crawlers, but it is a `200` response and it drops the fragment
of old `/produkty/#produkt-…` deep links. A true 301 would need an edge
redirect rule (Cloudflare) outside this repository.

Search-index product URLs, the nav's current-page list, E2E tests and the
glossary were updated in the same change. Collection names (`produkty`,
`produktyPage`, `sekcjeProduktow`) and their content files are unchanged.
