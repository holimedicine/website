# 0036. Google Calendar work schedule embed in the Kontakt section

- Status: Accepted
- Date: 2026-12-15
- Amended: 2026-12-15 — the schedule now opens in the monthly view.

## Context

The contact section (`#kontakt`) already has accordions for the visit
description and the price list. Patients also need to see when the practice is
open without leaving the page. The schedule is maintained in a public Google
Calendar (`Harmonogram pracy`) and should follow it automatically.

The site is static on GitHub Pages, so there is no server to proxy the calendar.
Google's iframe embed exposes `mode` (MONTH / WEEK / AGENDA) and display options,
but no date-range parameter. The public ICS feed exists, but a build-time list
would only update on rebuilds and would add a dependency plus a scheduled
deploy.

## Decision

- Add `scheduleEnabled`, `scheduleHeading`, and `scheduleEmbedUrl` to the
  `contact` singleton (ADR 0008).
- Render a third native `<details>` accordion under the price list. It appears
  only when the checkbox is on and the URL is non-empty.
- Embed the Google Calendar iframe with `loading="lazy"`, an accessible `title`,
  and `referrerpolicy="strict-origin-when-cross-origin"`; make it responsive
  through a fixed-height wrapper instead of the generated 800 × 600 attributes.
- Default to `mode=AGENDA` with tabs visible, so visitors see the closest dates
  first and can switch to month or week.
- Validate the URL in the content schema and in Keystatic: only
  `https://calendar.google.com/calendar/embed?...` or an empty string.
- Add a fallback link that opens the embed in a new tab, and hide the iframe in
  print styles.

## Consequences

- The calendar stays in sync with Google automatically; adding or moving events
  needs no rebuild or CMS edit.
- Google does not support a fixed three-month range. Agenda shows the upcoming
  events (roughly two months depending on volume), while month view shows one
  month at a time. An exact three-month list would require parsing the ICS feed
  at build time and a scheduled rebuild.
- The iframe lives inside a closed `<details>` and is lazy-loaded, so it does not
  delay the initial page load. Opening the section makes a third-party request
  to Google; the calendar must be public (events shared with details, not only
  free/busy) for the schedule to be visible. At the time of writing the public
  ICS feed contains no events, so the embed stays empty until events are added
  with public visibility.
- Keystatic can hide the section at any time; the change is a normal content
  commit.
- If a Content Security Policy is introduced later, it must allow
  `https://calendar.google.com` in `frame-src`.

## Amendment (2026-12-15) — monthly view by default

The embed now uses `mode=MONTH` instead of `mode=AGENDA`, so visitors see the
monthly grid first. The tabs stay visible, so the agenda and week views remain
one click away.
