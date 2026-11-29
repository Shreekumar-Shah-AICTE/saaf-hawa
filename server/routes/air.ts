/**
 * POST /api/air: live readings for one place in India. Order: request checks and input schema
 * (server/http/handle.ts) → rate limit (fails closed) → 15-minute cache → data source with a
 * timeout and schema check → AQI computed by code. Nothing here calls a model.
 */
import { toAirReport } from '../../shared/domain/report.js';
import {
  AirQuerySchema,
  AirReportSchema,
  type AirQuery,
  type AirReport,
} from '../../shared/schemas/air.js';
import { decodeJson } from '../../shared/schemas/json.js';
import type { AnswerCache } from '../infra/cache.js';
import { SERVER_CONFIG } from '../infra/config.js';
import type { ServerEnv } from '../infra/env.js';
import type { Limiter } from '../infra/limiter.js';
import type { Logger } from '../infra/log.js';
import type { AirSource } from '../infra/openmeteo.js';
import { within } from '../infra/time.js';
import { clientKey } from '../http/guard.js';
import { handle, type RouteReply } from '../http/handle.js';
import { STATUS, fail } from '../http/respond.js';

export interface AirDeps {
  readonly env: ServerEnv;
  readonly limiter: Limiter;
  readonly cache: AnswerCache | null;
  readonly source: AirSource;
  readonly log: Logger;
  readonly now: () => number;
  readonly storeTimeoutMs: number;
}

/** Cache key: coordinates rounded to about 1 km. O(1). */
export const airKey = (query: AirQuery): string =>
  `${query.lat.toFixed(2)},${query.lon.toFixed(2)}`;

const SOURCE_NAME = 'open-meteo';

async function cached(deps: AirDeps, key: string): Promise<AirReport | null> {
  if (deps.cache === null) return null;
  const text = await within(deps.cache.get(key), deps.storeTimeoutMs, null);
  if (text === null) return null;
  const report = decodeJson(text, AirReportSchema);
  return report.ok ? report.value : null;
}

async function readAir(
  query: AirQuery,
  request: Request,
  deps: AirDeps,
): Promise<RouteReply<AirReport>> {
  if (deps.env.salt === null) {
    return {
      ok: false,
      response: fail(STATUS.unavailable, 'Air data is not configured.', { fallback: false }),
      outcome: 'not-configured',
    };
  }
  const decision = await deps.limiter.check(await clientKey(request, deps.env.salt));
  if (!decision.allowed) {
    const response = fail(STATUS.tooMany, 'Too many requests; try again in a minute.', {
      fallback: false,
    });
    return { ok: false, response, outcome: `limited-${decision.reason}` };
  }
  const key = airKey(query);
  const hit = await cached(deps, key);
  if (hit !== null) return { ok: true, data: hit, model: SOURCE_NAME, outcome: 'cache' };
  const upstream = await deps.source(query);
  if (!upstream.ok) {
    const response = fail(STATUS.badGateway, 'Live air data is unavailable right now.', {
      fallback: false,
    });
    return { ok: false, response, outcome: `upstream-${upstream.error}` };
  }
  const report = toAirReport(upstream.value, new Date(deps.now()).toISOString());
  if (deps.cache !== null) {
    await within(deps.cache.set(key, JSON.stringify(report)), deps.storeTimeoutMs, undefined);
  }
  return { ok: true, data: report, model: SOURCE_NAME, outcome: 'live' };
}

/** The request handler for live air readings, around injected stores and source. */
export function createAirRoute(deps: AirDeps): (request: Request) => Promise<Response> {
  const route = handle({
    input: AirQuerySchema,
    output: AirReportSchema,
    maxBytes: SERVER_CONFIG.maxAirBodyBytes,
    run: (query, request) => readAir(query, request, deps),
  });
  return async (request) => {
    const started = deps.now();
    const handled = await route(request);
    deps.log.info('air-request', {
      status: handled.response.status,
      outcome: handled.outcome,
      ms: deps.now() - started,
    });
    return handled.response;
  };
}
