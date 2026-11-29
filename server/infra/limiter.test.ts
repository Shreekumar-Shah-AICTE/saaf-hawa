import { describe, expect, it } from 'vitest';
import { recordingLog } from '../test/fakes.js';
import { SERVER_CONFIG } from './config.js';
import { memoryLimiter, windowLimiter, type LimitWindow, type WindowCount } from './limiter.js';

const count = (success: boolean, remaining = 5): WindowCount => ({
  success,
  limit: 10,
  remaining,
  reset: 1_000,
});

const window = (
  reason: LimitWindow['reason'],
  result: () => Promise<WindowCount | null>,
): LimitWindow => ({ reason, keyFor: (key) => key, count: result });

describe('Rate limits', () => {
  it('allows when every window allows, with the first window numbers', async () => {
    const { log } = recordingLog();
    const limiter = windowLimiter(
      [
        window('client', () => Promise.resolve(count(true, 7))),
        window('daily', () => Promise.resolve(count(true, 1))),
      ],
      log,
    );
    expect(await limiter.check('k')).toEqual({
      allowed: true,
      reason: 'ok',
      limit: 10,
      remaining: 7,
      resetMs: 1_000,
    });
  });

  it('reports the first window that refuses', async () => {
    const { log } = recordingLog();
    const limiter = windowLimiter(
      [
        window('client', () => Promise.resolve(count(true))),
        window('daily', () => Promise.resolve(count(false))),
      ],
      log,
    );
    expect(await limiter.check('k')).toMatchObject({
      allowed: false,
      reason: 'daily',
      remaining: 0,
    });
  });

  it('fails closed and logs when the store errors or times out', async () => {
    const { log, lines } = recordingLog();
    const broken = windowLimiter([window('client', () => Promise.reject(new Error('down')))], log);
    expect(await broken.check('k')).toMatchObject({ allowed: false, reason: 'unavailable' });
    const slow = windowLimiter([window('daily', () => Promise.resolve(null))], log);
    expect(await slow.check('k')).toMatchObject({ allowed: false, reason: 'unavailable' });
    await expect(windowLimiter([], log).check('k')).resolves.toMatchObject({
      reason: 'unavailable',
    });
    expect(lines.map(({ event, fields }) => [event, fields['window']])).toEqual([
      ['limiter-error', 'client'],
      ['limiter-timeout', 'daily'],
    ]);
    expect(lines[0]?.fields['error']).toBe('Error: down');
  });

  it('counts each client in memory and resets after the window', async () => {
    let now = 0;
    const { log } = recordingLog();
    const limiter = memoryLimiter(() => now, log);
    const { requests, windowMs } = SERVER_CONFIG.rateLimit;
    for (let index = 0; index < requests; index += 1) {
      expect((await limiter.check('a')).allowed).toBe(true);
    }
    expect(await limiter.check('a')).toMatchObject({ allowed: false, reason: 'client' });
    expect((await limiter.check('b')).allowed).toBe(true);
    now += windowMs;
    expect(await limiter.check('a')).toMatchObject({ allowed: true, remaining: requests - 1 });
  });

  it('keeps a whole-app daily ceiling across clients', async () => {
    const { log } = recordingLog();
    const limiter = memoryLimiter(() => 0, log);
    for (let index = 0; index < SERVER_CONFIG.dailyLimit.requests; index += 1) {
      await limiter.check(`client-${String(index)}`);
    }
    expect(await limiter.check('one-more')).toMatchObject({ allowed: false, reason: 'daily' });
  });

  it('forgets expired keys first, then the oldest, past the key cap', async () => {
    let now = 0;
    const { log } = recordingLog();
    const limiter = memoryLimiter(() => now, log);
    const cap = SERVER_CONFIG.memoryLimiterMaxKeys;
    await limiter.check('first');
    await limiter.check('first');
    now = SERVER_CONFIG.rateLimit.windowMs + 1;
    for (let index = 0; index < cap; index += 1) await limiter.check(`k${String(index)}`);
    const { requests } = SERVER_CONFIG.rateLimit;
    expect(await limiter.check('first')).toMatchObject({ remaining: requests - 1 });
    expect(await limiter.check('k0')).toMatchObject({ remaining: requests - 1 });
  });
});
