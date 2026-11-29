import { describe, expect, it, vi } from 'vitest';
import { STATUS } from '../http/respond.js';
import { post, recordingLog } from '../test/fakes.js';
import { DELHI_AIR, PARENT } from '../../shared/test/fixtures.js';
import { liveAirDeps, liveDeps } from './deps.js';

describe('Function entry', () => {
  it('both functions answer 503 when no settings are present', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    vi.stubEnv('RATE_LIMIT_SALT', '');
    vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const { default: entry } = await import('../../api/ai/[task].js');
    const response = await entry.fetch(post('/api/ai/plan', { profile: PARENT, air: DELHI_AIR }));
    expect(response.status).toBe(STATUS.unavailable);
    const { default: air } = await import('../../api/air.js');
    expect((await air.fetch(post('/api/air', { lat: 28.6, lon: 77.2 }))).status).toBe(
      STATUS.unavailable,
    );
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('wires shared limits and the cache when Upstash is set, and logs what is on', () => {
    const { log, lines } = recordingLog();
    const deps = liveDeps(
      {
        GEMINI_API_KEY: 'key',
        RATE_LIMIT_SALT: 'sixteen-characters',
        UPSTASH_REDIS_REST_URL: 'https://store.example',
        UPSTASH_REDIS_REST_TOKEN: 'token',
      },
      log,
    );
    expect(deps.cache).not.toBeNull();
    expect(deps.callModel).not.toBeNull();
    expect(lines[0]).toMatchObject({
      event: 'ai-config',
      fields: { model: true, salt: true, sharedLimits: true },
    });
    const off = liveDeps({}, log);
    expect(off.cache).toBeNull();
    expect(off.callModel).toBeNull();
    expect(lines[1]?.fields).toEqual({ model: false, salt: false, sharedLimits: false });
    expect(
      liveAirDeps(
        { UPSTASH_REDIS_REST_URL: 'https://store.example', UPSTASH_REDIS_REST_TOKEN: 't' },
        log,
      ).cache,
    ).not.toBeNull();
  });
});
