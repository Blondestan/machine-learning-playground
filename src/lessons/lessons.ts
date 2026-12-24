import { DAYS_KEPT, addDays, daysBefore } from '../limits';
import { type Usual, isAnomaly, usualRange } from '../ml/days';
import { type Grouping, type Round, findGroups } from '../ml/groups';
import { oddnessJudge } from '../ml/outliers';
import { type Line, averageMiss, explained, fitLine, predict } from '../ml/regression';
import { type Point, median } from '../ml/statistics';
import type { Numbers, Person } from '../store/numbers';
import { type Axis, type Dot, type Figure, type Look, axisFor, lineAcross } from './figure';

export const LESSONS = ['crowd', 'line', 'odd', 'groups', 'days'] as const;
export type Lesson = (typeof LESSONS)[number];

export const FEWEST_PEOPLE = 8;
export const DAYS_SHOWN = 10;
/** How far back "normal" is learned from. */
const DAYS_LEARNED = 14;

/** Everything that a lesson's picture depends on. */
export interface Study extends Numbers {
  today: string;
  myPerson: Person | null;
  myMinutes: number | null;
  /** True when the visitor's own numbers are already part of the shown ones. */
  isMineIncluded: boolean;
  strictness: number;
  groupCount: number;
  /** A line that is still learning, in place of the finished one. */
  guess: Line | null;
  /** An unfinished round of grouping, in place of the last one. */
  round: Round | null;
}

export interface View {
  figure: Figure;
  /** What the numbers say, in a sentence or two. */
  result: string;
  /** What the lesson says about the spot where the player stands. */
  readout(spot: Point): string;
}

const HEIGHTS = { min: 150, max: 200 };
const WEIGHTS = { min: 40, max: 120 };
const MINUTES = { min: 0, max: 120 };

export function viewOf(lesson: Lesson, study: Study): View {
  return lesson === 'days' ? daysView(study) : peopleView(lesson, study);
}

function toPoint({ height, weight }: Person): Point {
  return { x: height, y: weight };
}

function peopleView(lesson: Exclude<Lesson, 'days'>, study: Study): View {
  const points = study.people.map(toPoint);
  const mine = study.myPerson && toPoint(study.myPerson);
  const shown = mine && !study.isMineIncluded ? [...points, mine] : points;
  const figure: Figure = {
    x: axisFor('Height in cm', shown.map(({ x }) => x), HEIGHTS),
    y: axisFor('Weight in kg', shown.map(({ y }) => y), WEIGHTS),
    dots: [],
    strokes: [],
    bands: [],
    centres: [],
  };
  const paint = (look: (point: Point, index: number) => Look): void => {
    figure.dots = withMine(points, mine, study.isMineIncluded, look);
  };
  paint(() => 'plain');

  if (lesson === 'crowd') return crowdView(figure, points);
  const missing = FEWEST_PEOPLE - points.length;
  const line = fitLine(points);
  if (missing > 0) return waiting(figure, `This lesson needs ${missing} more ${missing === 1 ? 'person' : 'people'}. Add your numbers, or look at the example crowd.`);
  if (!line) return waiting(figure, 'Everybody has the same height so far, so there is nothing to learn from yet.');
  if (lesson === 'line') return lineView(figure, points, mine, study.guess ?? line);
  if (lesson === 'odd') return oddView(figure, points, mine, line, study.strictness, paint);
  return groupsView(figure, mine, findGroups(points, study.groupCount), study.round, paint);
}

/** Dots for all points, plus the visitor's own one. When it is already included, one equal dot is marked instead. */
function withMine(
  points: readonly Point[],
  mine: Point | null,
  isIncluded: boolean,
  look: (point: Point, index: number) => Look,
): Dot[] {
  const own = mine && isIncluded ? points.findIndex(({ x, y }) => x === mine.x && y === mine.y) : -1;
  const dots = points.map((point, index) => ({ ...point, look: look(point, index), isMine: index === own }));
  if (mine && own === -1) dots.push({ ...mine, look: look(mine, -1), isMine: true });
  return dots;
}

