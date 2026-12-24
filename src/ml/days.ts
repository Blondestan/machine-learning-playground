import { median, typicalSpread } from './statistics';

export interface Usual {
  middle: number;
  low: number;
  high: number;
}

export const FEWEST_EARLIER = 5;

/** How many usual distances from the middle still count as normal. */
const REACH = 3.5;
/** A steady history has almost no spread, so small everyday changes need some room. */
const LEAST_SPREAD = { share: 0.1, minutes: 5 };

/** The normal range, learned from earlier days only. Null while there is too little history. */
export function usualRange(earlier: readonly number[]): Usual | null {
  if (earlier.length < FEWEST_EARLIER) return null;
  const middle = median(earlier);
  const spread = Math.max(typicalSpread(earlier), middle * LEAST_SPREAD.share, LEAST_SPREAD.minutes);
  return { middle, low: Math.max(0, middle - REACH * spread), high: middle + REACH * spread };
}

export function isAnomaly(value: number, { low, high }: Usual): boolean {
  return value < low || value > high;
}
