import { Model, type Placement } from './model';

type Random = () => number;
type PropBuilder = (random: Random) => Model;

const WOOD = '#7a5230';
const DARK_WOOD = '#4f3421';
const STONE = '#9a968c';
const SNOW = '#f7fbff';
const SAND = '#ecd19c';
const WARM_LIGHT = '#ffd27a';

const TULIPS = ['#c93b66', '#f2b632', '#e8604c', '#f7e3ec', '#8b4fa8'] as const;
const MAPLES = ['#ad4318', '#d9772b', '#e0a32e', '#8f2f1f'] as const;
const GIFTS = ['#b0232c', '#1f5a41', '#e3b04b', '#3f78a8'] as const;

function pick<T>(options: readonly [T, ...T[]], random: Random): T {
  return options[Math.floor(random() * options.length)] ?? options[0];
}

function spread(random: Random, amount: number): number {
  return (random() - 0.5) * 2 * amount;
}

export function tulip(color: string): Model {
  return new Model()
    .tube(0.03, 0.03, 0.42, '#4d7a2f', { at: [0, 0.21, 0] }, 4)
    .tube(0, 0.06, 0.3, '#5f9438', { at: [0.08, 0.16, 0], turn: [0, 0, -0.45] }, 4)
    .tube(0.15, 0.08, 0.22, color, { at: [0, 0.5, 0] }, 6);
}

export function daisy(): Model {
  const model = new Model().tube(0.02, 0.02, 0.24, '#4d7a2f', { at: [0, 0.12, 0] }, 4);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    model.box([0.13, 0.03, 0.09], '#fffdf5', {
      at: [Math.cos(angle) * 0.1, 0.25, Math.sin(angle) * 0.1],
      turn: [0, -angle, 0],
    });
  }
  return model.ball(0.07, '#f2b632', { at: [0, 0.27, 0] }, 0);
}

export function pumpkin(): Model {
  const model = new Model();
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    model.ball(0.2, i % 2 ? '#e07b22' : '#d0661a', {
      at: [Math.cos(angle) * 0.13, 0.19, Math.sin(angle) * 0.13],
      size: [1, 0.95, 1],
    });
  }
  return model.tube(0.03, 0.05, 0.16, '#5b6b2c', { at: [0, 0.42, 0], turn: [0, 0, 0.25] }, 5);
}

function blossomTree(random: Random): Model {
  const model = new Model().tube(0.13, 0.22, 1.5, WOOD, { at: [0, 0.75, 0] });
  for (let i = 0; i < 6; i++) {
    model.ball(0.55 + random() * 0.3, i % 2 ? '#f6b9cd' : '#ee9ab8', {
      at: [spread(random, 0.65), 1.75 + random() * 0.8, spread(random, 0.65)],
    });
  }
  return model;
}

function tulipRow(random: Random): Model {
  const color = pick(TULIPS, random);
  const model = new Model().box([3, 0.12, 1.1], '#7b5636', { at: [0, 0.03, 0] });
  for (let x = -1.3; x <= 1.31; x += 0.37) {
    for (const z of [-0.3, 0.3]) {
      model.include(tulip(color), { at: [x + spread(random, 0.05), 0.05, z + spread(random, 0.05)], size: 0.95 });
    }
  }
  return model;
}

function daisyPatch(random: Random): Model {
  const model = new Model();
  for (let i = 0; i < 8; i++) {
    model.include(daisy(), { at: [spread(random, 0.8), 0, spread(random, 0.8)], size: 0.9 + random() * 0.5 });
  }
  return model;
}

function bush(random: Random): Model {
  const model = new Model();
  for (let i = 0; i < 4; i++) {
    model.ball(0.4 + random() * 0.15, i % 2 ? '#5f9438' : '#4d7a2f', {
      at: [spread(random, 0.4), 0.3, spread(random, 0.4)],
    });
  }
  return model;
}

function gableRoof(model: Model, width: number, depth: number, base: number, color: string): void {
  const slope = width * 0.68;
  for (const side of [-1, 1]) {
    model.box([slope, 0.16, depth], color, {
      at: [side * width * 0.26, base + width * 0.2, 0],
      turn: [0, 0, -side * 0.7],
    });
  }
  model.tube(0, width * 0.5, width * 0.4, '#e9dcc3', { at: [0, base + width * 0.17, 0], size: [1, 1, 0.45], turn: [0, Math.PI / 4, 0] }, 4);
}

