# 0039. Scope of care as a dedicated subpage

- Status: Accepted
- Date: 2026-12-21
- Amended: 2026-12-21 — per-service links were also filled for services
  without published articles, pointing at their topic pages (still showing
  the preparation state) or the closest published section.

## Context

The homepage rendered the whole scope of care as one flat grid of twelve
text tiles (`#zakres`), reachable from the nav only as an in-page anchor.
The tiles had no hierarchy and no links: twelve comparable blocks competed
on the homepage, and search engines saw a list of service keywords instead
of a page that internal links could point at. Several items also duplicated
the same diseases across tiles.

Other top-level offers are already subpages (`/przepisy/`, `/baza-wiedzy/`,
`/wspolpraca/`), backed by singletons and a shared page header (ADR 0019).
Not every service has a published article to link to: for example the
"Pokarmowy" and "Psychika" knowledge topics had no published articles when
this page was created, so blind per-item linking would point at empty
states.

## Decision

- Move the full scope of care to `/zakres-opieki/`
  (`src/pages/zakres-opieki.astro`), rendered with `SiteLayout` and
  `PageHeader` like `/wspolpraca/`. The nav label "Zakres opieki" stays in
  place; its target changes from the `/#zakres` anchor to the page
  (`page: 'zakres-opieki'` in `Nav.astro`, so `aria-current="page"` applies
  per ADR 0010).
- The `zakres` singleton gains a `lead` and optional per-item `href` /
  `linkLabel` fields (kept in sync in `src/content.config.ts` and
  `src/keystatic/site.ts`). Items stay a flat list in their existing order —
  no grouping into chapters for now. Links are filled only where a real,
  published target exists; an empty `href` renders no link.
- Each service renders as its own `<article>` with an anchor slug derived
  from its title (plus a "Spis usług" index of anchor links), followed by a
  visit CTA to `/#kontakt`.
- The homepage keeps a teaser section with id `zakres` (eyebrow, heading,
  lead, and a link to the page) so existing `/#zakres` links keep landing
  somewhere meaningful. `zakres` leaves the scroll-spy section list in
  `SiteLayout` (amends ADR 0010); the singleton itself is unchanged in
  ownership (amends ADR 0008).

## Consequences

- Editors can rewrite the lead and per-service links in Keystatic under the
  existing "Zakres opieki" singleton; adding a link later only needs the
  two optional fields, no template change.
- Anchors are derived from titles, so renaming a service in the CMS changes
  its anchor (the same trade-off as profile dialog ids on the homepage).
  Grouping the flat list into chapters later keeps the per-service anchors,
  only the heading level changes.
- Items whose topics are still empty have no link yet; fill `href` once
  matching articles are published.
- `/zakres-opieki/` gets canonical, Open Graph, and sitemap entries
  automatically (ADR 0025); only `/szukaj/` is excluded from the sitemap.
