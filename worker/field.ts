import { DurableObject } from 'cloudflare:workers';
import { DAYS_KEPT, MOST_PEOPLE, MOST_WALKS, addDays, dayOf } from '../src/limits';
import type { Entry, PackedNumbers } from '../src/store/numbers';
import { codeFor } from './visitor';

export const SAVES_PER_VISITOR = 10;
export const SAVES_PER_DAY = 300;
/** Many more than the page shows, so junk that floods in can be deleted again and the real numbers return. */
const PEOPLE_STORED = 20_000;

/** Holds all numbers in one small SQLite database. One instance answers at a time, so counts are exact. */
export class Field extends DurableObject {
  private readonly sql: SqlStorage;
  private packed: PackedNumbers | null = null;

  constructor(state: DurableObjectState, env: object) {
    super(state, env);
    this.sql = state.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS people (id INTEGER PRIMARY KEY, height INTEGER NOT NULL, weight INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS walks (id INTEGER PRIMARY KEY, day TEXT NOT NULL, minutes INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS secrets (day TEXT PRIMARY KEY, secret TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS saves (day TEXT NOT NULL, code TEXT NOT NULL, count INTEGER NOT NULL, PRIMARY KEY (day, code));
    `);
  }

  numbers(): PackedNumbers {
    const today = dayOf(new Date());
    if (this.packed?.today !== today) {
      this.packed = {
        today,
        // Sorted by size, so the order says nothing about who came when.
        people: this.sql
          .exec<{ height: number; weight: number }>(
            'SELECT height, weight FROM (SELECT * FROM people ORDER BY id DESC LIMIT ?) ORDER BY height, weight',
            MOST_PEOPLE,
          )
          .toArray()
          .map(({ height, weight }) => [height, weight]),
        walks: this.sql
          .exec<{ day: string; minutes: number }>(
            'SELECT day, minutes FROM walks WHERE day > ? ORDER BY day, minutes',
            addDays(today, -DAYS_KEPT),
          )
          .toArray()
          .map(({ day, minutes }) => [day, minutes]),
      };
    }
    return this.packed;
  }

  /** Saves one entry, or returns null when the visitor or the whole site has used up the day. */
  async save(entry: Entry, network: string): Promise<PackedNumbers | null> {
    const today = dayOf(new Date());
    this.forget(today);
    const code = await codeFor(network, this.secretFor(today));
    // Nothing waits from here on, so no other request can slip in between counting and saving.
    if (!this.countSave(today, code)) return null;

    if (entry.kind === 'person') {
      this.sql.exec('INSERT INTO people (height, weight) VALUES (?, ?)', entry.person.height, entry.person.weight);
      this.sql.exec('DELETE FROM people WHERE id <= (SELECT MAX(id) FROM people) - ?', PEOPLE_STORED);
    } else {
      this.sql.exec('INSERT INTO walks (day, minutes) VALUES (?, ?)', today, entry.minutes);
      this.sql.exec('DELETE FROM walks WHERE id <= (SELECT MAX(id) FROM walks) - ?', MOST_WALKS);
    }
    this.packed = null;
    await this.wakeAfter(today);
    return this.numbers();
  }

  /** Runs at midnight UTC, until there is nothing left that has to be forgotten. */
  override async alarm(): Promise<void> {
    const today = dayOf(new Date());
    this.forget(today);
    this.packed = null;
    const { left } = this.sql
      .exec<{ left: number }>('SELECT (SELECT COUNT(*) FROM walks) + (SELECT COUNT(*) FROM saves) AS "left"')
      .one();
    if (left > 0) await this.wakeAfter(today);
  }

  private async wakeAfter(day: string): Promise<void> {
    await this.ctx.storage.setAlarm(Date.parse(addDays(day, 1)));
  }

  private forget(today: string): void {
    this.sql.exec('DELETE FROM saves WHERE day < ?', today);
    this.sql.exec('DELETE FROM secrets WHERE day < ?', today);
    this.sql.exec('DELETE FROM walks WHERE day <= ?', addDays(today, -DAYS_KEPT));
  }

  private secretFor(day: string): string {
    this.sql.exec('INSERT OR IGNORE INTO secrets (day, secret) VALUES (?, ?)', day, crypto.randomUUID());
    return this.sql.exec<{ secret: string }>('SELECT secret FROM secrets WHERE day = ?', day).one().secret;
  }

  private countSave(day: string, code: string): boolean {
    const { all, own } = this.sql
      .exec<{ all: number; own: number }>(
        'SELECT COALESCE(SUM(count), 0) AS "all", COALESCE(SUM(CASE WHEN code = ? THEN count END), 0) AS own FROM saves WHERE day = ?',
        code,
        day,
      )
      .one();
    if (all >= SAVES_PER_DAY || own >= SAVES_PER_VISITOR) return false;
    this.sql.exec(
      'INSERT INTO saves (day, code, count) VALUES (?, ?, 1) ON CONFLICT (day, code) DO UPDATE SET count = count + 1',
      day,
      code,
    );
    return true;
  }
}
