/**
 * Rate limits: a per-client sliding window and a whole-app daily ceiling. With Upstash settings
 * the counts live in Redis, shared by every function instance; a store error or timeout refuses
 * the request (fails closed) and is logged. Without them (local runs, previews) the same limits
 * are counted in this instance's memory.
 */
import { Ratelimit } from '@upstash/ratelimit';
import type { Redis } from '@upstash/redis';
import { SERVER_CONFIG } from './config.js';
import { errorFields, type Logger } from './log.js';

export interface LimitDecision {
  readonly allowed: boolean;
  readonly reason: 'ok' | 'client' | 'daily' | 'unavailable';
  readonly limit: number;
  readonly remaining: number;
  /** Unix time in ms when the window resets. */
  readonly resetMs: number;
}

export interface Limiter {
  check(clientKey: string): Promise<LimitDecision>;
}

/** One counted call; null means the store did not answer in time. */
export interface WindowCount {
  readonly success: boolean;
  readonly limit: number;
  readonly remaining: number;
  readonly reset: number;
}

/** One limit: which reason it reports, which key it counts and how it counts. */
export interface LimitWindow {
  readonly reason: 'client' | 'daily';
  readonly keyFor: (clientKey: string) => string;
  readonly count: (key: string) => Promise<WindowCount | null>;
}

const UNAVAILABLE: LimitDecision = {
  allowed: false,
  reason: 'unavailable',
  limit: 0,
  remaining: 0,
  resetMs: 0,
};

const decision = (reason: LimitDecision['reason'], count: WindowCount): LimitDecision => ({
  allowed: reason === 'ok',
  reason,
  limit: count.limit,
  remaining: reason === 'ok' ? count.remaining : 0,
  resetMs: count.reset,
});

/** Counts every window in order; the first refusal wins and the first window sets the headers. */
export function windowLimiter(windows: readonly LimitWindow[], log: Logger): Limiter {
  return {
    async check(clientKey) {
      let first: WindowCount | null = null;
      for (const window of windows) {
        let count: WindowCount | null;
        try {
          count = await window.count(window.keyFor(clientKey));
        } catch (error) {
          log.warn('limiter-error', { window: window.reason, ...errorFields(error) });
          return UNAVAILABLE;
        }
        if (count === null) {
          log.warn('limiter-timeout', { window: window.reason });
          return UNAVAILABLE;
        }
        if (!count.success) return decision(window.reason, count);
        first ??= count;
      }
      return first === null ? UNAVAILABLE : decision('ok', first);
    },
  };
}

const perClient = (key: string): string => key;
const wholeApp = (): string => 'all';

function upstashWindow(
  redis: Redis,
  reason: LimitWindow['reason'],
  limiter: ConstructorParameters<typeof Ratelimit>[0]['limiter'],
  keyFor: LimitWindow['keyFor'],
): LimitWindow {
  const ratelimit = new Ratelimit({
    redis,
    limiter,
    prefix: `${SERVER_CONFIG.keyPrefix}:rl:${reason}`,
    ephemeralCache: false,
    timeout: SERVER_CONFIG.limiterTimeoutMs,
    analytics: false,
  });
  return {
    reason,
    keyFor,
    async count(key) {
      const result = await ratelimit.limit(key);
      await result.pending;
      // Upstash reports its own timeout as a success; here it is a refusal.
      return result.reason === 'timeout' ? null : result;
    },
  };
}

/** Limits shared by all instances through Upstash Redis. O(1) round trips per window. */
export function upstashLimiter(redis: Redis, log: Logger): Limiter {
  const { rateLimit, dailyLimit } = SERVER_CONFIG;
  return windowLimiter(
    [
      upstashWindow(
        redis,
        'client',
        Ratelimit.slidingWindow(rateLimit.requests, rateLimit.window),
        perClient,
      ),
      upstashWindow(
        redis,
        'daily',
        Ratelimit.fixedWindow(dailyLimit.requests, dailyLimit.window),
        wholeApp,
      ),
    ],
    log,
  );
}

interface Slot {
  count: number;
  readonly reset: number;
}

/** Fixed windows in a Map with a size cap; expired keys go first, then the oldest. O(1) amortised. */
function memoryWindow(
  reason: LimitWindow['reason'],
  limit: number,
  windowMs: number,
  options: { readonly keyFor: LimitWindow['keyFor']; readonly now: () => number },
): LimitWindow {
  const slots = new Map<string, Slot>();
  const count = (key: string): WindowCount => {
    const at = options.now();
    const current = slots.get(key);
    const slot =
      current !== undefined && current.reset > at ? current : { count: 0, reset: at + windowMs };
    slot.count += 1;
    slots.delete(key);
    if (slots.size >= SERVER_CONFIG.memoryLimiterMaxKeys) prune(slots, at);
    slots.set(key, slot);
    return {
      success: slot.count <= limit,
      limit,
      remaining: Math.max(0, limit - slot.count),
      reset: slot.reset,
    };
  };
  return { reason, keyFor: options.keyFor, count: (key) => Promise.resolve(count(key)) };
}

function prune(slots: Map<string, Slot>, at: number): void {
  for (const [key, slot] of slots) if (slot.reset <= at) slots.delete(key);
  for (const key of slots.keys()) {
    if (slots.size < SERVER_CONFIG.memoryLimiterMaxKeys) break;
    slots.delete(key);
  }
}

/** The same limits counted in this instance's memory: the fallback when no store is configured. */
export function memoryLimiter(now: () => number, log: Logger): Limiter {
  const { rateLimit, dailyLimit } = SERVER_CONFIG;
  return windowLimiter(
    [
      memoryWindow('client', rateLimit.requests, rateLimit.windowMs, { keyFor: perClient, now }),
      memoryWindow('daily', dailyLimit.requests, dailyLimit.windowMs, { keyFor: wholeApp, now }),
    ],
    log,
  );
}