function waiting(figure: Figure, result: string): View {
  return { figure, result, readout: (spot) => place(spot) };
}

function crowdView(figure: Figure, points: readonly Point[]): View {
  if (points.length === 0) return waiting(figure, 'Nobody has added numbers yet. Be the first.');
  const middle = { x: median(points.map(({ x }) => x)), y: median(points.map(({ y }) => y)) };
  return {
    figure,
    result: `${people(points.length)} so far. The middle one is ${round(middle.x)} cm tall and weighs ${round(middle.y)} kg.`,
    readout: (spot) => {
      const near = points.filter(({ x, y }) => Math.abs(x - spot.x) <= 5 && Math.abs(y - spot.y) <= 5).length;
      return `${place(spot)}. ${near === 0 ? 'Nobody' : people(near)} within 5 cm and 5 kg.`;
    },
  };
}

function lineView(figure: Figure, points: readonly Point[], mine: Point | null, line: Line): View {
  const across = lineAcross(line, figure.x, figure.y);
  figure.strokes = points.map(({ x, y }) => ({
    from: { x, y },
    to: { x, y: Math.min(figure.y.max, Math.max(figure.y.min, predict(line, x))) },
    kind: 'miss' as const,
  }));
  if (across) figure.strokes.push(across);
  const share = Math.max(0, Math.round(explained(points, line) * 100));
  const own = mine
    ? ` For your ${mine.x} cm it predicts ${round(predict(line, mine.x))} kg, and you entered ${mine.y}.`
    : '';
  return {
    figure,
    result:
      `Each extra centimetre ${line.slope < 0 ? 'takes away' : 'adds'} ${Math.abs(line.slope).toFixed(2)} kg. ` +
      `The line misses by ${averageMiss(points, line).toFixed(1)} kg on average and explains ${share}% of the differences.${own}`,
    readout: ({ x }) => `At ${round(x)} cm the line predicts ${round(predict(line, x))} kg.`,
  };
}

function oddView(
  figure: Figure,
  points: readonly Point[],
  mine: Point | null,
  line: Line,
  strictness: number,
  paint: (look: (point: Point) => Look) => void,
): View {
  const oddness = oddnessJudge(points, line);
  const isOdd = (point: Point): boolean => oddness(point) > strictness;
  paint((point) => (isOdd(point) ? 'odd' : 'quiet'));
  const across = lineAcross(line, figure.x, figure.y);
  if (across) figure.strokes.push(across);
  const count = points.filter(isOdd).length;
  const own = mine
    ? ` Yours is ${isOdd(mine) ? 'one of the odd ones' : 'a usual one'}, at ${oddness(mine).toFixed(1)} usual distances from the line.`
    : '';
  return {
    figure,
    result: `${count} of ${points.length} stand out.${own}`,
    readout: (spot) =>
      `${place(spot)} is ${oddness(spot).toFixed(1)} usual distances from the line: ${isOdd(spot) ? 'an outlier' : 'nothing unusual'}.`,
  };
}

function groupsView(
  figure: Figure,
  mine: Point | null,
  grouping: Grouping,
  unfinished: Round | null,
  paint: (look: (point: Point, index: number) => Look) => void,
): View {
  const { members, centres } = unfinished ?? grouping.last;
  paint((point, index) => members[index] ?? grouping.nearest(point));
  figure.centres = centres;
  const sizes = centres.map((_, group) => members.filter((member) => member === group).length);
  const own = mine && !unfinished ? ` You belong to group ${grouping.nearest(mine) + 1}.` : '';
  return {
    figure,
    result: `The groups hold ${listed(sizes.map(String))} people. It took ${grouping.rounds.length} rounds to settle.${own}`,
    readout: (spot) => `${place(spot)} would join group ${grouping.nearest(spot) + 1}.`,
  };
}

