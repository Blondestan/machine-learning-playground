import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { SEASONS } from '../../src/season';
import { type Lamp, bakeLamps, swarm } from '../../src/world/lamps';
import layouts from '../../src/world/layouts.json';
import { moodFor } from '../../src/world/lighting';
import { NIGHT_LIGHTS, NIGHTS } from '../../src/world/night';
import { PROPS } from '../../src/world/props';
import { seededRandom } from '../../src/world/random';
import { buildScenery } from '../../src/world/scenery';
import { THEMES } from '../../src/world/themes';

describe('lighting', () => {
  it.each(SEASONS)('leaves full daylight in %s exactly as the season paints it', (season) => {
    const theme = THEMES[season];
    const mood = moodFor(theme, { day: 1, glow: 0, lamps: 0 });
    for (const [mixed, painted] of [
      [mood.sky, theme.sky],
      [mood.sun, theme.sun.color],
      [mood.above, theme.ambient.above],
      [mood.below, theme.ambient.below],
      [mood.shade, '#ffffff'],
    ] as const) {
      expect(mixed.getHex()).toBe(new Color(painted).getHex());
    }
    expect([mood.sunPower, mood.ambient]).toEqual([theme.sun.strength, theme.ambient.strength]);
  });

  it.each(SEASONS)('is darker at night in %s', (season) => {
    const bright = ({ r, g, b }: Color): number => r + g + b;
    const day = moodFor(THEMES[season], { day: 1, glow: 0, lamps: 0 });
    const night = moodFor(THEMES[season], { day: 0, glow: 0, lamps: 1 });
    expect(bright(night.sky)).toBeLessThan(bright(day.sky) / 4);
    expect(night.sunPower).toBeLessThan(day.sunPower / 2);
  });

  it('lights corners near a lamp, less with distance, and never too much', () => {
    const shape = new BufferGeometry();
    shape.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 2, 0, 0, 50, 0, 0]), 3));
    shape.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
    const lamp: Lamp = { at: new Vector3(0, 1, 0), color: new Color(1, 1, 1), reach: 5 };
    const lightAt = (corner: number): number => shape.getAttribute('lamp').getX(corner);
    bakeLamps(shape, [[lamp], []]);
    expect(lightAt(0)).toBeGreaterThan(lightAt(1));
    expect(lightAt(1)).toBeGreaterThan(0);
    expect(lightAt(2)).toBe(0);
    bakeLamps(shape, [Array.from({ length: 50 }, () => lamp)]);
    expect(lightAt(0)).toBeLessThan(1.2);
  });
});

describe('night', () => {
  it('only lights scenery that exists', () => {
    expect(Object.keys(NIGHT_LIGHTS).filter((kind) => !Object.hasOwn(PROPS, kind))).toEqual([]);
  });

  it.each(SEASONS)('puts lamps in every layout of %s, next to the scenery they belong to', (season) => {
    layouts[season].forEach((items, layout) => {
      const { lamps } = buildScenery(season, layout);
      expect(lamps.flat().length).toBeGreaterThan(0);
      lamps.forEach((group, index) => {
        const [, x, z] = items[index] as [string, number, number];
        for (const { at } of group) expect(Math.hypot(at.x - x, at.z - z)).toBeLessThan(5);
      });
    });
  });

  it('keeps fireflies out of the field, where they would look like numbers', () => {
    const field = { x: 5, z: 4 };
    for (const { flies } of Object.values(NIGHTS)) {
      if (!flies) continue;
      const { points, animate } = swarm(flies, field, seededRandom(5));
      const position = points.geometry.getAttribute('position');
      for (let time = 0; time < 60; time += 0.5) {
        animate(time);
        for (let i = 0; i < position.count; i++) {
          const isInside = Math.abs(position.getX(i)) < field.x && Math.abs(position.getZ(i)) < field.z;
          expect(isInside).toBe(false);
        }
      }
    }
  });
});
