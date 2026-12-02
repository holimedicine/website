import { fields } from '@keystatic/core';
import { block, inline } from '@keystatic/core/content-components';
import { CONTENT_ICON_OPTIONS } from '../utils/content-icons';

type ContentAssets = {
  /** Folder under `src/assets/images` that receives uploads, e.g. `src/assets/images/edukacja`. */
  directory: string;
  /** Path prefix stored in the entry, e.g. `/src/assets/images/edukacja/`. */
  publicPath: string;
};

const PL_DIACRITICS: Record<string, string> = {
  ą: 'a',
  ć: 'c',
  ę: 'e',
  ł: 'l',
  ń: 'n',
  ó: 'o',
  ś: 's',
  ź: 'z',
  ż: 'z',
};

/**
 * Turns an uploaded filename into a URL-safe one and appends a short suffix so
 * two uploads called `photo.jpg` never overwrite each other.
 */
export function normalizeImageFilename(originalFilename: string): string {
  const dot = originalFilename.lastIndexOf('.');
  const rawBase = dot > 0 ? originalFilename.slice(0, dot) : originalFilename;
  const rawExtension = dot > 0 ? originalFilename.slice(dot + 1) : 'jpg';
  const base =
    rawBase
      .toLowerCase()
      .replace(/[ąćęłńóśźż]/g, (char) => PL_DIACRITICS[char] ?? char)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'obraz';
  const extension = rawExtension.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base}-${suffix}.${extension}`;
}

/**
 * Photo or illustration inside an MDX body. Unlike the native MDX image, this
 * block exposes a caption and a layout, so editors decide where the graphic
 * sits and whether the text flows around it.
 */
export function contentImage({ directory, publicPath }: ContentAssets) {
  return block({
    label: 'Obraz',
    description:
      'Zdjęcie, ilustracja lub ikona wstawiona w treści. Wybierz plik, dodaj opis i zdecyduj, jak obraz ma się ułożyć względem tekstu.',
    schema: {
      src: fields.image({
        label: 'Plik',
        description: 'JPG, PNG, WebP, GIF lub SVG. Obraz trafia do folderu tego wpisu.',
        directory,
        publicPath,
        transformFilename: normalizeImageFilename,
        validation: { isRequired: true },
      }),
      alt: fields.text({
        label: 'Opis alternatywny (alt)',
        description: 'Krótko opisz, co widać. Wymagane dla czytników ekranu i wyszukiwarek.',
        validation: { isRequired: true },
      }),
      caption: fields.text({
        label: 'Podpis pod obrazem (opcjonalnie)',
        description: 'Widoczny pod obrazem. Zostaw puste, aby go nie pokazywać.',
      }),
      layout: fields.select({
        label: 'Układ',
        description:
          'Pełna szerokość lub wyśrodkowany obraz to bezpieczny wybór. Obrazy po lewej i prawej są opływane przez tekst (na telefonach wracają do pełnej szerokości).',
        options: [
          { label: 'Pełna szerokość', value: 'full' },
          { label: 'Wyśrodkowany, mniejszy', value: 'center' },
          { label: 'Po lewej — tekst opływa', value: 'left' },
          { label: 'Po prawej — tekst opływa', value: 'right' },
        ],
        defaultValue: 'full',
      }),
    },
  });
}

/**
 * Small icon that sits inline inside a sentence. Editors can pick one of the
 * built-in icons or upload their own SVG/PNG, which overrides the preset.
 */
export function contentIcon({ directory, publicPath }: ContentAssets) {
  return inline({
    label: 'Ikona',
    description:
      'Mała ikona w tekście — z gotowego zestawu lub własny plik SVG/PNG. Służy do wyróżnienia fragmentu zdania.',
    schema: {
      preset: fields.select({
        label: 'Ikona z zestawu',
        description: 'Wybierz „Brak”, jeśli wgrywasz własny plik.',
        options: [{ label: 'Brak (użyj własnego pliku)', value: 'none' }, ...CONTENT_ICON_OPTIONS],
        defaultValue: 'check',
      }),
      src: fields.image({
        label: 'Własny plik (opcjonalnie)',
        description: 'Wgrany SVG lub PNG zastąpi ikonę wybraną powyżej.',
        directory,
        publicPath,
        transformFilename: normalizeImageFilename,
      }),
      label: fields.text({
        label: 'Etykieta dla czytników ekranu (opcjonalnie)',
        description:
          'Krótki opis znaczenia ikony. Zostaw puste, jeśli ikona jest wyłącznie dekoracyjna.',
      }),
    },
  });
}
