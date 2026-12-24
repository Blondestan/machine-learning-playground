import crowd from '../data/example.json';
import { addDays } from '../limits';
import type { Numbers } from './numbers';

/** The made-up crowd, with its days counted back from today so it never grows old. */
export function exampleNumbers(today: string): Numbers {
  return {
    people: crowd.people.map(([height = 0, weight = 0]) => ({ height, weight })),
    walks: crowd.walks.map(([age = 0, minutes = 0]) => ({ day: addDays(today, -age), minutes })),
  };
}
