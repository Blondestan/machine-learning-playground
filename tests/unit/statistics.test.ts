import { describe, expect, it } from 'vitest';
import { isAnomaly, usualRange } from '../../src/ml/days';
import { findGroups } from '../../src/ml/groups';
import { oddnessJudge } from '../../src/ml/outliers';
import { averageMiss, explained, fitLine, learnLine, predict } from '../../src/ml/regression';
import { type Point, deviation, median, typicalSpread } from '../../src/ml/statistics';

const onLine: Point[] = [150, 160, 170, 180, 190].map((x) => ({ x, y: 0.5 * x - 10 }));

describe('statistics', () => {
  it.each([
    [[], 0],
    [[4], 4],
    [[9, 1, 5], 5],
    [[1, 100, 2, 3], 2.5],
  ])('finds the median of %j', (values, middle) => expect(median(values)).toBe(middle));

  it('keeps one wild value from stretching the spread', () => {
    const calm = [9, 10, 10, 11, 12];
    expect(typicalSpread([...calm, 1000])).toBeLessThan(3);
    expect(deviation([...calm, 1000])).toBeGreaterThan(300);
  });
});

describe('linear regression', () => {
  it('finds a line that runs through every point', () => {
    const line = fitLine(onLine);
    expect(line?.slope).toBeCloseTo(0.5);
    expect(line?.intercept).toBeCloseTo(-10);
    if (line) {
      expect(explained(onLine, line)).toBeCloseTo(1);
      expect(averageMiss(onLine, line)).toBeCloseTo(0);
    }
  });

  it('matches a known result', () => {
    // Worked out by hand: means 2 and 11/3, slope 5/2.
    const line = fitLine([{ x: 1, y: 1 }, { x: 2, y: 4 }, { x: 3, y: 6 }]);
    expect(line?.slope).toBeCloseTo(2.5);
    expect(line?.intercept).toBeCloseTo(-4 / 3);
  });

  it('has no line for equal heights or no points', () => {
    expect(fitLine([{ x: 170, y: 60 }, { x: 170, y: 80 }])).toBeNull();
    expect(fitLine([])).toBeNull();
  });

  it('learns the same line step by step, and misses less on every step', () => {
    const points = [...onLine, { x: 165, y: 90 }, { x: 185, y: 60 }];
    const best = fitLine(points);
    const lines = learnLine(points, 60);
    expect(lines).toHaveLength(61);
    expect(lines.at(-1)?.slope).toBeCloseTo(best?.slope ?? NaN, 2);
    const scores = lines.map((line) => explained(points, line));
    scores.slice(1).forEach((score, index) => expect(score).toBeGreaterThan(scores[index] ?? NaN));
  });
});

describe('outliers', () => {
  it('singles out the point that breaks the pattern', () => {
    const odd = { x: 171, y: 130 };
    const points = [...onLine, ...onLine.map(({ x, y }) => ({ x: x + 3, y: y + 3 })), odd];
    const line = fitLine(points);
    const oddness = oddnessJudge(points, line ?? { slope: 0, intercept: 0 });
    expect(points.filter((point) => oddness(point) > 3.5)).toEqual([odd]);
  });

  it('does not call tiny differences odd when everybody is on the line', () => {
    const oddness = oddnessJudge(onLine, { slope: 0.5, intercept: -10 });
    expect(oddness({ x: 170, y: 76 })).toBe(1);
  });
});

describe('grouping', () => {
  const crowd = (x: number, y: number): Point[] => [-1, 0, 1].flatMap((dx) => [-1, 1].map((dy) => ({ x: x + dx, y: y + dy })));
  const points = [...crowd(190, 95), ...crowd(160, 55), ...crowd(175, 75)];

  it('finds three clear groups and numbers them from left to right', () => {
    const { last, nearest, rounds } = findGroups(points, 3);
    expect(last.members).toEqual([2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1]);
    expect(last.centres[0]?.x).toBeCloseTo(160);
    expect(last.centres[0]?.y).toBeCloseTo(55);
    expect(nearest({ x: 200, y: 110 })).toBe(2);
    expect(rounds.at(-1)?.moved).toBe(0);
  });

  it('copes with fewer different points than groups, and with none', () => {
    const { last } = findGroups([{ x: 170, y: 70 }, { x: 170, y: 70 }], 4);
    expect(last.centres).toHaveLength(1);
    expect(last.members).toEqual([0, 0]);
    expect(findGroups([], 3).last.members).toEqual([]);
  });
});

describe('days', () => {
  it('calls 100 an anomaly after days of 10', () => {
    const usual = usualRange([10, 10, 10, 10, 10, 10]);
    expect(usual && isAnomaly(100, usual)).toBe(true);
    expect(usual && isAnomaly(12, usual)).toBe(false);
  });

  it('keeps its idea of normal when one earlier day was wild', () => {
    const usual = usualRange([40, 42, 38, 41, 600, 39]);
    expect(usual && isAnomaly(200, usual)).toBe(true);
  });

  it('does not judge without enough history', () => {
    expect(usualRange([10, 10, 10, 10])).toBeNull();
  });
});

it('predicts from the line', () => expect(predict({ slope: 2, intercept: 1 }, 3)).toBe(7));
