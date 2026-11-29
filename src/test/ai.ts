/** Fetch stubs for browser tests: no test reaches the network. */
import { vi } from 'vitest';

type Handler = (url: string, init: RequestInit) => Promise<Response>;

/** Replaces fetch for one test; returns the mock to inspect calls. */
export function mockFetch(handler: Handler) {
  const mock = vi.fn(handler);
  vi.stubGlobal('fetch', mock);
  return mock;
}

export const jsonResponse = (body: unknown, status = 200): Promise<Response> =>
  Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    }),
  );

/** The function's answer when the AI is not configured. */
export const aiDown = (): Promise<Response> =>
  jsonResponse({ ok: false, error: 'AI is not configured.', fallback: true }, 503);

/** A checked-looking answer from "gemini-test". */
export const aiAnswer =
  (data: unknown, model = 'gemini-test') =>
  (): Promise<Response> =>
    jsonResponse({ ok: true, data, model });

/** A response that waits until the request is aborted, then fails like fetch does. */
export const untilAborted: Handler = (_url, init) =>
  new Promise((_resolve, reject) => {
    const abort = (): void => {
      reject(new DOMException('Aborted', 'AbortError'));
    };
    if (init.signal?.aborted === true) abort();
    init.signal?.addEventListener('abort', abort);
  });