function house(walls: string, roof: string, door: string, glow: boolean): Model {
  const model = new Model()
    .box([3, 1.7, 2.5], walls, { at: [0, 0.85, 0] })
    .box([0.6, 1.05, 0.08], door, { at: [0, 0.55, 1.27] })
    .box([0.45, 1.3, 0.45], STONE, { at: [0.9, 2.7, -0.5] });
  for (const x of [-0.95, 0.95]) {
    model.box([0.62, 0.62, 0.06], '#fffaf0', { at: [x, 0.95, 1.26] });
    model.box([0.48, 0.48, 0.06], glow ? WARM_LIGHT : '#9fc6d8', { at: [x, 0.95, 1.29], glow });
  }
  gableRoof(model, 3.6, 3, 1.7, roof);
  return model;
}

function cottage(random: Random): Model {
  const model = house('#f7ead0', '#b5533c', '#4d7a2f', false);
  for (const x of [-1.3, -0.7, 0.7, 1.3]) model.include(tulip(pick(TULIPS, random)), { at: [x, 0, 1.6] });
  return model;
}

function windmill(): Model {
  const model = new Model()
    .tube(0.8, 1.25, 3.2, '#f7ead0', { at: [0, 1.6, 0] }, 8)
    .tube(0, 1.05, 0.95, '#b5533c', { at: [0, 3.65, 0] }, 8)
    .box([0.6, 1, 0.1], WOOD, { at: [0, 0.5, 1.2] })
    .ball(0.18, DARK_WOOD, { at: [0, 3, 1.1] });
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + 0.5;
    const along = (distance: number) =>
      [-Math.sin(angle) * distance, 3 + Math.cos(angle) * distance, 1.15] as const;
    model.box([0.08, 1.9, 0.06], DARK_WOOD, { at: along(0.95), turn: [0, 0, angle] });
    model.box([0.5, 1.4, 0.03], '#fffaf0', { at: along(1.15), turn: [0, 0, angle] });
  }
  return model;
}

export function islet(radius: number): Model {
  return new Model()
    .tube(radius, radius + 0.3, 0.4, SAND, { at: [0, 0.06, 0] }, 14)
    .tube(radius + 0.32, radius + 0.5, 0.12, '#d8efe9', { at: [0, -0.02, 0] }, 14);
}

function palm(random: Random): Model {
  const lean = spread(random, 0.25);
  const model = new Model();
  for (let i = 0; i < 4; i++) {
    model.tube(0.1, 0.14, 0.62, '#9a7148', { at: [lean * i * i * 0.18, 0.3 + i * 0.55, 0], turn: [0, 0, -lean * i * 0.35] }, 6);
  }
  const top = lean * 1.62;
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    model.box([1.15, 0.05, 0.3], i % 2 ? '#3f8f3a' : '#57a544', {
      at: [top + Math.cos(angle) * 0.52, 2.18, Math.sin(angle) * 0.52],
      turn: [0, -angle, -0.38],
    });
  }
  return model.ball(0.12, DARK_WOOD, { at: [top + 0.12, 2.02, 0.1] }, 0).ball(0.12, DARK_WOOD, { at: [top - 0.1, 2, -0.08] }, 0);
}

function palmIsland(random: Random): Model {
  const model = islet(1.5 + random() * 0.4)
    .ball(0.9, '#86b84f', { at: [0, 0.18, 0], size: [1.1, 0.3, 1.1] })
    .include(palm(random), { at: [0.2, 0.25, -0.1] })
    .include(palm(random), { at: [-0.55, 0.22, 0.35], size: 0.75, turn: [0, 2, 0] });
  if (random() > 0.45) {
    model
      .box([0.6, 0.32, 0.4], WOOD, { at: [0.75, 0.42, 0.7], turn: [0, -0.3, 0] })
      .box([0.62, 0.12, 0.42], '#e3b04b', { at: [0.75, 0.63, 0.7], turn: [0, -0.3, 0] });
  }
  return model;
}

function rockStack(random: Random): Model {
  const model = new Model();
  for (let i = 0; i < 4; i++) {
    model.ball(0.3 + random() * 0.35, i % 2 ? '#7d7f80' : '#949389', { at: [spread(random, 0.5), 0.1, spread(random, 0.5)] }, 0);
  }
  return model;
}

