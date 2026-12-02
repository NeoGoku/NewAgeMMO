const EUROPE_OVERPASS = 'https://ovp.dresel.systems/api/interpreter';
export const OPEN_OVERPASS = [EUROPE_OVERPASS, 'https://overpass.private.coffee/api/interpreter'] as const;

export class OverpassPool {
  private retryAt = new Map<string, number>();

  constructor(
    private readonly endpoints: readonly string[],
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async query<T>(data: string, timeout: number, read: (response: Response) => Promise<T | undefined>,
    area?: readonly number[]): Promise<T | undefined> {
    for (const endpoint of this.endpoints) {
      // This instance serves a Europe extract. Use it only inside its central coverage.
      if (endpoint === EUROPE_OVERPASS && area &&
          (area[0] < 43 || area[1] < -7 || area[2] > 64 || area[3] > 26)) continue;
      if ((this.retryAt.get(endpoint) ?? 0) > Date.now()) continue;
      let cooldown = 60_000;
      try {
        const body = new URLSearchParams({ data });
        const signal = AbortSignal.timeout(timeout);
        // Keep private/custom endpoints on POST. Public mirrors accept short GET queries.
        const publicQuery = OPEN_OVERPASS.some(url => url === endpoint) && body.toString().length < 1800;
        const headers = publicQuery && typeof window === 'undefined'
          ? { 'user-agent': 'NewAgeMMO (https://neogoku.github.io/NewAgeMMO/)' } : undefined;
        const response = publicQuery
          ? await this.fetcher(endpoint + '?' + body, { signal, headers })
          : await this.fetcher(endpoint, { method: 'POST', body, signal, headers });
        if (response.ok) {
          const result = await read(response);
          if (result !== undefined) return result;
        } else {
          const retryAfter = response.headers.get('retry-after');
          if (retryAfter) {
            const seconds = Number(retryAfter);
            const delay = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(retryAfter) - Date.now();
            if (Number.isFinite(delay)) cooldown = Math.max(cooldown, Math.min(delay, 30 * 60_000));
          }
          await response.body?.cancel();
        }
      } catch { /* Continue with the next provider. */ }
      this.retryAt.set(endpoint, Date.now() + cooldown);
    }
  }
}

export function overpassEndpoints(configured?: string): readonly string[] {
  return configured === undefined ? OPEN_OVERPASS : [...new Set(configured.split(',').map(url => url.trim()).filter(Boolean))];
}

export async function readOverpassJson(response: Response, maxBytes: number): Promise<{ elements?: unknown[]; remark?: unknown } | undefined> {
  const reader = response.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let length = 0;
  let json = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) return JSON.parse(json + decoder.decode());
    length += value.byteLength;
    if (length > maxBytes) { await reader.cancel(); return; }
    json += decoder.decode(value, { stream: true });
  }
}
