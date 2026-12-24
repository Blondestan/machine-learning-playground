export interface Spot {
  x: number;
  z: number;
}

/** The signed angle from one heading to another, always the short way round. */
export function shortestTurn(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}
