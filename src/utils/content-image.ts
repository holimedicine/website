import type { ImageMetadata } from 'astro';

/**
 * A content image resolved to something a component can render.
 *
 * - `raster` — imported from `src/assets` and safe for `<Image>`/`<Picture>`.
 * - `raw` — SVG or GIF imported as a URL so it keeps its vector/animation.
 * - `external` — an absolute `http(s)` or `data:` URL rendered as-is.
 */
export type ResolvedContentImage =
  | { kind: 'raster'; image: ImageMetadata }
  | { kind: 'raw'; src: string }
  | { kind: 'external'; src: string };

/**
 * Every raster image under `src/assets/images`. Importing eagerly gives the
 * resolver a synchronous map and lets Astro generate only the variants that a
 * page actually asks for; unused originals are pruned from `dist` at build time.
 */
const rasterImages = import.meta.glob<{ default: ImageMetadata }>(
  '/src/assets/images/**/*.{jpg,jpeg,png,webp,avif}',
  { eager: true }
);

/** SVG and GIF files keep their original bytes, so they are imported as URLs. */
const passthroughImages = import.meta.glob<string>('/src/assets/images/**/*.{svg,gif}', {
  eager: true,
  query: '?url',
  import: 'default',
});

const isExternal = (value: string) => /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value);

/**
 * Turns a path stored in Keystatic (`/src/assets/images/...`) into renderable
 * data. Throws for missing files so a broken reference fails the build instead
 * of rendering an empty `<img>`.
 */
export function resolveContentImage(src?: string | null): ResolvedContentImage | null {
  const value = src?.trim();
  if (!value) return null;

  if (isExternal(value)) {
    return { kind: 'external', src: value };
  }

  const path = value.startsWith('/') ? value : `/${value}`;

  const raster = rasterImages[path];
  if (raster) {
    return { kind: 'raster', image: raster.default };
  }

  const raw = passthroughImages[path];
  if (raw) {
    return { kind: 'raw', src: raw };
  }

  throw new Error(
    `Nie znaleziono obrazu „${value}”. Pliki treści trzymamy w src/assets/images/ — sprawdź ścieżkę i nazwę pliku.`
  );
}
