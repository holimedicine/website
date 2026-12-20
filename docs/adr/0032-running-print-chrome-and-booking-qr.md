# 0032. Running print chrome with a booking QR code

- Status: Accepted
- Date: 2026-12-05
- Amended: 2026-12-20 — the print footer gains the second, labelled “Ten artykuł” QR (build-time canonical SVG, regenerated client-side before printing for the exact URL incl. modal hashes), the contact phone/e-mail from the `contact` singleton, and `uqr` moves to `dependencies` as a lazily loaded client chunk; later the same day the footer text column gained a 52 mm floor (phone/e-mail on separate lines, 14 mm QRs, 6.5 pt source URL) so the band cannot be squeezed narrow in WebKit or overgrow the bottom margin, and the bands' side insets were normalized per engine (0 in Firefox/Safari, 15 mm in Chromium) so WebKit spans the full content width instead of clipping the booking label at the paper edge.

## Context

ADR 0031 introduced a print stylesheet and a single `.print-footer` printed after
the content. A footer that appears only at the end of the last page is easy to
miss and leaves earlier pages unbranded. Every printed page should carry
`holimedicine.eu`, the page path (or the open modal’s deep link), and a QR code
that opens the visit-booking section (`/#kontakt`).

The site is static, so the QR has to be generated at build time and must work
without client JavaScript — printing with `Ctrl/Cmd+P` cannot depend on the
modal script. The QR target is identical on every page, so it does not need to be
regenerated per URL.

## Decision

- `src/utils/print-qr.ts` renders one inline SVG QR at build time with `uqr`, a
  dependency-free ESM package added as a **devDependency**. It encodes
  `https://holimedicine.eu/#kontakt`; modules stay pure black on white and the
  quiet zone is CSS padding. Change `PRINT_BOOKING_PATH` to retarget every
  printed code.
- `src/components/PrintChrome.astro` renders a hidden `.print-chrome` with a
  running header (wordmark + path) and footer (wordmark, full URL, QR, and
  “Umów wizytę”). `SiteLayout.astro` mounts it once for every page.
- `src/scripts/print.ts` refreshes `[data-print-url]` and `[data-print-path]` on
  `beforeprint`, so recipe/product modals print their deep link
  (`/przepisy/#przepis-…`) in both the header and footer.
- The bands use `position: fixed` so they repeat on every printed page. Margin
  handling is browser-specific:
  - **Chromium/Edge/Opera:** `@page` margin `0`; the same margins are applied as
    `body` padding (`18mm 15mm 30mm`) with `box-decoration-break: clone`, which
    Chromium repeats on every page. Bands sit at `top: 7mm` / `bottom: 5mm`.
  - **Firefox/Safari:** keep the `@page` margins and place the bands with
    negative offsets (`top: -11mm`, `bottom: -25mm`) so they sit in the margins.
    Chromium is excluded with an `@supports` query that checks for
    `box-decoration-break` and excludes `-moz-appearance` / `-webkit-touch-callout`.
- Printing always starts at the top of the window: `beforeprint` saves the scroll
  position and scrolls to `(0, 0)`; `afterprint` restores it. Chromium positions
  the fixed footer relative to the scrolled viewport, so without this the QR
  footer disappears when printing from halfway down a page.
- The open-dialog rule exempts `.print-chrome`, and the open dialog is still
  moved to normal flow for pagination (ADR 0031).
- Amended 2026-12-20: the footer band also carries a second QR code labelled
  “Ten artykuł” encoding the exact printed page/modal URL (the booking QR
  keeps its “Umów wizytę” label at the right edge), plus the phone/e-mail
  from the `contact` singleton. The article QR is rendered at build time
  for the canonical URL (`articleQrSvg()` in `src/utils/print-qr.ts`) and
  regenerated in `src/scripts/print.ts` on `beforeprint`, so modal deep
  links (hash) are encoded as well. It sits in the footer beside the
  booking QR rather than in the header, fitting the existing 30 mm bottom
  margin without enlarging any `@page` margins. Because the browser now
  bundles the generator, `uqr` moved from `devDependencies` to
  `dependencies`; the chunk is dynamically imported and warmed on page
  load/first interaction, with the build-time SVG as the no-JS fallback.

## Consequences

- Chrome/Edge/Opera print the header, footer, and QR on every page, including
  modal deep links, with no runtime dependency and with JavaScript disabled.
- Firefox repeats fixed bands but does not clone body padding; the negative-offset
  fallback keeps them in the `@page` margins, but verify long articles before
  relying on Firefox.
- WebKit has a long-standing bug where fixed elements print only on the first
  page; Safari may show the chrome once. The `@page` margins still keep text off
  the paper edge.
- The inline SVG adds roughly 6 KB of HTML per page (once, not per modal).
- The printed URL comes from `window.location.href`, so local/preview prints
  show the local URL while production prints show `https://holimedicine.eu/...`.
- `uqr` is needed at build time only. Keep it in `devDependencies` and make sure
  the deployment install does not omit dev dependencies (`npm ci` does not).
- Amended 2026-12-20: `uqr` is now also bundled for the browser (lazy chunk
  warmed on load), so it lives in `dependencies`. The article QR falls back
  to the build-time canonical SVG when JS is unavailable or the chunk has
  not loaded yet, and its label/URL text is refreshed together with the QR
  in `updatePrintMeta`.
- Amended 2026-12-20 (later the same day): the footer band's text column
  carries a `min-width: 52mm` floor and the QR SVGs shrank from 16 mm to
  14 mm, with the phone/e-mail from the `contact` singleton printed on
  separate lines and the source URL at 6.5 pt. Without the floor, WebKit
  squeezed the text column to a few characters per line; the wrapped
  column then made the band taller than the 30 mm bottom margin so it
  overlapped the article text. The band now measures ~23 mm even for the
  longest article paths. The bands also use `left/right: 0` by default
  with `15mm` restored inside the Chromium `@supports` block: in
  Firefox/Safari the `@page` margins already inset the fixed containing
  block, so the previous `15mm` insets double-counted and left only a
  150 mm band, overflowing the booking label past the paper edge. Both
  QR labels may wrap (`overflow-wrap: anywhere`) as a guard against
  printer scaling shrinking the printable area.