function barrel(): Model {
  return new Model()
    .tube(0.26, 0.26, 0.7, WOOD, { at: [0, 0.12, 0], turn: [Math.PI / 2, 0, 0] }, 9)
    .tube(0.28, 0.28, 0.07, '#3d3f42', { at: [0, 0.12, 0.2], turn: [Math.PI / 2, 0, 0] }, 9)
    .tube(0.28, 0.28, 0.07, '#3d3f42', { at: [0, 0.12, -0.2], turn: [Math.PI / 2, 0, 0] }, 9);
}

function lighthouse(random: Random): Model {
  const model = islet(2).include(rockStack(random), { at: [1.2, 0.2, 0.8] });
  for (let i = 0; i < 5; i++) {
    const bottom = 0.85 - i * 0.09;
    model.tube(bottom - 0.09, bottom, 0.75, i % 2 ? '#fffaf0' : '#b2362a', { at: [0, 0.6 + i * 0.75, 0] }, 10);
  }
  return model
    .tube(0.55, 0.55, 0.1, '#35210f', { at: [0, 4.02, 0] }, 10)
    .tube(0.3, 0.3, 0.5, WARM_LIGHT, { at: [0, 4.3, 0], glow: true }, 8)
    .tube(0, 0.5, 0.45, '#b2362a', { at: [0, 4.78, 0] }, 10);
}

function hull(length: number, color: string, trim: string): Model {
  const half = length / 2;
  const width = length * 0.34;
  return new Model()
    .box([width, length * 0.2, length * 0.62], color, { at: [0, length * 0.08, -length * 0.08] })
    .tube(width * 0.5, width * 0.35, length * 0.2, color, { at: [0, length * 0.08, half * 0.46], size: [1, 1, 2] }, 8)
    .box([width * 1.08, length * 0.04, length * 0.64], trim, { at: [0, length * 0.19, -length * 0.08] })
    .box([width, length * 0.14, length * 0.16], color, { at: [0, length * 0.25, -length * 0.31] });
}

function galleon(): Model {
  const model = hull(5, '#5b3a22', '#e3b04b');
  for (const [z, height] of [
    [0.9, 3],
    [-0.6, 3.6],
  ] as const) {
    model
      .tube(0.07, 0.1, height, DARK_WOOD, { at: [0, 0.9 + height / 2, z] }, 6)
      .box([2.1, 1.1, 0.08], '#fbf3df', { at: [0, 1.9, z + 0.14], turn: [-0.12, 0, 0] })
      .box([1.6, 0.85, 0.08], '#fbf3df', { at: [0, 3.05, z + 0.12], turn: [-0.12, 0, 0] });
  }
  return model.box([0.7, 0.42, 0.04], '#1d1a1a', { at: [0.4, 4.75, -0.6] });
}

function mapleTree(random: Random): Model {
  const color = pick(MAPLES, random);
  const model = new Model().tube(0.13, 0.24, 1.4, DARK_WOOD, { at: [0, 0.7, 0] });
  for (let i = 0; i < 5; i++) {
    model.ball(0.55 + random() * 0.3, i % 3 ? color : pick(MAPLES, random), {
      at: [spread(random, 0.6), 1.7 + random() * 0.9, spread(random, 0.6)],
    });
  }
  return model;
}

export function grapes(): Model {
  const model = new Model();
  for (const [x, y, z] of [
    [0, 0, 0],
    [0.1, 0.12, 0.03],
    [-0.1, 0.12, 0],
    [0, 0.13, 0.1],
    [0, 0.14, -0.09],
    [0.05, 0.24, 0],
    [-0.06, 0.24, 0.03],
  ] as const) {
    model.ball(0.09, y > 0.13 ? '#7b3560' : '#6b2140', { at: [x, y, z] });
  }
  return model;
}

function vineRow(random: Random): Model {
  const model = new Model().box([3.6, 0.1, 0.7], '#6d4527', { at: [0, 0.02, 0] });
  for (let x = -1.6; x <= 1.61; x += 0.8) {
    model
      .box([0.08, 1.2, 0.08], DARK_WOOD, { at: [x, 0.6, 0] })
      .ball(0.4, random() > 0.5 ? '#8a8f33' : '#a87a2a', { at: [x, 0.95, 0], size: [1.15, 0.75, 0.65] })
      .include(grapes(), { at: [x + 0.18, 0.45, 0.26] });
  }
  return model.box([3.4, 0.04, 0.04], DARK_WOOD, { at: [0, 1.15, 0] });
}

