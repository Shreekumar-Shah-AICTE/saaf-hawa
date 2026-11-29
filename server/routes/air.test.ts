import { describe, expect, it, vi } from 'vitest';
import { DELHI_UPSTREAM, FETCHED_AT } from '../../shared/test/fixtures.js';
import { err, ok } from '../../shared/schemas/result.js';
import { readEnv } from '../infra/env.js';
import type { LimitDecision } from '../infra/limiter.js';
import type { AirSource } from '../infra/openmeteo.js';
import { STATUS } from '../http/respond.js';
import { allow, fixedLimiter, mapCache, post, recordingLog } from '../test/fakes.js';
import { airKey, createAirRoute, type AirDeps } from './air.js';

const DELHI = { lat: 28.6139, lon: 77.209 };

function setup(overrides: Partial<AirDeps> = {}) {
  const { log, lines } = recordingLog();
  const cache = mapCache();
  const source = vi.fn<AirSource>().mockResolvedValue(ok(DELHI_UPSTREAM));
  const deps: AirDeps = {
    env: readEnv({ RATE_LIMIT_SALT: 'sixteen-characters' }),
    limiter: fixedLimiter(allow()),
    cache,
    source,
    log,
    now: () => Date.parse(FETCHED_AT),
    storeTimeoutMs: 100,
    ...overrides,
  };
  return { route: createAirRoute(deps), lines, cache, source };
}

const ask = (route: (request: Request) => Promise<Response>, body: unknown = DELHI) =>
  route(post('/api/air', body));

describe('Air route', () => {
  it('returns the live reading with code-computed AQI, source and time, then serves it from cache', async () => {
    const { route, source, cache, lines } = setup();
    const response = await ask(route);
    expect(response.status).toBe(STATUS.ok);
    const body: unknown = await response.json();
    expect(body).toMatchObject({
      ok: true,
      model: 'open-meteo',
      data: { aqi: 365, band: 'very-poor', fetchedAt: FETCHED_AT, observedAt: '2026-11-29T07:15' },
    });
    expect(cache.store.has(airKey(DELHI))).toBe(true);
    await ask(route, { lat: 28.6141, lon: 77.2088 });
    expect(source).toHaveBeenCalledTimes(1);
    expect(lines.map(({ fields }) => fields['outcome'])).toEqual(['live', 'cache']);
  });

  it('says plainly when the data source fails, and never makes up a reading', async () => {
    for (const failure of ['timeout', 'status', 'schema'] as const) {
      const source = vi.fn<AirSource>().mockResolvedValue(err(failure));
      const { route, lines, cache } = setup({ source });
      const response = await ask(route);
      expect(response.status).toBe(STATUS.badGateway);
      expect(await response.json()).toMatchObject({ ok: false, fallback: false });
      expect(lines[0]?.fields['outcome']).toBe(`upstream-${failure}`);
      expect(cache.store.size).toBe(0);
    }
  });

  it('refuses places outside India and malformed bodies before calling the source', async () => {
    const { route, source } = setup();
    expect((await ask(route, { lat: 51.5, lon: -0.12 })).status).toBe(STATUS.badRequest);
    expect((await ask(route, 'not json')).status).toBe(STATUS.badRequest);
    expect((await ask(route, { lat: 28.6, lon: 77.2, note: 'x'.repeat(400) })).status).toBe(
      STATUS.tooLarge,
    );
    expect(source).not.toHaveBeenCalled();
  });

  it('ignores a cached report that fails its schema', async () => {
    const { route, source, cache } = setup();
    cache.store.set(airKey(DELHI), '{"aqi":"high"}');
    expect((await ask(route)).status).toBe(STATUS.ok);
    expect(source).toHaveBeenCalledTimes(1);
  });

  it('rate-limits per client and stays off without a salt', async () => {
    const limited: LimitDecision = { ...allow(0), allowed: false, reason: 'client' };
    const tooMany = setup({ limiter: fixedLimiter(limited) });
    expect((await ask(tooMany.route)).status).toBe(STATUS.tooMany);
    const off = setup({ env: readEnv({}) });
    expect((await ask(off.route)).status).toBe(STATUS.unavailable);
    expect(off.source).not.toHaveBeenCalled();
  });

  it('works without a cache', async () => {
    const { route } = setup({ cache: null });
    expect((await ask(route)).status).toBe(STATUS.ok);
  });
});
