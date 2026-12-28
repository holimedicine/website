# 0040. Moderated patient opinions as CMS content, submitted to a local queue

- Status: Accepted
- Date: 2026-12-26
- Amended: 2026-12-28 — the live ZnanyLekarz rating/opinions are embedded with the official widget (see Decision)

## Context

ADR 0009 removed the old Opinie section: reviews lived only in each visitor's
`localStorage`, were never shared, and could not be moderated. The practice now
wants real, public patient opinions on the site — visitors submit a name,
surname, rating (1–5) and review text, accept the required consents, and the
practice can reject or remove a review (e.g. one planted by a competitor)
before it ever becomes public.

Constraints from earlier decisions: the site is fully static (GitHub Pages,
ADR 0005/0006), Keystatic runs in dev only, and content is edited in Keystatic
(ADR 0003/0004, ADR 0004). Published reviews must not look selectively chosen:
under EU consumer law (the Omnibus directive as implemented in Poland) all
moderation-passing opinions — positive and negative alike — are published, and
the verification method is disclosed. Publishing only praise would be unlawful
and misleading.

## Decision

Published opinions are ordinary Keystatic content, moderated by hand before
they exist:

- A JSON **opinie** collection (`src/content/opinie/*.json`): display author
  ("first name + surname initial", e.g. „Anna K.”), rating 1–5, body, and date.
  The full name and e-mail from the form are never stored in published content.
- An **opiniePage** singleton (`src/content/opinie-page/index.json`) holds the
  editable copy for the homepage teaser section and the `/opinie/` page,
  including the optional external-portal (ZnanyLekarz) link, which is rendered
  separately and never merged into the site's own average rating.
- Amended 2026-12-28: the external block embeds the official ZnanyLekarz
  widget snippet (`src/components/ZnanyLekarzWidget.astro`, type `big`,
  opinions on) instead of a plain link, so the live star rating is always
  current with no scraping (which would break ZnanyLekarz's terms and fail
  on their bot protection). The anchor in the snippet is the no-JS fallback.
- Homepage: an `Opinie` box in the left column under the „Zakres opieki”
  teaser, beside the Kontakt box (grid areas `zakres`/`opinie`/`kontakt` in
  `.home-closing-layout`), showing up to three latest opinions. On mobile the
  areas reorder to zakres → kontakt → opinie, so the box cannot push the
  booking contact down. Amended 2026-12-28: the widget card (min-height
  reserved in `.zl-widget-box`; hidden in print) sits in this box under
  „Opinie na innych portalach”, and its loader script comes from
  `platform.docplanner.com` — disclosed in the Polityka prywatności. The
  snippet is `saas-only`, so without an active ZnanyLekarz online-booking
  plan it may degrade to the plain „Umów wizytę” anchor; check the rendered
  widget locally before relying on the star display. Verified 2026-12-28:
  `widget.js` sends `document.location.href` as the widget `referer`, and
  `widgets.znanylekarz.pl` (CloudFront) returns **403 for IP-literal
  referers** (`http://127.0.0.1:…`) while `localhost` and the production
  domain return 200 — so local previews must use the `localhost` hostname,
  never `127.0.0.1` (Playwright's `127.0.0.1:4323` preview URL therefore
  mocks the widget scripts). A hand-rolled direct `<iframe>` embed was
  rejected: the endpoint 404s on malformed `id` params and loses the
  loader's resize handling.
- `/opinie/`: all published opinions plus the submission form. The listings
  split into two columns — own opinions (`ownHeading`) on the left,
  ZnanyLekarz (`externalHeading` + widget) on the right — stacked into one
  column below 900px. The form
  collects first name, surname, e-mail (unpublished; needed to handle
  moderation contact and data-subject requests), rating, text, an explicit
  "I used the practice's services" statement, acceptance of the Regulamin
  opinii, and a GDPR consent covering processing + publication as
  "first name + initial". Separate `/polityka-prywatnosci/` and
  `/regulamin-opinii/` pages carry the legal texts.

Submission transport, without a production backend yet:

- **Locally** (`astro dev`): a dev-server middleware in `astro.config.mjs`
  (`opinieLocalIntegration`) validates the payload and writes it to the
  gitignored `.opinie-pending/` queue. Nothing is published from the queue;
  the practice copies an accepted submission into Keystatic by hand.
- **Production**: when `PUBLIC_OPINIE_ENDPOINT_URL` is set, the form POSTs
  JSON there (intended future home: a Cloudflare Worker + D1 queue with
  Turnstile, per the earlier analysis; a home Mac mini was rejected as the
  public endpoint because uptime, patching, backups and GDPR art. 32 duties
  would fall on a residential connection). Until then, the static build
  falls back to composing a `mailto:` to the gabinet, which moderates and
  enters accepted opinions in Keystatic the same way.

## Consequences

- ADR 0009's Opinie removal is superseded in part: real testimonials return,
  but CMS-managed and server-rendered at build time — exactly the shape ADR
  0009 asked for ("should be CMS-managed and server-rendered, not stored
  client-side"). The Galeria part of ADR 0009 stands.
- Moderation happens *before* publication, so a planted negative review never
  appears publicly; removal from the site is deleting the Keystatic entry and
  rebuilding, which is immediate enough for a practice publishing by hand.
- Identity cannot be truly verified without disproportionate data (e.g.
  PESEL); the disclosed method is the signed statement + e-mail + moderation,
  described in the Regulamin opinii. Do not label opinions "verified" in a
  stronger sense than that.
- The legal texts are drafts for lawyer review before launch — in particular
  the GDPR information clause, retention periods, and the medical-context
  rule (opinions must not contain health data; moderators redact/reject such
  content).
- Gotchas: the dev queue only exists under `astro dev`; `npm run preview`
  serves the static build (mailto fallback). `.opinie-pending/` is gitignored
  and must never be committed (it contains personal data). The external
  ZnanyLekarz URL lives in the opiniePage singleton — fill it in Keystatic,
  and keep its rating separate from the site's own average.
