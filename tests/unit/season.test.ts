import { describe, expect, it } from 'vitest';
import { SEASONS, chosenSeason, isSouthernZone, pickLayout, seasonOn } from '../../src/season';
import layouts from '../../src/world/layouts.json';
import { PROPS } from '../../src/world/props';

describe('season', () => {
  it.each([
    [2, 28, 'winter', 'summer'],
    [3, 1, 'spring', 'autumn'],
    [5, 31, 'spring', 'autumn'],
    [6, 1, 'summer', 'winter'],
    [8, 31, 'summer', 'winter'],
    [9, 1, 'autumn', 'spring'],
    [11, 30, 'autumn', 'spring'],
    [12, 1, 'winter', 'summer'],
    [1, 1, 'winter', 'summer'],
  ])('on month %i day %i is %s in the north and %s in the south', (month, day, north, south) => {
    const date = new Date(2027, month - 1, day);
    expect(seasonOn(date, false)).toBe(north);
    expect(seasonOn(date, true)).toBe(south);
  });

  it.each(['Australia/Sydney', 'America/Buenos_Aires', 'Africa/Johannesburg', 'Pacific/Auckland'])(
    'knows that %s is in the south',
    (zone) => expect(isSouthernZone(zone)).toBe(true),
  );

  it.each(['Europe/Zagreb', 'America/New_York', 'Asia/Tokyo', 'UTC', ''])('treats "%s" as the north', (zone) =>
    expect(isSouthernZone(zone)).toBe(false),
  );

  it.each(SEASONS)('can be set to %s in the address', (season) => {
    expect(chosenSeason(`?season=${season}`)).toBe(season);
  });

  it.each(['', '?season=', '?season=auto', '?season=SPRING', '?season=__proto__', '?season=<script>', '?season=%E0%A4%A'])(
    'follows the date for the address %s',
    (search) => expect(chosenSeason(search)).toBeNull(),
  );
});

describe('layout', () => {
  it('uses a valid number from the address', () => {
    expect(pickLayout('?layout=2', 3)).toBe(2);
  });

  it.each(['?layout=3', '?layout=-1', '?layout=1e9', '?layout=', '?layout=x', ''])('is random for %s', (search) => {
    expect(pickLayout(search, 3, () => 0.5)).toBe(1);
  });

  it('only names scenery that the page can build', () => {
    const kinds = Object.values(layouts).flat(2).map(([kind]) => String(kind));
    expect(kinds.filter((kind) => !Object.hasOwn(PROPS, kind))).toEqual([]);
  });
});
