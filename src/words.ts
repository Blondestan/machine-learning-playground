import type { Season } from './season';

export interface Words {
  intro: string;
  begin: string;
  /** What stands in the field for one visitor. */
  dot: string;
  plant: string;
}

export const WORDS: Readonly<Record<Season, Words>> = {
  spring: {
    intro: 'Every tulip in this field is one person’s height and weight. Walk between them and see what a machine can learn.',
    begin: 'Go outside',
    dot: 'tulip',
    plant: 'Plant my tulip',
  },
  summer: {
    intro: 'Every buoy in this lagoon is one person’s height and weight. Sail between them and see what a machine can learn.',
    begin: 'Set sail',
    dot: 'buoy',
    plant: 'Drop my buoy',
  },
  autumn: {
    intro: 'Every pumpkin in this field is one person’s height and weight. Walk between them and see what a machine can learn.',
    begin: 'Go outside',
    dot: 'pumpkin',
    plant: 'Add my pumpkin',
  },
  winter: {
    intro: 'Every bauble in this snow is one person’s height and weight. Ski between them and see what a machine can learn.',
    begin: 'Go outside',
    dot: 'bauble',
    plant: 'Add my bauble',
  },
};
