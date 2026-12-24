import { DAYS_KEPT, LIMITS, MOST_PEOPLE, MOST_WALKS, daysBefore, isAllowed } from '../limits';

export interface Person {
  height: number;
  weight: number;
}

export interface Walk {
  /** A calendar day in UTC. */
  day: string;
  minutes: number;
}

export interface Numbers {
  people: Person[];
  walks: Walk[];
}

/** The short form that travels over the network. */
export interface PackedNumbers {
  today: string;
  people: [height: number, weight: number][];
  walks: [day: string, minutes: number][];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function pairs(value: unknown, most: number): [unknown, unknown][] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, most).filter((item): item is [unknown, unknown] => Array.isArray(item) && item.length === 2);
}

/** Reads an answer from the store. Anything that is not a believable number is left out. */
export function unpack(answer: unknown): (Numbers & { today: string }) | null {
  if (!isRecord(answer) || typeof answer.today !== 'string') return null;
  const { today } = answer;
  if (daysBefore(today, today) === null) return null;
  return {
    today,
    people: pairs(answer.people, MOST_PEOPLE).flatMap(([height, weight]) =>
      isAllowed(height, LIMITS.height) && isAllowed(weight, LIMITS.weight) ? [{ height, weight }] : [],
    ),
    walks: pairs(answer.walks, MOST_WALKS).flatMap(([day, minutes]) => {
      const age = typeof day === 'string' ? daysBefore(day, today) : null;
      const isRecent = age !== null && age >= 0 && age < DAYS_KEPT;
      return isRecent && isAllowed(minutes, LIMITS.minutes) ? [{ day: String(day), minutes }] : [];
    }),
  };
}

export type Entry = { kind: 'person'; person: Person } | { kind: 'walk'; minutes: number };

/** Accepts exactly one height with one weight, or one number of minutes, and nothing else. */
export function readEntry(body: unknown): Entry | null {
  if (!isRecord(body)) return null;
  const names = Object.keys(body).sort().join();
  const { height, weight, minutes } = body;
  if (names === 'height,weight' && isAllowed(height, LIMITS.height) && isAllowed(weight, LIMITS.weight)) {
    return { kind: 'person', person: { height, weight } };
  }
  if (names === 'minutes' && isAllowed(minutes, LIMITS.minutes)) return { kind: 'walk', minutes };
  return null;
}
