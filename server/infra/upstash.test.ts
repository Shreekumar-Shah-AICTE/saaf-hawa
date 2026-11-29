import { Redis } from '@upstash/redis';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { recordingLog } from '../test/fakes.js';
import { upstashCache } from './cache.js';
import { SERVER_CONFIG } from './config.js';
import { upstashLimiter } from './limiter.js';

const results = vi.hoisted(() => [] as unknown[]);

vi.mock('@upstash/ratelimit', () => ({
  Ratelimit: Object.assign(
    class {
      limit() {
        return Promise.resolve(results.shift());
      }
    },
    { slidingWindow: () => 'sliding', fixedWindow: () => 'fixed' },
  ),
}));

const redis = new Redis({ url: 'https://store.example', token: 'test-token' });
const window = (success: boolean, reason?: string) => ({
  success,
  limit: 10,
  remaining: 4,
  reset: 9_000,
  pending: Promise.resolve(),
  ...(reason === undefined ? {} : { reason }),
});

beforeEach(() => {
  results.length = 0;
});

describe('Upstash limits', () => {
  it('allows when both windows allow', async () => {
    results.push(window(true), window(true));
    const { log } = recordingLog();
    expect(await upstashLimiter(redis, log).check('k')).toMatchObject({
      allowed: true,
      remaining: 4,
    });
  });

  it('treats an Upstash timeout as a refusal and logs it', async () => {
    results.push(window(true, 'timeout'));
    const { log, lines } = recordingLog();
    expect(await upstashLimiter(redis, log).check('k')).toMatchObject({ reason: 'unavailable' });
    expect(lines[0]?.event).toBe('limiter-timeout');
  });

  it('reports the daily ceiling', async () => {
    results.push(window(true), window(false));
    const { log } = recordingLog();
    expect(await upstashLimiter(redis, log).check('k')).toMatchObject({ reason: 'daily' });
  });
});

describe('Answer cache', () => {
  it('returns stored text, ignores other values and logs store errors', async () => {
    const { log, lines } = recordingLog();
    const get = vi
      .fn()
      .mockResolvedValueOnce('{"a":1}')
      .mockResolvedValueOnce({ a: 1 })
      .mockRejectedValueOnce(new Error('read failed'));
    const set = vi
      .fn()
      .mockResolvedValueOnce('OK')
      .mockRejectedValueOnce(new Error('write failed'));
    const cache = upstashCache({ get, set }, log, { namespace: 'answer', ttlSeconds: 60 });
    expect(await cache.get('k')).toBe('{"a":1}');
    expect(await cache.get('k')).toBeNull();
    expect(await cache.get('k')).toBeNull();
    await cache.set('k', 'text');
    await cache.set('k', 'text');
    expect(get).toHaveBeenCalledWith(`${SERVER_CONFIG.keyPrefix}:answer:k`);
    expect(set).toHaveBeenCalledWith(`${SERVER_CONFIG.keyPrefix}:answer:k`, 'text', { ex: 60 });
    expect(lines.map(({ event }) => event)).toEqual(['cache-read-error', 'cache-write-error']);
  });
});
