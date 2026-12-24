import { describe, expect, it, vi } from 'vitest';
import { atTime, chosenTime, daylightAt, lightName, sunHeight } from '../../src/daylight';
import { SEASONS, seasonOn } from '../../src/season';

const lightOn = (month: number, day: number, time: string): string => {
  const date = atTime(new Date(2026, month - 1, day), time);
  return lightName(daylightAt(date, seasonOn(date, false)));
};

describe('daylight', () => {
  it('is full at noon and gone at midnight, on every day of the year', () => {
    for (let day = 1; day <= 365; day++) {
      const date = new Date(2026, 0, day);
      const season = seasonOn(date, false);
      expect(daylightAt(atTime(date, '12:00'), season)).toEqual({ day: 1, glow: 0, lamps: 0 });
      expect(daylightAt(atTime(date, '00:00'), season)).toEqual({ day: 0, glow: 0, lamps: 1 });
    }
  });

  it.each([
    [12, 24, '17:30', 'night'],
    [12, 24, '16:15', 'twilight'],
    [12, 24, '12:00', 'day'],
    [6, 24, '17:30', 'day'],
    [6, 24, '23:30', 'night'],
  ])('on month %i day %i at %s it is %s', (month, day, time, light) => {
    expect(lightOn(month, day, time)).toBe(light);
  });

  it('changes softly from minute to minute', () => {
    let before = daylightAt(new Date(2026, 11, 24), 'winter');
    for (let minute = 1; minute < 1440; minute++) {
      const now = daylightAt(new Date(2026, 11, 24, 0, minute), 'winter');
      for (const key of ['day', 'glow', 'lamps'] as const) expect(Math.abs(now[key] - before[key])).toBeLessThan(0.05);
      before = now;
    }
  });

  it('uses the length of day of the season on the screen, also in the south', () => {
    const christmas = new Date(2026, 11, 24, 17, 30);
    expect(lightName(daylightAt(christmas, seasonOn(christmas, false)))).toBe('night');
    expect(lightName(daylightAt(christmas, seasonOn(christmas, true)))).toBe('day');
    const noons = SEASONS.map((season) => sunHeight(new Date(2026, 6, 15, 12), season));
    expect(noons.indexOf(Math.max(...noons))).toBe(SEASONS.indexOf('summer'));
    expect(noons.indexOf(Math.min(...noons))).toBe(SEASONS.indexOf('winter'));
  });

  it('takes summer time off the clock', () => {
    const offset = vi.spyOn(Date.prototype, 'getTimezoneOffset').mockImplementation(function (this: Date) {
      return this.getMonth() >= 3 && this.getMonth() <= 9 ? -120 : -60;
    });
    const height = (hour: number): number => sunHeight(new Date(2026, 6, 15, hour), 'summer');
    expect(height(12)).toBeCloseTo(height(14), 5);
    offset.mockRestore();
  });

  it('accepts only a real time from the address', () => {
    expect(chosenTime('?season=winter&time=21:30')).toBe('21:30');
    for (const bad of ['', '?time=', '?time=24:00', '?time=9:00', '?time=12:60', '?time=12:00%20', '?time=night', '?time=<script>', '?time=-1:00']) {
      expect(chosenTime(bad)).toBeNull();
    }
  });
});
