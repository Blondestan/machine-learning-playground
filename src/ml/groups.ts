import { type Point, type Scale, fromScale, mean, scaleOf, toScale } from './statistics';

export interface Round {
  /** The group number of every point, in the same order as the points. */
  members: number[];
  centres: Point[];
  /** How many points changed group in this round. */
  moved: number;
}

export interface Grouping {
  rounds: Round[];
  last: Round;
  nearest(point: Point): number;
}

const MOST_ROUNDS = 25;

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function nearestCentre(point: Point, centres: readonly Point[]): number {
  let best = 0;
  let shortest = Infinity;
  centres.forEach((centre, index) => {
    const length = distance(point, centre);
    if (length < shortest) {
      best = index;
      shortest = length;
    }
  });
  return best;
}

/** Starts from the first point, then keeps adding the point farthest from all chosen ones. */
function firstCentres(points: readonly Point[], count: number): Point[] {
  const centres: Point[] = [];
  let next = points[0];
  while (next && centres.length < count) {
    centres.push(next);
    const gaps = points.map((point) => Math.min(...centres.map((centre) => distance(point, centre))));
    const widest = Math.max(...gaps);
    next = widest > 0 ? points[gaps.indexOf(widest)] : undefined;
  }
  return centres;
}

/** Renumbers the groups from left to right as they end up, so a group keeps its number and colour in every round. */
function numberFromLeft(rounds: readonly Round[]): Round[] {
  const final = rounds.at(-1)?.centres ?? [];
  const order = final.map((_, index) => index).sort((a, b) => (final[a]?.x ?? 0) - (final[b]?.x ?? 0));
  return rounds.map(({ members, centres, moved }) => ({
    members: members.map((group) => order.indexOf(group)),
    centres: order.flatMap((group) => centres[group] ?? []),
    moved,
  }));
}

/** k-means: give every point to its nearest centre, move each centre to the middle of its points, and repeat. */
export function findGroups(points: readonly Point[], count: number): Grouping {
  const across = scaleOf(points.map(({ x }) => x));
  const up = scaleOf(points.map(({ y }) => y));
  // Both measurements get the same say, whatever their units are.
  const shrink = ({ x, y }: Point): Point => ({ x: toScale(x, across), y: toScale(y, up) });
  const scaled = points.map(shrink);

  let centres = firstCentres(scaled, count);
  let members = scaled.map(() => -1);
  const rounds: Round[] = [];
  let moved = 1;
  while (moved > 0 && rounds.length < MOST_ROUNDS) {
    const before = members;
    members = scaled.map((point) => nearestCentre(point, centres));
    moved = members.filter((group, index) => group !== before[index]).length;
    centres = centres.map((centre, group) => {
      const own = scaled.filter((_, index) => members[index] === group);
      return own.length === 0 ? centre : { x: mean(own.map(({ x }) => x)), y: mean(own.map(({ y }) => y)) };
    });
    rounds.push({ members, centres, moved });
  }

  const numbered = numberFromLeft(rounds);
  const last = numbered.at(-1) ?? { members: [], centres: [], moved: 0 };
  return {
    rounds: numbered.map((round) => unshrink(round, across, up)),
    last: unshrink(last, across, up),
    nearest: (point) => nearestCentre(shrink(point), last.centres),
  };
}

function unshrink({ members, centres, moved }: Round, across: Scale, up: Scale): Round {
  return { members, moved, centres: centres.map(({ x, y }) => ({ x: fromScale(x, across), y: fromScale(y, up) })) };
}
