import { APIConnectionError, APIError } from './errors.js';
import { Page } from './page.js';
import { VERSION } from './version.js';

export type Query = Record<string, string | number | undefined>;

export interface APIClientOptions {
  apiKey: string;
  baseUrl: string;
  locale?: 'en' | 'fr';
  maxRetries: number;
  timeout: number;
  fetch: typeof fetch;
}

/** A page cannot wait longer than this for the API, in seconds. */
const MAX_DELAY = 10;

/**
 * Sends the calls, and tries again when a second call is safe.
 *
 * @internal
 */
export class APIClient {
  constructor(private readonly options: APIClientOptions) {}

  async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const { apiKey, baseUrl, locale, maxRetries, timeout } = this.options;
    const url = baseUrl.replace(/\/+$/, '') + path;
    const headers: Record<string, string> = {
      Accept: 'application/ld+json',
      Authorization: `Bearer ${apiKey}`,
      'User-Agent': `shiplico-sdk-typescript/${VERSION}`,
      ...(locale && { 'Accept-Language': locale }),
      ...(body !== undefined && { 'Content-Type': 'application/ld+json' }),
    };

    for (let attempt = 0; ; attempt++) {
      let status: number | undefined;
      let error: APIError | APIConnectionError;
      try {
        const response = await this.options.fetch(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: AbortSignal.timeout(timeout),
        });
        const content = await response.text();
        if (response.ok) {
          return (content ? JSON.parse(content) : undefined) as T;
        }
        status = response.status;
        error = APIError.from(status, content, seconds(response.headers.get('Retry-After')));
      } catch (cause) {
        // An answer that is not JSON is a wrong address, and another attempt gives the same one.
        if (cause instanceof SyntaxError) {
          throw new APIConnectionError(`The answer of ${url} is not readable.`, { cause });
        }
        error = new APIConnectionError(`The API cannot be reached: ${reason(cause)}`, { cause });
      }

      const delay = attempt < maxRetries ? retryDelay(method, status, error, attempt) : undefined;
      if (delay === undefined) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, delay * 1000));
    }
  }

  async page<Raw, T>(path: string, query: Query, map: (raw: Raw) => T): Promise<Page<T>> {
    const search = new URLSearchParams();
    for (const [name, value] of Object.entries(query)) {
      if (value !== undefined) {
        search.append(name, String(value));
      }
    }
    const answer = await this.request<{ member: Raw[]; totalItems: number; view?: { next?: string } }>(
      'GET',
      search.size ? `${path}?${search}` : path,
    );
    const next = answer.view?.next;

    return new Page(
      answer.member.map(map),
      answer.totalItems,
      next ? () => this.page(next, {}, map) : undefined,
    );
  }
}

/** The API links its resources by their address, such as "/orders/1001". */
export function identifier(path: string): string {
  return decodeURIComponent(path.slice(path.lastIndexOf('/') + 1));
}

/** The seconds to wait before another attempt, or nothing when it is useless or not safe. */
function retryDelay(
  method: string,
  status: number | undefined,
  error: Error,
  attempt: number,
): number | undefined {
  if (status === 429) {
    const delay = (error as APIError).retryAfter ?? 1;

    return delay <= MAX_DELAY ? delay : undefined;
  }

  // A creation can succeed without an answer, so a second one would make a duplicate.
  const isSafe = method !== 'POST' && (status === undefined || status >= 500);

  return isSafe ? 0.5 * 2 ** attempt : undefined;
}

function seconds(value: string | null): number | undefined {
  return value && /^\d+$/.test(value) ? Number(value) : undefined;
}

/** The message of `fetch` is always "fetch failed": its cause has the reason. */
function reason(error: unknown): string {
  const { cause, message } = error as Error;

  return cause instanceof Error && cause.message ? cause.message : message;
}
