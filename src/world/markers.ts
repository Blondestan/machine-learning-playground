import type { Season } from '../season';
import { Model } from './model';

/** One number in the field: a coloured part, which takes the colour of its group, and a fixed part. */
export interface Marker {
  colored: Model;
  fixed: Model;
}

const WHITE = '#ffffff';
const SHADED = '#d8d8d8';

export const MARKERS: Readonly<Record<Season, () => Marker>> = {
  spring: () => {
    const colored = new Model().ball(0.13, WHITE, { at: [0, 0.42, 0], size: [1, 1.05, 1] });
    for (let petal = 0; petal < 3; petal++) {
      const angle = (petal / 3) * Math.PI * 2;
      colored.tube(0, 0.08, 0.17, petal === 0 ? SHADED : WHITE, { at: [Math.sin(angle) * 0.07, 0.54, Math.cos(angle) * 0.07] }, 4);
    }
    const fixed = new Model()
      .tube(0.025, 0.03, 0.36, '#4d7a2f', { at: [0, 0.18, 0] }, 5)
      .ball(0.12, '#5c8f38', { at: [0.09, 0.14, 0], size: [0.35, 1.2, 0.8], turn: [0, 0, -0.4] }, 0);
    return { colored, fixed };
  },
  summer: () => ({
    colored: new Model()
      .tube(0.17, 0.2, 0.18, WHITE, { at: [0, 0.09, 0] }, 9)
      .tube(0.05, 0.15, 0.3, WHITE, { at: [0, 0.37, 0] }, 9),
    fixed: new Model()
      .tube(0.16, 0.175, 0.05, '#fffaf0', { at: [0, 0.2, 0] }, 9)
      .ball(0.05, '#ffe08a', { at: [0, 0.55, 0] }, 0),
  }),
  autumn: () => {
    const colored = new Model();
    for (let rib = 0; rib < 5; rib++) {
      const angle = (rib / 5) * Math.PI * 2;
      colored.ball(0.13, rib % 2 === 0 ? WHITE : SHADED, {
        at: [Math.sin(angle) * 0.08, 0.14, Math.cos(angle) * 0.08],
        size: [0.95, 1.05, 0.95],
      });
    }
    return { colored, fixed: new Model().tube(0.025, 0.04, 0.14, '#5b6b2c', { at: [0.01, 0.33, 0], turn: [0, 0, -0.25] }, 5) };
  },
  winter: () => ({
    colored: new Model().ball(0.18, WHITE, { at: [0, 0.18, 0] }, 2),
    fixed: new Model()
      .tube(0.06, 0.06, 0.07, '#e3b04b', { at: [0, 0.385, 0] }, 7)
      .ring(0.04, 0.012, '#e3b04b', { at: [0, 0.45, 0] }, 8),
  }),
};

/** Marks the visitor's own number. */
export function pennant(color: string, pole: string): Model {
  return new Model()
    .tube(0.03, 0.03, 1.25, pole, { at: [0, 0.62, 0] }, 5)
    .tube(0, 0.17, 0.46, color, { at: [0.24, 1.08, 0], turn: [0, 0, -Math.PI / 2], size: [1, 1, 0.3] }, 4);
}