/** Where the pumpkins of a patch lie. The night gives each of them a face. */
export function pumpkinSpots(random: Random): Placement[] {
  return Array.from({ length: 4 }, (_, i) => {
    const angle = (i / 4) * Math.PI * 2 + random();
    return { at: [Math.cos(angle) * 0.6, 0, Math.sin(angle) * 0.6], size: 0.7 + random() * 0.7 };
  });
}

function pumpkinPatch(random: Random): Model {
  const model = new Model().ball(1, '#6f8a35', { size: [1, 0.06, 1] });
  for (const spot of pumpkinSpots(random)) model.include(pumpkin(), spot);
  return model;
}

function hayBale(): Model {
  return new Model()
    .tube(0.6, 0.6, 1, '#dcb04f', { at: [0, 0.56, 0], turn: [0, 0, Math.PI / 2] }, 12)
    .tube(0.4, 0.4, 1.04, '#c4953a', { at: [0, 0.56, 0], turn: [0, 0, Math.PI / 2] }, 12);
}

function barn(): Model {
  const model = new Model()
    .box([3.2, 2, 3], '#a03a26', { at: [0, 1, 0] })
    .box([1.3, 1.5, 0.08], '#fbf0d9', { at: [0, 0.75, 1.5] })
    .box([1.1, 1.36, 0.1], '#7c2b1c', { at: [0, 0.7, 1.52] });
  for (const turn of [0.66, -0.66]) model.box([0.1, 1.6, 0.06], '#fbf0d9', { at: [0, 0.7, 1.58], turn: [0, 0, turn] });
  gableRoof(model, 3.8, 3.4, 2, '#4a3a33');
  return model;
}

function cart(random: Random): Model {
  const model = new Model()
    .box([1.7, 0.16, 2.7], WOOD, { at: [0, 0.75, 0] })
    .box([0.12, 0.12, 1.5], DARK_WOOD, { at: [0, 0.6, 1.9], turn: [0.28, 0, 0] });
  for (const side of [-1, 1]) {
    model
      .box([0.12, 0.5, 2.7], DARK_WOOD, { at: [side * 0.85, 1.05, 0] })
      .box([1.7, 0.5, 0.12], DARK_WOOD, { at: [0, 1.05, side * 1.3] })
      .ring(0.58, 0.09, DARK_WOOD, { at: [side * 1.02, 0.62, -0.2], turn: [0, Math.PI / 2, 0] })
      .box([0.08, 1.1, 0.09], WOOD, { at: [side * 1.02, 0.62, -0.2] })
      .box([0.08, 0.09, 1.1], WOOD, { at: [side * 1.02, 0.62, -0.2] });
  }
  for (const x of [-0.42, 0.42]) {
    for (const z of [-0.85, 0, 0.85]) {
      model.include(pumpkin(), { at: [x, 0.9 + random() * 0.15, z], size: 1.15 + random() * 0.3 });
    }
  }
  return model;
}

function snowyCone(model: Model, radius: number, height: number, y: number): void {
  model
    .tube(0, radius, height, '#1f5a41', { at: [0, y, 0] }, 8)
    .tube(0, radius * 0.62, height * 0.6, SNOW, { at: [0, y + height * 0.215, 0] }, 8);
}

function snowPine(random: Random): Model {
  const model = new Model().tube(0.12, 0.16, 0.5, DARK_WOOD, { at: [0, 0.25, 0] });
  const height = 1 + random() * 0.3;
  snowyCone(model, 1, 1.1 * height, 0.9);
  snowyCone(model, 0.78, height, 1.6);
  snowyCone(model, 0.52, 0.9 * height, 2.25);
  return model;
}

