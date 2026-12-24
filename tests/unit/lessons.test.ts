import { describe, expect, it } from 'vitest';
import { axisFor, lineAcross } from '../../src/lessons/figure';
import { LESSONS, type Study, viewOf } from '../../src/lessons/lessons';
import { addDays } from '../../src/limits';
import { exampleNumbers } from '../../src/store/example';

const today = '2026-03-02';
const study: Study = {
  ...exampleNumbers(today),
  today,
  myPerson: null,
  myMinutes: null,
  isMineIncluded: false,
  strictness: 3.5,
  groupCount: 3,
  guess: null,
  round: null,
};
const empty: Study = { ...study, people: [], walks: [] };

describe('figure', () => {
  it('gives an axis round ends that cover every value', () => {
    const axis = axisFor('Weight', [38, 131], { min: 40, max: 120 });
    expect([axis.min, axis.max]).toEqual([20, 140]);
    expect(axis.ticks.map(({ at }) => at)).toEqual([20, 40, 60, 80, 100, 120, 140]);
  });

  it('cuts a steep line off at the edges of the field', () => {
    const x = axisFor('', [], { min: 0, max: 10 });
    const y = axisFor('', [], { min: 0, max: 10 });
    expect(lineAcross({ slope: 10, intercept: -20 }, x, y)).toMatchObject({ from: { x: 2, y: 0 }, to: { x: 3, y: 10 } });
    expect(lineAcross({ slope: 0, intercept: 50 }, x, y)).toBeNull();
    expect(lineAcross({ slope: 1, intercept: 50 }, x, y)).toBeNull();
  });
});

describe('lessons', () => {
  it.each(LESSONS)('%s has something to say with no numbers at all', (lesson) => {
    const view = viewOf(lesson, empty);
    expect(view.figure.dots).toEqual([]);
    expect(view.result + view.readout({ x: 5, y: 50 })).not.toMatch(/NaN|undefined|Infinity/);
  });

  it.each(LESSONS)('%s copes with a crowd of equal people and days', (lesson) => {
    const same = { ...study, people: Array(9).fill({ height: 170, weight: 70 }), walks: Array(9).fill({ day: today, minutes: 0 }) };
    const view = viewOf(lesson, same);
    expect(view.result + view.readout({ x: 170, y: 70 })).not.toMatch(/NaN|undefined|Infinity/);
  });

  it('finds the odd people in the example crowd', () => {
    const odd = viewOf('odd', study).figure.dots.filter(({ look }) => look === 'odd');
    expect(odd.map(({ x, y }) => [x, y])).toEqual([[158, 118], [171, 131], [194, 58]]);
  });

  it('adds the own number without teaching the machine with it', () => {
    const mine = { ...study, myPerson: { height: 160, weight: 200 } };
    const before = viewOf('line', study).readout({ x: 180, y: 0 });
    const view = viewOf('line', mine);
    expect(view.readout({ x: 180, y: 0 })).toBe(before);
    expect(view.figure.dots.filter(({ isMine }) => isMine)).toMatchObject([{ x: 160, y: 200 }]);
    expect(view.figure.dots).toHaveLength(study.people.length + 1);
  });

  it('marks a saved own number instead of drawing it twice', () => {
    const [height, weight] = [170, 70];
    const saved = { ...study, people: [...study.people, { height, weight }], myPerson: { height, weight }, isMineIncluded: true };
    const { dots } = viewOf('groups', saved).figure;
    expect(dots).toHaveLength(saved.people.length);
    expect(dots.filter(({ isMine }) => isMine)).toHaveLength(1);
  });

  it('spots the anomalies in the example days, and the own one today', () => {
    const view = viewOf('days', { ...study, myMinutes: 300 });
    const odd = view.figure.dots.filter(({ look }) => look === 'odd').map(({ y }) => y);
    expect(odd.sort((a, b) => a - b)).toEqual([168, 205, 300]);
    expect(view.result).toContain('Your 300 minutes are an anomaly');
  });

  it('keeps the normal range inside the field after a wilder past', () => {
    const past = Array.from({ length: 10 }, (_, index) => ({ day: addDays(today, -10 - index), minutes: 600 }));
    const { bands, y } = viewOf('days', { ...study, walks: [...past, { day: today, minutes: 5 }] }).figure;
    expect(bands.length).toBeGreaterThan(0);
    for (const { low, high } of bands) expect(low < high && high <= y.max).toBe(true);
  });

  it('judges a day by earlier days only', () => {
    const walks = [1, 2, 3, 4, 5].map((age) => ({ day: addDays(today, -age), minutes: 10 }));
    const alone = viewOf('days', { ...study, walks });
    const crowded = viewOf('days', { ...study, walks: [...walks, ...Array(50).fill({ day: today, minutes: 500 })] });
    expect(crowded.figure.dots.filter(({ look }) => look === 'odd')).toHaveLength(50);
    expect(crowded.readout({ x: 9, y: 10 })).toBe(alone.readout({ x: 9, y: 10 }));
  });
});
