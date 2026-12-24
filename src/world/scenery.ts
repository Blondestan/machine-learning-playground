import type { Group } from 'three';
import type { Season } from '../season';
import type { Lamp } from './lamps';
import layouts from './layouts.json';
import { Model } from './model';
import { NIGHT_LIGHTS } from './night';
import { PROPS } from './props';
import { seededRandom } from './random';

export interface Scenery {
  day: Group;
  /** Lights that only show after dark. */
  night: Group;
  /** All lamps, with those that stand together in one group. */
  lamps: Lamp[][];
}

export function layoutCount(season: Season): number {
  return layouts[season].length;
}

/** The landscape around the field. */
export function buildScenery(season: Season, layout: number): Scenery {
  const [day, night] = [new Model(), new Model()];
  const lamps: Lamp[][] = [];
  (layouts[season][layout] ?? []).forEach((item, index) => {
    const [kind, x, z, turn, size] = item as [string, number, number, number, number];
    const placed = [PROPS[kind], NIGHT_LIGHTS[kind]].map((build) => {
      const model = new Model();
      if (build) model.include(build(seededRandom(index + layout * 100)), { at: [x, 0, z], turn: [0, turn, 0], size });
      return model;
    });
    [day, night].forEach((scenery, part) => scenery.include(placed[part] ?? new Model()));
    lamps.push(placed.flatMap((model) => model.lamps));
  });
  return { day: day.build(), night: night.build(), lamps };
}
