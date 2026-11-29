/** Tunables for the AI function, in one place. Values are deliberate, not magic. */
import { AI_TIMING } from '../../shared/schemas/timing.js';

export const SERVER_CONFIG = {
  /** Largest accepted request body: a profile plus a 24-hour air report fit with room to spare. */
  maxBodyBytes: 16 * 1024,
  /** An air query is two coordinates. */
  maxAirBodyBytes: 256,
  /** At most this many models are tried per request. */
  maxModelAttempts: 2,
  /**
   * The Gemini 3 default. Google advises against lowering it for Gemini 3 models (it can cause
   * looping); steadiness comes from the JSON schema, low thinking and the code checks instead.
   */
  temperature: 1,
  /** Output token caps per task (they include low-level thinking); they bound latency and cost. */
  maxOutputTokens: { plan: 2048 },
  /** Per-client sliding window, shared by both routes (one plan = one air + one AI request). */
  rateLimit: { requests: 20, window: '60 s', windowMs: 60_000 },
  /** Whole-app daily ceiling protecting the model quota. */
  dailyLimit: { requests: 4_000, window: '1 d', windowMs: 24 * 60 * 60 * 1000 },
  /** Rate-limit store calls give up after this long and the request is refused. */
  limiterTimeoutMs: 1_500,
  /** The in-memory fallback forgets expired, then the oldest, clients past this many keys. */
  memoryLimiterMaxKeys: 1_000,
  /** One time budget per request (shared/schemas/timing.ts); every wait below fits inside it. */
  timing: {
    serverBudgetMs: AI_TIMING.serverBudgetMs,
    /** Longest single model call; a second model gets whatever budget is left. */
    modelTimeoutMs: 9_000,
    /** A model call is not started with less time than this left. */
    minAttemptMs: 2_000,
    /** Answer-cache reads and writes give up after this long (a miss costs one model call). */
    storeTimeoutMs: 1_000,
  },
  /** Identical plan requests reuse a checked answer for an hour (the air changes hourly). */
  answerCache: { namespace: 'answer', ttlSeconds: 60 * 60 },
  /** Air readings for a place are reused for 15 minutes; the source updates hourly. */
  airCache: { namespace: 'air', ttlSeconds: 15 * 60 },
  /** Longest wait for the air data source. */
  airTimeoutMs: 6_000,
  keyPrefix: 'saaf-hawa',
  /** Hex characters kept from the salted client-IP hash. */
  clientKeyLength: 32,
  /** RATE_LIMIT_SALT must be at least this long, or the AI stays off. */
  minSaltLength: 16,
  /** Fast model first, larger model second: the second runs only when the first fails. */
  defaultModels: ['gemini-3.5-flash-lite', 'gemini-3.8-flash'],
} as const;
