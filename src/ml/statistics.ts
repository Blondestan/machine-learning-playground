export interface Point {
  x: number;
  y: number;
}

/** Makes the median distance comparable with a standard deviation. */
const MEDIAN_DISTANCE_TO_DEVIATION = 1.4826;

export function mean(values: readonly number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function deviation(values: readonly number[]): number {
  const middle = mean(values);
  return Math.sqrt(mean(values.map((value) => (value - middle) ** 2)));
}

export function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  const upper = sorted[half] ?? 0;
  return sorted.length % 2 === 1 ? upper : ((sorted[half - 1] ?? 0) + upper) / 2;
}

/** The usual distance from the middle. A few wild values barely change it, unlike a standard deviation. */
export function typicalSpread(values: readonly number[]): number {
  const middle = median(values);
  return median(values.map((value) => Math.abs(value - middle))) * MEDIAN_DISTANCE_TO_DEVIATION;
}

/** Puts a measurement on a scale where 0 is average and 1 is one standard deviation above it. */
export interface Scale {
  middle: number;
  spread: number;
}

export function scaleOf(values: readonly number[]): Scale {
  return { middle: mean(values), spread: deviation(values) || 1 };
}

export function toScale(value: number, { middle, spread }: Scale): number {
  return (value - middle) / spread;
}

export function fromScale(value: number, { middle, spread }: Scale): number {
  return value * spread + middle;
}
