import { describe, expect, it } from 'vitest';
import { addDays, daysBefore } from '../../src/limits';
import { readEntry, unpack } from '../../src/store/numbers';

describe('calendar days', () => {
  it('counts across months and years', () => {
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(daysBefore('2026-12-24', '2027-01-03')).toBe(10);
  });

  it.each(['2026-02-30', '2026-2-3', 'yesterday', '', '2026-12-24T10:00'])('refuses "%s"', (day) => {
    expect(daysBefore(day, '2026-12-24')).toBeNull();
  });
});

describe('entries', () => {
  it('accepts a person and a walk', () => {
    expect(readEntry({ weight: 70, height: 170 })).toEqual({ kind: 'person', person: { height: 170, weight: 70 } });
    expect(readEntry({ minutes: 0 })).toEqual({ kind: 'walk', minutes: 0 });
  });

  it.each([
    null,
    [],
    'text',
    {},
    { height: 170 },
    { height: 170, weight: 70, name: 'Ana' },
    { height: 170, weight: 70, minutes: 5 },
    { height: '170', weight: 70 },
    { height: 170.5, weight: 70 },
    { height: 119, weight: 70 },
    { height: 170, weight: 251 },
    { minutes: -1 },
    { minutes: 601 },
    { minutes: null },
    { minutes: [5] },
  ])('refuses %j', (body) => expect(readEntry(body)).toBeNull());
});

describe('answers from the store', () => {
  it('keeps good numbers and drops everything else', () => {
    const answer = {
      today: '2026-12-24',
      people: [[170, 70], [170, 7000], ['<b>', 70], [170], null],
      walks: [['2026-12-24', 30], ['2026-12-25', 30], ['2026-11-01', 30], ['<b>', 30], ['2026-12-24', NaN]],
    };
    expect(unpack(answer)).toEqual({
      today: '2026-12-24',
      people: [{ height: 170, weight: 70 }],
      walks: [{ day: '2026-12-24', minutes: 30 }],
    });
  });

  it.each([null, [], 'x', {}, { today: 5 }, { today: 'soon', people: [], walks: [] }])('refuses %j', (answer) => {
    expect(unpack(answer)).toBeNull();
  });
});