function daysView(study: Study): View {
  const own = study.myMinutes;
  const isExtra = own !== null && !study.isMineIncluded;
  const all = study.walks.flatMap(({ day, minutes }) => {
    const age = daysBefore(day, study.today);
    return age !== null && age >= 0 && age < DAYS_KEPT ? [{ age, minutes }] : [];
  });
  const usual = Array.from({ length: DAYS_SHOWN }, (_, age) =>
    usualRange(all.filter((walk) => walk.age > age && walk.age <= age + DAYS_LEARNED).map(({ minutes }) => minutes)),
  );
  const look = (age: number, minutes: number): Look => {
    const range = usual[age];
    return range && isAnomaly(minutes, range) ? 'odd' : 'quiet';
  };

  const shown = all.filter(({ age }) => age < DAYS_SHOWN);
  const position = (age: number): number => DAYS_SHOWN - 1 - age;
  const points = shown.map(({ age, minutes }) => ({ x: position(age), y: minutes }));
  const mine = own === null ? null : { x: position(0), y: own };
  const y = axisFor('Minutes walked', [...points.map((point) => point.y), ...usual.map((range) => range?.high ?? 0), ...(isExtra ? [own] : [])], MINUTES);
  const figure: Figure = {
    x: dayAxis(study.today),
    y,
    dots: withMine(points, mine, study.isMineIncluded, (point) => look(DAYS_SHOWN - 1 - point.x, point.y)),
    strokes: [],
    bands: usual.flatMap((range, age) =>
      range ? [{ x: position(age), low: range.low, high: range.high }] : [],
    ),
    centres: [],
  };

  const today = usual[0] ?? null;
  const odd = shown.filter(({ age, minutes }) => look(age, minutes) === 'odd').length;
  return {
    figure,
    result: daysResult(today, own, odd),
    readout: (spot) => {
      const age = Math.min(DAYS_SHOWN - 1, Math.max(0, DAYS_SHOWN - 1 - Math.round(spot.x)));
      const range = usual[age];
      const minutes = Math.max(0, Math.round(spot.y));
      if (!range) return `${dayName(age)}: too little history to know what is normal.`;
      return `${dayName(age)}, ${minutes} minutes: ${isAnomaly(minutes, range) ? 'an anomaly' : 'normal'}. Normal was ${rangeText(range)}.`;
    },
  };
}

function daysResult(today: Usual | null, own: number | null, odd: number): string {
  if (!today) return 'There is too little history to know what is normal. Add your minutes, and come back tomorrow.';
  if (own !== null && isAnomaly(own, today)) {
    return `Your ${own} minutes are an anomaly! Going by the days before, ${rangeText(today)} would be normal today.`;
  }
  if (own !== null) return `Your ${own} minutes are normal. Anything in ${rangeText(today)} would be today.`;
  return `Normal for today is ${rangeText(today)}. The last ${DAYS_SHOWN} days hold ${odd} ${odd === 1 ? 'anomaly' : 'anomalies'}.`;
}

function dayAxis(today: string): Axis {
  const ages = [9, 6, 3, 0];
  return {
    title: 'Day',
    // Half a day of room on both sides keeps the first and last day inside the field.
    min: -0.5,
    max: DAYS_SHOWN - 0.5,
    ticks: ages.map((age) => ({ at: DAYS_SHOWN - 1 - age, text: age === 0 ? 'Today' : shortDate(addDays(today, -age)) })),
  };
}

function shortDate(day: string): string {
  return new Date(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

function dayName(age: number): string {
  if (age === 0) return 'Today';
  return age === 1 ? 'Yesterday' : `${age} days ago`;
}

function rangeText({ low, high }: Usual): string {
  return `${round(low)} to ${round(high)} minutes`;
}

function place({ x, y }: Point): string {
  return `${round(x)} cm and ${round(y)} kg`;
}

function people(count: number): string {
  return `${count} ${count === 1 ? 'person' : 'people'}`;
}

function listed(parts: readonly string[]): string {
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

function round(value: number): string {
  return String(Math.round(value) + 0);
}
