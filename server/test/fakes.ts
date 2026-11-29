/** Test doubles for the server: requests, a recording logger, limiters and a cache. */
import type { AnswerCache } from '../infra/cache.js';
import type { LimitDecision, Limiter } from '../infra/limiter.js';
import type { LogFields, Logger } from '../infra/log.js';

export const ORIGIN = 'https://app.example';

/** A same-origin JSON POST, as the browser sends it. */
export function post(path: string, body: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`${ORIGIN}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: ORIGIN,
      'x-real-ip': '203.0.113.7',
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

export interface LogLine {
  readonly level: 'info' | 'warn';
  readonly event: string;
  readonly fields: LogFields;
}

export function recordingLog(): { readonly log: Logger; readonly lines: LogLine[] } {
  const lines: LogLine[] = [];
  return {
    lines,
    log: {
      info: (event, fields = {}) => lines.push({ level: 'info', event, fields }),
      warn: (event, fields = {}) => lines.push({ level: 'warn', event, fields }),
    },
  };
}

export const allow = (remaining = 9): LimitDecision => ({
  allowed: true,
  reason: 'ok',
  limit: 10,
  remaining,
  resetMs: Date.now() + 30_000,
});

export const fixedLimiter = (decision: LimitDecision): Limiter => ({
  check: () => Promise.resolve(decision),
});

export function mapCache(): AnswerCache & { readonly store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    get: (key) => Promise.resolve(store.get(key) ?? null),
    set: (key, text) => {
      store.set(key, text);
      return Promise.resolve();
    },
  };
}
