/** Production wiring from environment variables (no network calls until a request arrives). */
import { Redis } from '@upstash/redis';
import { upstashCache, type CacheScope } from '../infra/cache.js';
import { SERVER_CONFIG } from '../infra/config.js';
import { readEnv, type ServerEnv } from '../infra/env.js';
import { memoryLimiter, upstashLimiter, type Limiter } from '../infra/limiter.js';
import { stdoutLogger, type Logger } from '../infra/log.js';
import { geminiCaller } from '../infra/model.js';
import { openMeteoSource } from '../infra/openmeteo.js';
import type { AnswerCache } from '../infra/cache.js';
import type { AiDeps } from './ai.js';
import type { AirDeps } from './air.js';

type Source = Readonly<Record<string, string | undefined>>;

interface Shared {
  readonly env: ServerEnv;
  readonly limiter: Limiter;
  readonly cache: AnswerCache | null;
}

/** Env, the shared limiter and a cache in `scope`; in-memory limits only without Upstash. */
function shared(source: Source, log: Logger, scope: CacheScope): Shared {
  const env = readEnv(source);
  const redis =
    env.redis === null
      ? null
      : new Redis({ url: env.redis.url, token: env.redis.token, automaticDeserialization: false });
  return {
    env,
    limiter: redis === null ? memoryLimiter(Date.now, log) : upstashLimiter(redis, log),
    cache: redis === null ? null : upstashCache(redis, log, scope),
  };
}

/** Builds live AI dependencies; says once in the log which safeguards are missing. */
export function liveDeps(source: Source, log: Logger = stdoutLogger): AiDeps {
  const base = shared(source, log, SERVER_CONFIG.answerCache);
  log.info('ai-config', {
    model: base.env.geminiApiKey !== null,
    salt: base.env.salt !== null,
    sharedLimits: base.cache !== null,
  });
  return {
    ...base,
    callModel: base.env.geminiApiKey === null ? null : geminiCaller(base.env.geminiApiKey),
    log,
    now: Date.now,
    timing: SERVER_CONFIG.timing,
  };
}

/** Live dependencies for the air route: the same limiter and store, plus the data source. */
export function liveAirDeps(source: Source, log: Logger = stdoutLogger): AirDeps {
  return {
    ...shared(source, log, SERVER_CONFIG.airCache),
    source: openMeteoSource(SERVER_CONFIG.airTimeoutMs),
    log,
    now: Date.now,
    storeTimeoutMs: SERVER_CONFIG.timing.storeTimeoutMs,
  };
}
