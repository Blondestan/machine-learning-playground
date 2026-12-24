import { type Point, deviation, fromScale, mean, scaleOf, toScale } from './statistics';

export interface Line {
  slope: number;
  intercept: number;
}

const LEARNING_RATE = 0.06;
const FIRST_GUESS = -0.8;

export function predict({ slope, intercept }: Line, x: number): number {
  return slope * x + intercept;
}

/** Least squares: the line with the smallest squared misses. Null when all points share one x. */
export function fitLine(points: readonly Point[]): Line | null {
  const middle = { x: mean(points.map(({ x }) => x)), y: mean(points.map(({ y }) => y)) };
  const spread = points.reduce((sum, { x }) => sum + (x - middle.x) ** 2, 0);
  if (spread === 0) return null;
  const slope = points.reduce((sum, { x, y }) => sum + (x - middle.x) * (y - middle.y), 0) / spread;
  return { slope, intercept: middle.y - slope * middle.x };
}

/** R²: the part of the differences in y that the line explains, from 0 to 1. */
export function explained(points: readonly Point[], line: Line): number {
  const total = deviation(points.map(({ y }) => y)) ** 2;
  if (total === 0) return 1;
  return 1 - mean(points.map(({ x, y }) => (y - predict(line, x)) ** 2)) / total;
}

export function averageMiss(points: readonly Point[], line: Line): number {
  return mean(points.map(({ x, y }) => Math.abs(y - predict(line, x))));
}

/** Gradient descent: starts with a bad guess and corrects it a little on every step. */
export function learnLine(points: readonly Point[], steps: number): Line[] {
  const across = scaleOf(points.map(({ x }) => x));
  const up = scaleOf(points.map(({ y }) => y));
  const scaled = points.map(({ x, y }) => ({ x: toScale(x, across), y: toScale(y, up) }));

  let guess: Line = { slope: FIRST_GUESS, intercept: FIRST_GUESS };
  const unscale = ({ slope, intercept }: Line): Line => {
    const realSlope = (slope * up.spread) / across.spread;
    return { slope: realSlope, intercept: fromScale(intercept, up) - realSlope * across.middle };
  };

  const lines = [unscale(guess)];
  for (let step = 0; step < steps; step++) {
    const misses = scaled.map(({ x, y }) => ({ x, miss: predict(guess, x) - y }));
    guess = {
      slope: guess.slope - LEARNING_RATE * 2 * mean(misses.map(({ x, miss }) => x * miss)),
      intercept: guess.intercept - LEARNING_RATE * 2 * mean(misses.map(({ miss }) => miss)),
    };
    lines.push(unscale(guess));
  }
  return lines;
}
