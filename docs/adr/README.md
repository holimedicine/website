# Architecture Decision Records (ADRs)

This folder records the significant architectural decisions made while migrating
the site from hand-written static HTML to an Astro + Keystatic project. Read the
relevant ADR **before** changing an area it covers — several decisions look
arbitrary without the surrounding context.

This file is the canonical ADR process; [`AGENTS.md`](../../AGENTS.md) points here
rather than duplicating the rules.

## Index

| #                                                        | Title                                                  | Status   | Date                                        |
| -------------------------------------------------------- | ------------------------------------------------------ | -------- | ------------------------------------------- |
| [0001](./0001-migrate-to-astro.md)                       | Migrate the static site to Astro                       | Accepted | 2026-10-01                                  |
| [0002](./0002-tailwind-v4-via-postcss.md)                | Styling with Tailwind CSS v4 via PostCSS               | Accepted | 2026-10-01 (amended 2026-11-15)             |
| [0003](./0003-keystatic-cms.md)                          | Use Keystatic as the CMS with GitHub storage           | Accepted | 2026-10-01 (amended 2026-11-10, 2026-11-14) |
| [0004](./0004-content-collections-mdx.md)                | Manage edukacja/przepisy as MDX content collections    | Accepted | 2026-10-01 (amended 2026-11-10, 2026-11-14, 2026-12-02) |
| [0005](./0005-keystatic-dev-only.md)                     | Keystatic runs in dev only; production build is static | Accepted | 2026-10-01                                  |
| [0006](./0006-github-pages-deploy.md)                    | Deploy to GitHub Pages with GitHub Actions             | Accepted | 2026-10-01                                  |
| [0007](./0007-base-path-and-withbase.md)                 | Project-page base path and the `withBase()` helper     | Superseded by [0021](./0021-custom-domain-holimedicine-eu.md) | 2026-10-01                |
| [0008](./0008-homepage-content-in-keystatic.md)          | Manage homepage content as Keystatic singletons        | Accepted | 2026-10-27 (amended 2026-10-30, 2026-12-02, 2026-12-15, 2026-12-21) |
| [0009](./0009-remove-galeria-and-opinie.md)              | Remove the Galeria page and Opinie section             | Accepted (Opinie superseded by 0040) | 2026-10-27 (amended 2026-12-26)             |
| [0010](./0010-nav-active-state.md)                       | Nav active state and homepage scroll-spy               | Accepted | 2026-10-27 (amended 2026-11-15, 2026-11-19, 2026-11-24, 2026-12-21) |
| [0011](./0011-remove-subpage-back-link.md)               | Remove the subpage "back to homepage" link             | Accepted | 2026-10-29                                  |
| [0012](./0012-nav-responsive-breakpoint.md)              | Responsive nav breakpoint and mobile CTA               | Accepted | 2026-10-29 (amended 2026-11-15, 2026-11-16, 2026-11-24) |
| [0013](./0013-e2e-tests-with-playwright.md)              | Playwright E2E tests gated by builds and CI            | Accepted | 2026-10-31 (amended 2026-11-22, 2026-12-02) |
| [0014](./0014-configurable-recipe-categories.md)         | Configurable recipe categories                         | Accepted | 2026-11-10 (amended 2026-11-14, 2026-11-22) |
| [0015](./0015-recipe-details-modal.md)                   | Recipe details modal with hash deep links              | Accepted | 2026-11-14 (amended 2026-11-26)             |
| [0016](./0016-education-cards-and-modal.md)              | Education cards with details modal                     | Accepted | 2026-11-14 (amended 2026-11-27)             |
| [0017](./0017-product-recommendations-as-collections.md) | Product recommendations as content collections         | Accepted | 2026-11-14                                  |
| [0018](./0018-light-theme-and-responsive-hero-banner.md) | Light sage/steel theme and responsive hero banner      | Accepted | 2026-11-15 (amended 2026-11-17, 2026-11-18) |
| [0019](./0019-collaboration-page-singleton.md)           | Collaboration page backed by a Keystatic singleton     | Accepted | 2026-11-16 (amended 2026-11-16, 2026-11-18) |
| [0020](./0020-collaborator-directory-page.md)            | Collaborator directory page behind a collaboration CTA | Accepted | 2026-11-18 (amended 2026-11-19, 2026-11-20, 2026-12-02) |
| [0021](./0021-custom-domain-holimedicine-eu.md)          | Custom domain `holimedicine.eu` at the site root        | Accepted | 2026-11-19                                  |
| [0022](./0022-profile-popups-and-galleries.md)           | Profile cards with popups and per-doctor galleries     | Accepted | 2026-11-20 (amended 2026-11-21, 2026-12-02) |
| [0023](./0023-baza-wiedzy-hub-with-cta-tiles.md)         | Baza wiedzy hub with two CTA tiles                     | Accepted | 2026-11-21 (amended 2026-11-27)             |
| [0024](./0024-static-site-search.md)                     | Static site search over recipes and the knowledge base | Accepted | 2026-11-23 (amended 2026-11-27)             |
| [0025](./0025-seo-metadata-and-crawler-basics.md)        | SEO metadata, canonical URLs and crawler basics        | Accepted | 2026-11-26 (amended 2026-12-02)             |
| [0026](./0026-recipe-authors.md)                         | Recipe author field and author in the recipe modal     | Accepted | 2026-11-26                                  |
| [0027](./0027-baza-wiedzy-taxonomy-and-article-pages.md) | Baza wiedzy taxonomy, section pages and article pages  | Accepted | 2026-11-27 (amended 2026-11-30, 2026-12-04, 2026-12-14, 2026-12-15, 2026-12-20) |
| [0028](./0028-youtube-embeds.md)                         | YouTube embeds as a Keystatic content component        | Accepted | 2026-12-01                                  |
| [0029](./0029-content-images-and-icons.md)               | Content images and icons in MDX bodies                 | Accepted | 2026-12-01 (amended 2026-12-02)             |
| [0030](./0030-responsive-content-images.md)              | Responsive content images through astro:assets         | Accepted | 2026-12-02 (amended 2026-12-04)              |
| [0031](./0031-print-stylesheet-and-printable-modals.md)  | Print stylesheet and printable recipe/product modals   | Accepted | 2026-12-05 (amended 2026-12-05)             |
| [0032](./0032-running-print-chrome-and-booking-qr.md)    | Running print chrome with a booking QR code            | Accepted | 2026-12-05 (amended 2026-12-20)             |
| [0033](./0033-home-screen-icons-and-web-app-manifest.md) | Home-screen icons and a web app manifest               | Accepted | 2026-12-07                                  |
| [0034](./0034-article-table-of-contents.md)              | Article table of contents                              | Accepted | 2026-12-09 (amended 2026-12-11)             |
| [0035](./0035-split-kaciki-collections-and-film-categories.md) | Split Kąciki into dedicated collections and film categories | Accepted | 2026-12-14                            |
| [0036](./0036-google-calendar-schedule-embed.md)        | Google Calendar work schedule embed in the Kontakt section | Accepted | 2026-12-15                            |
| [0037](./0037-self-hosted-fonts-and-accessibility-baseline.md) | Self-hosted variable fonts and accessibility baseline | Accepted | 2026-12-20                            |
| [0038](./0038-custom-404-page.md)                        | Custom 404 page with recovery links                    | Accepted | 2026-12-20                                  |
| [0039](./0039-scope-of-care-subpage.md)                  | Scope of care as a dedicated subpage                   | Accepted | 2026-12-21 (amended 2026-12-21)             |
| [0040](./0040-moderated-patient-opinions.md)           | Moderated patient opinions as CMS content, submitted to a local queue | Accepted | 2026-12-26                                  |

