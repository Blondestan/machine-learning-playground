import { type Line, predict } from './regression';
import { type Point, median, typicalSpread } from './statistics';

/** Keeps near-identical numbers from making every tiny difference look odd. */
const SMALLEST_SPREAD = 1;

/** Judges how far a point lies from the line, counted in usual distances. */
export function oddnessJudge(points: readonly Point[], line: Line): (point: Point) => number {
  const miss = ({ x, y }: Point): number => y - predict(line, x);
  const misses = points.map(miss);
  const middle = median(misses);
  const spread = Math.max(typicalSpread(misses), SMALLEST_SPREAD);
  return (point) => Math.abs(miss(point) - middle) / spread;
}
