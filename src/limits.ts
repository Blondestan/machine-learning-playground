/** What a visitor may enter. The page and the store both check against these. */
export interface Limit {
  min: number;
  max: number;
}

export const LIMITS = {
  /** Centimetres. */
  height: { min: 120, max: 220 },
  /** Kilograms. */
  weight: { min: 30, max: 250 },
  /** Minutes walked in one day. */
  minutes: { min: 0, max: 600 },
} as const satisfies Record<string, Limit>;

export const MOST_PEOPLE = 500;
export const MOST_WALKS = 1000;
export const DAYS_KEPT = 30;

const DAY_MILLISECONDS = 86_400_000;

export function isAllowed(value: unknown, { min, max }: Limit): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

/** The calendar day in UTC, such as 2026-12-24, so every visitor shares the same "today". */
export function dayOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(day: string, count: number): string {
  return dayOf(new Date(Date.parse(day) + count * DAY_MILLISECONDS));
}

/** How many days `day` lies before `today`, or null when it is not a real calendar day. */
export function daysBefore(day: string, today: string): number | null {
  const time = /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(day) : NaN;
  if (Number.isNaN(time) || dayOf(new Date(time)) !== day) return null;
  return (Date.parse(today) - time) / DAY_MILLISECONDS;
}
