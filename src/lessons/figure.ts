import type { Point } from '../ml/statistics';

/** What the field shows, in real units. The 3D world and the flat chart both draw from this. */
export interface Figure {
  x: Axis;
  y: Axis;
  dots: Dot[];
  strokes: Stroke[];
  bands: Band[];
  centres: Point[];
}

export interface Axis {
  title: string;
  min: number;
  max: number;
  ticks: { at: number; text: string }[];
}

/** A number is the dot's group. */
export type Look = 'plain' | 'quiet' | 'odd' | number;

export interface Dot extends Point {
  look: Look;
  isMine: boolean;
}

export interface Stroke {
  from: Point;
  to: Point;
  kind: 'line' | 'miss';
}

/** The normal range around one spot on the x axis. */
export interface Band {
  x: number;
  low: number;
  high: number;
}

const STEPS = [1, 2, 5];

/** The smallest of 1, 2, 5, 10, 20, 50 and so on that needs at most `most` steps. */
function niceStep(length: number, most: number): number {
  for (let power = 1; ; power *= 10) {
    const step = STEPS.find((base) => length / (base * power) <= most);
    if (step !== undefined) return step * power;
  }
}

/** An axis with round ends that covers the usual range and every value. */
export function axisFor(title: string, values: readonly number[], usual: { min: number; max: number }): Axis {
  const low = Math.min(usual.min, ...values);
  const high = Math.max(usual.max, ...values);
  const step = niceStep(high - low, 6);
  const min = Math.floor(low / step) * step;
  const max = Math.ceil(high / step) * step;
  const count = Math.round((max - min) / step) + 1;
  const ticks = Array.from({ length: count }, (_, index) => ({ at: min + index * step, text: String(min + index * step) }));
  return { title, min, max, ticks };
}

/** Where a value lies along an axis, from 0 to 1. */
export function toShare(value: number, { min, max }: Axis): number {
  return (value - min) / (max - min);
}

export function fromShare(share: number, { min, max }: Axis): number {
  return min + share * (max - min);
}

/** The part of a straight line that fits inside the figure, or null when it misses it. */
export function lineAcross({ slope, intercept }: { slope: number; intercept: number }, x: Axis, y: Axis): Stroke | null {
  let from = x.min;
  let to = x.max;
  if (slope !== 0) {
    const crossings = [(y.min - intercept) / slope, (y.max - intercept) / slope];
    from = Math.max(from, Math.min(...crossings));
    to = Math.min(to, Math.max(...crossings));
  } else if (intercept < y.min || intercept > y.max) {
    return null;
  }
  if (from >= to) return null;
  const at = (value: number): Point => ({ x: value, y: slope * value + intercept });
  return { from: at(from), to: at(to), kind: 'line' };
}
