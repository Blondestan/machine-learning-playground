import type { Daylight } from '../daylight';
import type { Figure } from '../lessons/figure';

/** A spot in the field: `x` from left to right and `y` from bottom to top, both from 0 to 1. */
export interface Share {
  x: number;
  y: number;
}

/** Something that can show a figure: the 3D landscape, or a plain chart where 3D is unavailable. */
export interface Field {
  show(figure: Figure): void;
  /** Where a spot appears, in pixels from the top left corner of the stage. */
  toScreen(share: Share): { left: number; top: number };
  /** The spot in the field under a point of the window. */
  fromScreen(clientX: number, clientY: number): Share;
  moveTo(share: Share): void;
  resize(): void;
  /** Follows the time of day. A plain chart always looks the same. */
  light?(light: Daylight): void;
}
