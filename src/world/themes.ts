import type { Look } from '../lessons/figure';
import type { Season } from '../season';

export interface Theme {
  sky: string;
  ground: readonly [string, string];
  /** The field that the numbers stand on, with its edge, its grid lines and the strip for normal days. */
  field: { rim: string; top: string; grid: string; band: string };
  /** The colour of a number that belongs to no group. */
  dot: string;
  sun: { color: string; strength: number; from: readonly [number, number, number] };
  ambient: { above: string; below: string; strength: number };
  drift: { color: string; count: number; size: number; fall: number; sway: number };
}

export const THEMES: Readonly<Record<Season, Theme>> = {
  spring: {
    sky: '#cfe8ee',
    ground: ['#86b84f', '#98c65f'],
    field: { rim: '#8a6240', top: '#dcebb8', grid: '#c2d694', band: '#f7e3b0' },
    dot: '#c93b66',
    sun: { color: '#fff1d0', strength: 2.7, from: [-9, 17, 9] },
    ambient: { above: '#e4f3ff', below: '#8fae5a', strength: 1.5 },
    drift: { color: '#f8c4d6', count: 90, size: 0.2, fall: 0.5, sway: 0.9 },
  },
  summer: {
    sky: '#8fdbe4',
    ground: ['#1b9db4', '#27b0c2'],
    field: { rim: '#ecd19c', top: '#c3ece8', grid: '#9fd8d6', band: '#f6e7b8' },
    dot: '#b2362a',
    sun: { color: '#fff4d6', strength: 3, from: [7, 19, 7] },
    ambient: { above: '#d9f6ff', below: '#4fb5bd', strength: 1.5 },
    drift: { color: '#ffffff', count: 26, size: 0.14, fall: 0.12, sway: 1.5 },
  },
  autumn: {
    sky: '#ecc48f',
    ground: ['#c2a05a', '#cfae68'],
    field: { rim: '#5b3a24', top: '#f0dcae', grid: '#dcc28a', band: '#fbf0d2' },
    dot: '#c2500f',
    sun: { color: '#ffd59a', strength: 2.9, from: [-13, 12, 7] },
    ambient: { above: '#ffe6c2', below: '#8a6a3a', strength: 1.4 },
    drift: { color: '#d9632a', count: 80, size: 0.24, fall: 0.8, sway: 1.2 },
  },
  winter: {
    sky: '#93abc9',
    ground: ['#eef5fc', '#ffffff'],
    field: { rim: '#a9c3dc', top: '#f4f8fc', grid: '#cfdfee', band: '#d5e8dc' },
    dot: '#b0232c',
    sun: { color: '#ffe3c4', strength: 2.1, from: [-10, 14, 8] },
    ambient: { above: '#c3d6f0', below: '#b7c8e2', strength: 2.1 },
    drift: { color: '#ffffff', count: 260, size: 0.15, fall: 1.3, sway: 0.5 },
  },
};

/** Told apart by colour-blind eyes too, and every group also carries its number. */
export const GROUP_COLORS = ['#1f49b8', '#d1590f', '#d0428f', '#0a7d5c'] as const;
export const INKS = { odd: '#c8102e', quiet: '#7d8783', line: '#3a2a1c', miss: '#a08c74', mine: '#f2b632' } as const;

export function colorOf(look: Look, { dot }: Theme): string {
  if (typeof look === 'number') return GROUP_COLORS[look] ?? dot;
  return look === 'plain' ? dot : INKS[look];
}