## When to add an ADR

Add one when a change is architecturally significant:

- framework, build, or dependency changes;
- CMS or content-model changes (fields, collections, singletons, storage);
- routing, base path, or deployment changes;
- client-side strategy (hydration, scripts, third-party embeds);
- any decision that would look arbitrary without context.

Do not add one for bug fixes, copy edits, styling tweaks, or reversible
refactors. When in doubt, prefer a short ADR over losing the reasoning.

## Maintaining ADRs

- ADRs are historical records: do not rewrite an accepted decision.
- If a decision evolves, add `Amended: YYYY-MM-DD — what changed` to the ADR and
  update its row in the index.
- If a decision is reversed, set `Status: Superseded by NNNN` and write a new ADR.
- Update ADRs in the same change as the code they describe.

## Adding a new ADR

1. Copy the template below into `NNNN-short-title.md` (next number, zero-padded).
2. Add a row to the index table above, including the date.
3. Keep it short: context, decision, consequences. Include gotchas.

```markdown
# NNNN. Title

- Status: Proposed | Accepted | Superseded by NNNN
- Date: YYYY-MM-DD
- Amended: YYYY-MM-DD — what changed (optional)

## Context

What is the problem and the forces at play?

## Decision

What did we decide, and why?

## Consequences

What becomes easier or harder? Any gotchas worth remembering?
```
