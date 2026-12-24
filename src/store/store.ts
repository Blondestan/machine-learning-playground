import { type Numbers, type Person, unpack } from './numbers';

export type Known = Numbers & { today: string };
export type Saved = { saved: true; known: Known } | { saved: false; reason: 'limit' | 'unreachable' };

const PATIENCE_MILLISECONDS = 8000;
const TOO_MANY_REQUESTS = 429;

/** The shared numbers of all visitors. Every failure is an ordinary answer, so the page keeps working without it. */
export class Store {
  constructor(private readonly address: string) {}

  get isSetUp(): boolean {
    return this.address !== '';
  }

  async load(): Promise<Known | null> {
    const response = await this.ask({ method: 'GET' });
    return response?.ok ? this.read(response) : null;
  }

  async save(entry: Person | { minutes: number }): Promise<Saved> {
    const response = await this.ask({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    });
    if (response?.status === TOO_MANY_REQUESTS) return { saved: false, reason: 'limit' };
    const known = response?.ok ? await this.read(response) : null;
    return known ? { saved: true, known } : { saved: false, reason: 'unreachable' };
  }

  private async ask(request: RequestInit): Promise<Response | null> {
    if (!this.isSetUp) return null;
    try {
      return await fetch(new URL('/numbers', this.address), {
        ...request,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(PATIENCE_MILLISECONDS),
      });
    } catch {
      return null;
    }
  }

  private async read(response: Response): Promise<Known | null> {
    try {
      return unpack(await response.json());
    } catch {
      return null;
    }
  }
}
