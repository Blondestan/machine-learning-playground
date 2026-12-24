import southernZones from './southern-zones.json';

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = (typeof SEASONS)[number];

export interface Setting {
  season: Season;
  /** The season that the date asks for. */
  automatic: Season;
  isAutomatic: boolean;
  /** The season whose length of day counts, which can change while the page is open. */
  seasonAt: (date: Date) => Season;
  layout: number;
  /** A time such as 21:30, or null to follow the clock. */
  time: string | null;
}

const MONTHS_APART = 6;

/** The season by whole months: in the north, spring is March to May. The south is half a year apart. */
export function seasonOn(date: Date, isSouthern: boolean): Season {
  const month = (date.getMonth() + (isSouthern ? MONTHS_APART : 0)) % 12;
  if (month >= 2 && month <= 4) return 'spring';
  if (month >= 5 && month <= 7) return 'summer';
  if (month >= 8 && month <= 10) return 'autumn';
  return 'winter';
}

/** Tells the hemisphere from the device's time zone, which needs no permission or network. */
export function isSouthernZone(timeZone: string): boolean {
  return southernZones.includes(timeZone);
}

/** The season that `?season=` names, or null when it should follow the date, as `?season=auto` asks. */
export function chosenSeason(search: string): Season | null {
  const requested = new URLSearchParams(search).get('season');
  return SEASONS.find((season) => season === requested) ?? null;
}

/** Uses `?layout=` when it is a valid layout number, and a random layout otherwise. */
export function pickLayout(search: string, count: number, random: () => number = Math.random): number {
  const requested = new URLSearchParams(search).get('layout');
  if (requested !== null && /^\d$/.test(requested) && Number(requested) < count) {
    return Number(requested);
  }
  return Math.floor(random() * count);
}
