import { SEASONS, type Season, seasonOn } from './season';

/** The same rules as on the personal page, so that all pages agree. */
export interface Daylight {
  /** 0 in the night, 1 in full daylight. */
  day: number;
  /** Warm light around sunrise and sunset, from 0 to 1. */
  glow: number;
  /** How far the lamps are turned up, from 0 to 1. */
  lamps: number;
}

export type LightName = 'day' | 'twilight' | 'night';

/** Halfway between the equator and the pole, close to Zagreb. Nobody is asked for a location. */
const LATITUDE = radians(45);
const TILT = radians(23.44);
const DAY = 86_400_000;

function radians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Goes from 0 at `from` to 1 at `to`, with soft ends. Also works downwards. */
function ramp(value: number, from: number, to: number): number {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** Hours on the clock without summer time, so the sun is highest around 12. */
function solarHours(date: Date): number {
  const offsets = [0, 6].map((month) => new Date(date.getFullYear(), month, 1).getTimezoneOffset());
  const summerTime = (Math.max(...offsets) - date.getTimezoneOffset()) / 60;
  return date.getHours() + date.getMinutes() / 60 - summerTime;
}

/**
 * Height of the sun in degrees. The length of the day belongs to the season on the screen. When that
 * is not the season of the date, the date moves by whole seasons, for a preview or the other hemisphere.
 */
export function sunHeight(date: Date, shown: Season): number {
  const seasonsApart = SEASONS.indexOf(shown) - SEASONS.indexOf(seasonOn(date, false));
  const dayOfYear = (Date.UTC(2001, date.getMonth() + seasonsApart * 3, date.getDate()) - Date.UTC(2001, 0, 0)) / DAY;
  const declination = -TILT * Math.cos((2 * Math.PI * (dayOfYear + 10)) / 365);
  const turn = radians((solarHours(date) - 12) * 15);
  const height = Math.sin(LATITUDE) * Math.sin(declination) + Math.cos(LATITUDE) * Math.cos(declination) * Math.cos(turn);
  return (Math.asin(height) * 180) / Math.PI;
}

export function daylightAt(date: Date, shown: Season): Daylight {
  const height = sunHeight(date, shown);
  return {
    day: ramp(height, -8, 7),
    glow: ramp(height, -9, -1) * ramp(height, 9, 1),
    lamps: ramp(height, 4, -4),
  };
}

export function lightName({ day }: Daylight): LightName {
  if (day > 0.9) return 'day';
  return day < 0.15 ? 'night' : 'twilight';
}

/** Reads a time such as `?time=21:30`. Anything else is null, and the page follows the clock. */
export function chosenTime(search: string): string | null {
  const requested = new URLSearchParams(search).get('time');
  return requested && /^([01]\d|2[0-3]):[0-5]\d$/.test(requested) ? requested : null;
}

/** The same day at a chosen time. */
export function atTime(date: Date, time: string): Date {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hours, minutes);
}
