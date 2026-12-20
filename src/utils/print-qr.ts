import { renderSVG } from 'uqr';
import { SITE_URL } from './seo';

/**
 * Target of the “Umów wizytę” CTA (`Nav.astro`, `HeroBanner.astro`): the
 * contact/booking section on the homepage.
 *
 * The printed QR code intentionally points here on every page so a printed
 * article or recipe doubles as a booking flyer. Change this constant (or swap
 * it for an external booking system URL) to retarget every printed code.
 */
export const PRINT_BOOKING_PATH = '/#kontakt';
export const PRINT_BOOKING_URL = new URL(PRINT_BOOKING_PATH, SITE_URL).href;

/**
 * Inline SVG QR code rendered at build time with pure black modules on white.
 * Build-time generation keeps the printed code independent of client
 * JavaScript and crisp at any print size. `border: 0` keeps the SVG small;
 * the quiet zone required for reliable scanning is added with CSS padding.
 * Keep the options in `src/scripts/print.ts` in sync for the runtime
 * “Ten artykuł” regeneration.
 */
const QR_SVG_OPTIONS = {
  ecc: 'M',
  border: 0,
  pixelSize: 1,
  blackColor: '#000000',
  whiteColor: '#ffffff',
} as const;

export function bookingQrSvg(): string {
  return renderSVG(PRINT_BOOKING_URL, QR_SVG_OPTIONS);
}

/**
 * QR code for the exact printed page/modal URL. Rendered at build time for
 * the canonical URL; `src/scripts/print.ts` regenerates it client-side
 * before printing so modal deep links (hash) are encoded too.
 */
export function articleQrSvg(url: string): string {
  return renderSVG(url, QR_SVG_OPTIONS);
}
