export interface Opinia {
  authorDisplay: string;
  rating: number;
  body: string;
  /** Publication date in YYYY-MM-DD form. */
  date: string;
}

const dateFormatter = new Intl.DateTimeFormat('pl-PL', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** Formats a YYYY-MM-DD date the Polish way, e.g. „26 grudnia 2026”. */
export function formatOpiniaDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return dateFormatter.format(new Date(Date.UTC(year, month - 1, day)));
}

/** Newest first; falls back to the author name for same-day ties. */
export function sortOpinie(opinie: Opinia[]): Opinia[] {
  return [...opinie].sort(
    (a, b) => b.date.localeCompare(a.date) || a.authorDisplay.localeCompare(b.authorDisplay, 'pl')
  );
}

/** Average rating formatted Polish-style („4,9”), or null when there are none. */
export function averageRating(opinie: Opinia[]): string | null {
  if (opinie.length === 0) return null;
  const average = opinie.reduce((sum, opinia) => sum + opinia.rating, 0) / opinie.length;
  return average.toFixed(1).replace('.', ',');
}
