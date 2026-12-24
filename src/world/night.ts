import type { Season } from '../season';
import type { Flies } from './lamps';
import { Model } from './model';
import { pumpkin, pumpkinSpots } from './props';

type LightBuilder = (random: () => number) => Model;

const IRON = '#3a3036';
const POST = '#7a5230';
const FACE = '#ffb62e';
const FAIRY = ['#ffd45e', '#ff5a4d', '#7fd0ff', '#7ee08a'] as const;

/** The carved face of a pumpkin, lit from inside. */
export function carvedFace(): Model {
  const model = new Model().box([0.24, 0.05, 0.04], FACE, { at: [0, 0.13, 0.31], glow: true });
  for (const side of [-1, 1]) {
    model.box([0.08, 0.08, 0.04], FACE, { at: [side * 0.1, 0.26, 0.31], turn: [0, 0, Math.PI / 4], glow: true });
  }
  return model;
}

/** Christmas lights that wind down around a pine. */
function fairyLights(): Model {
  const model = new Model();
  for (let i = 0; i < 12; i++) {
    const down = i / 11;
    const angle = i * 1.9;
    const radius = 0.22 + down * 0.78;
    model.ball(0.085, FAIRY[i % FAIRY.length] ?? FAIRY[0], {
      at: [Math.cos(angle) * radius, 2.5 - down * 2, Math.sin(angle) * radius],
      glow: true,
    }, 0);
  }
  return model;
}

function litWindows(): Model {
  const model = new Model();
  for (const x of [-0.95, 0.95]) model.box([0.48, 0.48, 0.04], '#ffd27a', { at: [x, 0.95, 1.32], glow: true });
  return model;
}

function bulbs(radius: number, spots: readonly (readonly [color: string, x: number, y: number, z: number])[]): Model {
  const model = new Model();
  for (const [color, x, y, z] of spots) model.ball(radius, color, { at: [x, y, z], glow: true }, 0);
  return model;
}

function torch(): Model {
  return new Model()
    .tube(0.05, 0.04, 0.9, POST, { at: [0, 0.45, 0] }, 6)
    .tube(0.13, 0.08, 0.2, IRON, { at: [0, 0.92, 0] }, 7)
    .ball(0.18, '#ffa648', { at: [0, 1.12, 0], size: [1, 1.5, 1], glow: true }, 0);
}

/** What lights up on a piece of scenery after dark. It gets the same random numbers as the scenery itself. */
export const NIGHT_LIGHTS: Readonly<Record<string, LightBuilder>> = {
  blossomTree: () => bulbs(0.13, [['#ffdc8c', 0.75, 1.35, 0.7], ['#ffb0c8', -0.75, 1.45, 0.65], ['#ffe9b8', 0.05, 1.25, 1.1]]),
  cottage: litWindows,
  windmill: () => new Model().box([0.3, 0.4, 0.06], '#ffd27a', { at: [0, 1.7, 1.06], turn: [-0.14, 0, 0], glow: true }),
  palmIsland: () => new Model().include(torch(), { at: [0.05, 0.25, 1.05] }),
  galleon: () => bulbs(0.17, [['#ffcf73', 0, 1.95, -1.9], ['#ffcf73', 0, 1.5, 1.9], ['#ffcf73', 0, 4.2, 0.9]]),
  barn: () => bulbs(0.17, [['#ffcf73', 0, 1.75, 1.72]]),
  pumpkinPatch: (random) => {
    const model = new Model();
    for (const spot of pumpkinSpots(random)) model.include(carvedFace(), spot);
    return model;
  },
  snowPine: fairyLights,
};

/** Christmas lights along the edge of the field, outside the numbers. */
export function lightChain(half: { x: number; z: number }): Model {
  const model = new Model();
  const gap = 0.85;
  let color = 0;
  const hang = (x: number, z: number): void => {
    model.ball(0.075, FAIRY[color++ % FAIRY.length] ?? FAIRY[0], { at: [x, 0.12, z], glow: true, reach: 1.3 }, 0);
  };
  const [across, along] = [Math.round((half.x * 2) / gap), Math.round((half.z * 2) / gap)];
  for (let i = 0; i <= across; i++) for (const side of [-1, 1]) hang(((i / across) * 2 - 1) * half.x, side * half.z);
  for (let i = 1; i < along; i++) for (const side of [-1, 1]) hang(side * half.x, ((i / along) * 2 - 1) * half.z);
  return model;
}

export interface Night {
  /** Stands at each corner of the field in the dark. */
  lantern(): Model;
  /** A light on the player, for the dark. */
  carried?(): Model;
  flies?: Flies;
  hasLightChain?: boolean;
  /** Keeps petals or snow in the air at night. Elsewhere the fireflies take over. */
  hasDrift?: boolean;
  /** Takes the glare off bright ground. */
  groundTint?: string;
}

export const NIGHTS: Readonly<Record<Season, Night>> = {
  spring: {
    lantern: () =>
      new Model()
        .box([0.08, 1.4, 0.08], POST, { at: [0, 0.7, 0] })
        .box([0.42, 0.06, 0.06], POST, { at: [0.16, 1.37, 0] })
        .ball(0.21, '#ffdc8c', { at: [0.3, 1.1, 0], glow: true }),
    flies: { color: '#dcff7a', count: 60, between: [0.5, 2.2] },
  },
  summer: {
    lantern: torch,
    carried: () =>
      new Model().tube(0.03, 0.03, 0.5, IRON, { at: [0, 0.5, 0.8] }, 5).ball(0.11, '#ffcf73', { at: [0, 0.8, 0.8], glow: true }, 0),
    // Plankton that shines in the waves.
    flies: { color: '#6ff0ff', count: 90, between: [0.12, 0.3] },
  },
  autumn: {
    lantern: () => new Model().tube(0.42, 0.46, 0.3, POST, { at: [0, 0.15, 0] }, 8).include(pumpkin().include(carvedFace()), { at: [0, 0.3, 0], size: 1.5 }),
    flies: { color: '#ffc05a', count: 40, between: [0.5, 2.4] },
  },
  winter: {
    hasLightChain: true,
    hasDrift: true,
    groundTint: '#8f9ccb',
    lantern: () =>
      new Model()
        .box([0.46, 0.12, 0.46], IRON, { at: [0, 0.06, 0] })
        .box([0.3, 0.4, 0.3], '#ffc866', { at: [0, 0.32, 0], glow: true })
        .box([0.46, 0.06, 0.46], IRON, { at: [0, 0.55, 0] })
        .tube(0, 0.34, 0.24, '#f7fbff', { at: [0, 0.7, 0], turn: [0, Math.PI / 4, 0] }, 4),
  },
};
