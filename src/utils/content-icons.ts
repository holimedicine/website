/**
 * Built-in icon set for the `Ikona` content component.
 *
 * The same map drives the Keystatic select options and the inline SVG rendered
 * by `ContentIcon.astro`, so adding an icon here exposes it in the editor
 * without touching the component.
 *
 * Markup is trusted project code: it is authored below, never read from content.
 */
export type ContentIcon = {
  /** Polish label shown in the Keystatic dropdown. */
  label: string;
  /** Inner SVG markup for a 24x24 viewBox with `stroke="currentColor"`. */
  markup: string;
};

export const CONTENT_ICONS = {
  check: {
    label: 'Zaznaczenie',
    markup: '<path d="M20 6 9 17l-5-5"/>',
  },
  alert: {
    label: 'Ostrzeżenie',
    markup:
      '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  },
  info: {
    label: 'Informacja',
    markup:
      '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  },
  heart: {
    label: 'Serce',
    markup:
      '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  },
  leaf: {
    label: 'Liść',
    markup:
      '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
  },
  capsule: {
    label: 'Kapsułka',
    markup:
      '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>',
  },
  clock: {
    label: 'Zegar',
    markup: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  },
  shield: {
    label: 'Tarcza',
    markup:
      '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  },
  sun: {
    label: 'Słońce',
    markup:
      '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  },
  droplet: {
    label: 'Kropla',
    markup:
      '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
  },
  activity: {
    label: 'Aktywność',
    markup: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  },
  flask: {
    label: 'Badania',
    markup:
      '<path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/>',
  },
} as const satisfies Record<string, ContentIcon>;

export type ContentIconName = keyof typeof CONTENT_ICONS;

export const CONTENT_ICON_OPTIONS = Object.entries(CONTENT_ICONS).map(
  ([value, icon]) => ({ label: icon.label, value })
);