function grandTree(random: Random): Model {
  const model = new Model().tube(0.25, 0.32, 0.7, DARK_WOOD, { at: [0, 0.35, 0] });
  for (let i = 0; i < 4; i++) {
    const radius = 1.9 - i * 0.42;
    const y = 1.35 + i * 0.95;
    model.tube(0, radius, 1.5, i % 2 ? '#1f5a41' : '#2a6d50', { at: [0, y, 0] }, 10);
    for (let j = 0; j < 9 - i * 2; j++) {
      const angle = (j / (9 - i * 2)) * Math.PI * 2 + i;
      const color = pick(['#ffd27a', '#ff6b5e', '#8fd3ff'], random);
      model.ball(0.12, color, { at: [Math.cos(angle) * radius * 0.86, y - 0.5, Math.sin(angle) * radius * 0.86], glow: true });
    }
  }
  model.ball(0.3, WARM_LIGHT, { at: [0, 5.1, 0], glow: true }, 0);
  for (let i = 0; i < 5; i++) {
    const angle = i * 1.25;
    model.include(gift(random), { at: [Math.cos(angle) * 1.6, 0, Math.sin(angle) * 1.6] });
  }
  return model;
}

function gift(random: Random): Model {
  const size = 0.35 + random() * 0.25;
  return new Model()
    .box([size, size, size], pick(GIFTS, random), { at: [0, size / 2, 0] })
    .box([size * 1.04, size * 1.02, size * 0.2], '#fffaf0', { at: [0, size / 2, 0] })
    .box([size * 0.2, size * 1.02, size * 1.04], '#fffaf0', { at: [0, size / 2, 0] });
}

function giftPile(random: Random): Model {
  const model = new Model();
  for (let i = 0; i < 4; i++) {
    model.include(gift(random), { at: [spread(random, 0.5), 0, spread(random, 0.5)], turn: [0, random() * 3, 0], size: 1.2 });
  }
  return model;
}

function cabin(): Model {
  return house('#8a5a35', SNOW, '#b0232c', true)
    .ring(0.2, 0.07, '#1f5a41', { at: [0, 0.8, 1.36] }, 10)
    .tube(0.3, 0.34, 0.12, SNOW, { at: [0.9, 3.4, -0.5] }, 4);
}

function mountain(random: Random): Model {
  const height = 5 + random() * 2.5;
  return new Model()
    .tube(0, 4, height, '#8fa3b5', { at: [0, height / 2, 0] }, 6)
    .tube(0, 2.45, height * 0.6, SNOW, { at: [0, height * 0.71, 0] }, 6);
}

function snowdrift(random: Random): Model {
  return new Model()
    .ball(0.9, SNOW, { size: [1.2, 0.32 + random() * 0.2, 0.8] })
    .ball(0.6, '#e2edf7', { at: [0.6, 0, 0.25], size: [1, 0.4, 0.9] });
}

function lamp(): Model {
  return new Model()
    .tube(0.05, 0.08, 1.7, '#26303a', { at: [0, 0.85, 0] }, 6)
    .box([0.28, 0.36, 0.28], WARM_LIGHT, { at: [0, 1.85, 0], glow: true })
    .tube(0, 0.28, 0.2, '#26303a', { at: [0, 2.12, 0], turn: [0, Math.PI / 4, 0] }, 4);
}

export function scarecrow(): Model {
  return new Model()
    .box([0.1, 1.5, 0.1], DARK_WOOD, { at: [0, 0.75, 0] })
    .box([1.7, 0.1, 0.1], DARK_WOOD, { at: [0, 1.25, 0] })
    .box([0.62, 0.75, 0.34], '#6b2140', { at: [0, 1.05, 0] })
    .box([1.35, 0.24, 0.26], '#6b2140', { at: [0, 1.28, 0] })
    .ball(0.32, '#ecd19c', { at: [0, 1.78, 0] })
    .box([0.06, 0.08, 0.04], '#2a1a10', { at: [-0.11, 1.84, 0.3] })
    .box([0.06, 0.08, 0.04], '#2a1a10', { at: [0.11, 1.84, 0.3] })
    .box([0.22, 0.04, 0.04], '#2a1a10', { at: [0, 1.68, 0.3] })
    .tube(0.52, 0.52, 0.05, '#c4953a', { at: [0, 2, 0] }, 12)
    .tube(0.16, 0.32, 0.42, '#c4953a', { at: [0, 2.2, 0] }, 9);
}

export const PROPS: Readonly<Record<string, PropBuilder>> = {
  barn,
  barrel,
  blossomTree,
  bush,
  cabin,
  cart,
  cottage,
  daisyPatch,
  galleon,
  giftPile,
  grandTree,
  hayBale,
  lamp,
  lighthouse,
  mapleTree,
  mountain,
  palmIsland,
  pumpkinPatch,
  rockStack,
  snowPine,
  snowdrift,
  tulipRow,
  vineRow,
  windmill,
};
