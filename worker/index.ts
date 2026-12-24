import { type Entry, readEntry } from '../src/store/numbers';
import type { Field } from './field';
import { networkOf } from './visitor';

export { Field } from './field';

interface Env {
  FIELD: DurableObjectNamespace<Field>;
  READS: RateLimit;
  SAVES: RateLimit;
  ALLOWED_ORIGIN: string;
}

/** The longest valid entry is about 30 characters. */
const LARGEST_BODY = 100;

export default {
  async fetch(request, env): Promise<Response> {
    // Only browsers respect this, so the limits below protect the store from everything else.
    if (request.headers.get('Origin') !== env.ALLOWED_ORIGIN) return answer(403, 'Not allowed from here.');
    const response = await respond(request, env);
    response.headers.set('Access-Control-Allow-Origin', env.ALLOWED_ORIGIN);
    return response;
  },
} satisfies ExportedHandler<Env>;

async function respond(request: Request, env: Env): Promise<Response> {
  if (new URL(request.url).pathname !== '/numbers') return answer(404, 'Not found.');
  const network = networkOf(request.headers.get('CF-Connecting-IP') ?? '');
  const field = env.FIELD.get(env.FIELD.idFromName('field'));

  if (request.method === 'OPTIONS') return allowJson();
  if (request.method === 'GET') {
    if (!(await env.READS.limit({ key: network })).success) return answer(429, 'Too many requests.');
    return json(200, await field.numbers());
  }
  if (request.method !== 'POST') return answer(405, 'Not supported.');

  if (!(await env.SAVES.limit({ key: network })).success) return answer(429, 'Too many requests.');
  // This type makes browsers ask for permission first, which other sites do not get.
  if (request.headers.get('Content-Type') !== 'application/json') return answer(415, 'Send JSON.');
  const entry = await readBody(request);
  if (!entry) return answer(400, 'Not a valid entry.');
  const numbers = await field.save(entry, network);
  return numbers ? json(201, numbers) : answer(429, 'Enough for today.');
}

async function readBody(request: Request): Promise<Entry | null> {
  if (!request.body) return null;
  const decoder = new TextDecoder();
  let text = '';
  // Reading stops at the limit, because the announced length can be missing or wrong.
  for await (const chunk of request.body as ReadableStream<Uint8Array>) {
    if (text.length + chunk.byteLength > LARGEST_BODY) return null;
    text += decoder.decode(chunk, { stream: true });
  }
  try {
    return readEntry(JSON.parse(text));
  } catch {
    return null;
  }
}

function allowJson(): Response {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Methods': 'GET, POST',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    },
  });
}

function json(status: number, content: object): Response {
  return Response.json(content, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin' },
  });
}

function answer(status: number, message: string): Response {
  return json(status, { message });
}
