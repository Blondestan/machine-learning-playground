import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestHarness, experimental_readRawConfig } from 'wrangler';
import { MOST_PEOPLE, addDays, dayOf } from '../../src/limits';

const ORIGIN = 'https://blondestan.github.io';
const SAVES_PER_VISITOR = 10;
const SAVES_PER_DAY = 300;

const { rawConfig } = experimental_readRawConfig({ config: 'wrangler.jsonc' });
const store = createTestHarness();

/** The published settings, but with other limits per minute. */
function limitedTo(perMinute: number) {
  const ratelimits = rawConfig.ratelimits?.map((limiter) => ({
    ...limiter,
    simple: { ...limiter.simple, limit: perMinute },
  }));
  return { workers: [{ config: { ...rawConfig, ratelimits } }] };
}

interface Options {
  body?: string;
  visitor?: string;
  headers?: Record<string, string>;
  method?: string;
  path?: string;
}

async function ask({ body, visitor = '192.0.2.1', headers = {}, method, path = '/numbers' }: Options = {}) {
  const response = await store.fetch(`https://store.example${path}`, {
    method: method ?? (body === undefined ? 'GET' : 'POST'),
    headers: { Origin: ORIGIN, 'CF-Connecting-IP': visitor, 'Content-Type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body }),
  });
  const text = await response.text();
  return { status: response.status, headers: response.headers, body: text === '' ? null : JSON.parse(text) };
}

const person = (height: number, weight: number): string => JSON.stringify({ height, weight });

beforeAll(async () => {
  await store.update(limitedTo(10_000));
  await store.listen();
});
afterEach(() => store.reset());
afterAll(() => store.close());

describe('saving', () => {
  it('saves numbers and gives them to the next visitor', async () => {
    expect((await ask()).body).toEqual({ today: dayOf(new Date()), people: [], walks: [] });
    expect((await ask({ body: person(180, 80) })).status).toBe(201);
    expect((await ask({ body: person(160, 55) })).status).toBe(201);
    expect((await ask({ body: '{"minutes":45}' })).status).toBe(201);
    const { body, headers } = await ask({ visitor: '198.51.100.7' });
    expect(body.people).toEqual([[160, 55], [180, 80]]);
    expect(body.walks).toEqual([[dayOf(new Date()), 45]]);
    expect(headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    expect(headers.get('X-Content-Type-Options')).toBe('nosniff');
  });

  it('never tells where numbers came from', async () => {
    const { body } = await ask({ body: person(180, 80), visitor: '203.0.113.9' });
    expect(Object.keys(body).sort()).toEqual(['people', 'today', 'walks']);
    expect(JSON.stringify(body)).not.toContain('203.0.113');
  });
});

describe('forgetting', () => {
  it('shows the newest people, drops old days, and clears the codes after the day', async () => {
    await ask();
    const storage = await store.getWorker().getDurableObjectStorage('FIELD', { name: 'field' });
    const exec = storage.exec.bind(storage);
    const today = dayOf(new Date());
    await exec(
      `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${MOST_PEOPLE})
       INSERT INTO people (height, weight) SELECT 130, 40 FROM n`,
    );
    await exec('INSERT INTO people (id, height, weight) VALUES (-20000, 125, 35)');
    await exec('INSERT INTO walks (day, minutes) VALUES (?, 5), (?, 6)', addDays(today, -30), addDays(today, -29));
    await exec("INSERT INTO saves (day, code, count) VALUES (?, 'old', 1)", addDays(today, -1));
    await exec("INSERT INTO secrets (day, secret) VALUES (?, 'old')", addDays(today, -1));
    const { body } = await ask({ body: person(180, 80) });
    expect(body.people).toHaveLength(MOST_PEOPLE);
    expect(body.people.at(-1)).toEqual([180, 80]);
    expect(body.walks).toEqual([[addDays(today, -29), 6]]);
    expect(await exec('SELECT COUNT(*) AS count FROM people')).toEqual([{ count: MOST_PEOPLE + 1 }]);
    expect(await exec('SELECT day, count FROM saves')).toEqual([{ day: today, count: 1 }]);
    expect(await exec('SELECT day FROM secrets')).toEqual([{ day: today }]);
    expect(JSON.stringify(await exec('SELECT * FROM saves'))).not.toContain('192.0.2.1');
  });
});

describe('attacks', () => {
  it.each([
    ['an SQL injection', '{"height":"1); DROP TABLE people;--","weight":70}'],
    ['a script', '{"height":170,"weight":"<script>alert(1)</script>"}'],
    ['an extra field', '{"height":170,"weight":70,"name":"Ana"}'],
    ['a prototype trick', '{"__proto__":{"minutes":5}}'],
    ['a number out of range', '{"minutes":1e308}'],
    ['a fraction', '{"minutes":1.5}'],
    ['broken JSON', '{"minutes":'],
    ['an empty body', ''],
    ['a list', '[{"minutes":5}]'],
    ['a huge body', `{"minutes":5${' '.repeat(200_000)}}`],
  ])('refuses %s', async (_, body) => {
    expect((await ask({ body })).status).toBe(400);
    expect((await ask()).body).toMatchObject({ people: [], walks: [] });
  });

  it.each([{ Origin: 'https://evil.example' }, { Origin: 'null' }, { Origin: `${ORIGIN}.evil.example` }])(
    'refuses other sites: %j',
    async (headers) => {
        for (const options of [{}, { body: person(170, 70) }, { method: 'OPTIONS' }]) {
        const { status, headers: answered } = await ask({ ...options, headers });
        expect(status).toBe(403);
        expect(answered.has('Access-Control-Allow-Origin')).toBe(false);
      }
    },
  );

  it('refuses types that a foreign form could send without asking', async () => {
    expect((await ask({ body: person(170, 70), headers: { 'Content-Type': 'text/plain' } })).status).toBe(415);
  });

  it('has no other pages or methods', async () => {
    expect((await ask({ path: '/' })).status).toBe(404);
    expect((await ask({ path: '/numbers/../secrets' })).status).toBe(404);
    for (const method of ['DELETE', 'PUT', 'PATCH']) expect((await ask({ method })).status).toBe(405);
  });

  it('stops a visitor after a day’s worth, also from other addresses of the same network', async () => {
    const answers = await Promise.all(
      Array.from({ length: SAVES_PER_VISITOR + 5 }, (_, index) =>
        ask({ body: person(170, 70), visitor: `2001:db8:1:2::${index + 1}` }),
      ),
    );
    expect(answers.filter(({ status }) => status === 201)).toHaveLength(SAVES_PER_VISITOR);
    expect((await ask({ body: person(170, 70), visitor: '2001:db8:1:3::1' })).status).toBe(201);
  });

  it('caps the whole site for a day', async () => {
    const attempts = Array.from({ length: SAVES_PER_DAY + 20 }, (_, index) => `198.51.${index >> 8}.${index & 255}`);
    const answers = await Promise.all(attempts.map((visitor) => ask({ body: person(170, 70), visitor })));
    expect(answers.filter(({ status }) => status === 201)).toHaveLength(SAVES_PER_DAY);
    expect(SAVES_PER_DAY).toBeLessThan(MOST_PEOPLE);
  });

  it('slows down fast senders and readers', async () => {
    await store.update(limitedTo(3));
    const saves = [];
    for (let index = 0; index < 5; index++) saves.push((await ask({ body: '{}' })).status);
    expect(saves).toEqual([400, 400, 400, 429, 429]);
    const reads = [];
    for (let index = 0; index < 4; index++) reads.push((await ask()).status);
    expect(reads).toEqual([200, 200, 200, 429]);
  });
});
