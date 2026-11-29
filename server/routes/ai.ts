/**
 * POST /api/ai/:task. Order: request checks and input schema (server/http/handle.ts) → rate
 * limit (fails closed) → answer cache → model chain with output schema and domain guard. Every
 * failure tells the browser to use its built-in rules, and the request fits one time budget.
 */
import { AiTaskSchema, CACHED_MODEL, type AiTask } from '../../shared/schemas/api.js';
import type { AnswerCache } from '../infra/cache.js';
import type { ServerEnv } from '../infra/env.js';
import { sha256 } from '../infra/hash.js';
import type { LimitDecision, Limiter } from '../infra/limiter.js';
import type { Logger } from '../infra/log.js';
import { describeAttempts, firstValid, type ModelCall } from '../infra/model.js';
import { within } from '../infra/time.js';
import { SERVER_CONFIG } from '../infra/config.js';
import { clientKey } from '../http/guard.js';
import { handle, type Handled, type RouteReply } from '../http/handle.js';
import { STATUS, fail, type HeaderMap } from '../http/respond.js';
import { PLAN, type TaskSpec } from './tasks.js';

/** Time limits for one request (tests shorten them). */
export interface Timing {
  readonly serverBudgetMs: number;
  readonly modelTimeoutMs: number;
  readonly minAttemptMs: number;
  readonly storeTimeoutMs: number;
}

export interface AiDeps {
  readonly env: ServerEnv;
  readonly limiter: Limiter;
  readonly cache: AnswerCache | null;
  /** Null when no model key is set: the AI is off and every task answers 503. */
  readonly callModel: ModelCall | null;
  readonly log: Logger;
  readonly now: () => number;
  readonly timing: Timing;
}

const MS_PER_SECOND = 1000;

function limitHeaders(decision: LimitDecision, now: number): HeaderMap {
  const seconds = Math.max(1, Math.ceil((decision.resetMs - now) / MS_PER_SECOND));
  return {
    'RateLimit-Limit': String(decision.limit),
    'RateLimit-Remaining': String(decision.remaining),
    'RateLimit-Reset': String(seconds),
    ...(decision.allowed ? {} : { 'Retry-After': String(seconds) }),
  };
}

function refusal<O>(decision: LimitDecision, headers: HeaderMap): RouteReply<O> | null {
  if (decision.reason === 'unavailable') {
    const response = fail(STATUS.unavailable, 'AI is busy; using built-in rules.', { headers });
    return { ok: false, response, outcome: 'limiter-unavailable' };
  }
  if (decision.allowed) return null;
  const response = fail(STATUS.tooMany, 'Too many AI requests; using built-in rules.', { headers });
  return { ok: false, response, outcome: `limited-${decision.reason}` };
}

interface Context {
  readonly request: Request;
  readonly started: number;
  readonly deps: AiDeps;
}

interface ModelContext extends Context {
  readonly callModel: ModelCall;
  readonly key: string;
  readonly headers: HeaderMap;
}

/** A stored answer, checked again exactly like a fresh one; null on a miss or a failed check. */
async function fromCache<I, O>(spec: TaskSpec<I, O>, input: I, key: string, deps: AiDeps) {
  if (deps.cache === null) return null;
  const stored = await within(deps.cache.get(key), deps.timing.storeTimeoutMs, null);
  const checked = stored === null ? null : spec.accept(input, stored);
  return checked?.ok === true ? checked.value : null;
}

/** The model chain inside the time budget; a checked answer is cached for the next caller. */
async function fromModels<I, O>(
  spec: TaskSpec<I, O>,
  input: I,
  context: ModelContext,
): Promise<RouteReply<O>> {
  const { deps, started, key, headers } = context;
  const { timing, cache } = deps;
  const attempts = await firstValid({
    models: deps.env.models,
    call: context.callModel,
    request: {
      system: spec.prompt.system,
      prompt: spec.prompt.prompt(input),
      schema: spec.responseSchema,
      maxOutputTokens: spec.maxOutputTokens,
    },
    accept: (text) => spec.accept(input, text),
    timeoutMs: timing.modelTimeoutMs,
    minAttemptMs: timing.minAttemptMs,
    // Leave time to store the answer and reply inside the server budget.
    deadline: started + timing.serverBudgetMs - timing.storeTimeoutMs,
    now: deps.now,
  });
  const detail = { attempts: describeAttempts(attempts) };
  const timed = { ...headers, 'Server-Timing': `ai;dur=${String(deps.now() - started)}` };
  const last = attempts.at(-1);
  if (last?.outcome !== 'ok' || last.value === undefined) {
    const response = fail(STATUS.badGateway, 'AI answer failed checks; using built-in rules.', {
      headers: timed,
    });
    return { ok: false, response, outcome: 'model-failed', detail };
  }
  if (cache !== null) {
    await within(cache.set(key, JSON.stringify(last.value)), timing.storeTimeoutMs, undefined);
  }
  return { ok: true, data: last.value, model: last.model, outcome: 'ok', headers: timed, detail };
}

/** Configuration, rate limit, cache, then the models, for input that passed its schema. */
async function answer<I, O>(
  spec: TaskSpec<I, O>,
  input: I,
  context: Context,
): Promise<RouteReply<O>> {
  const { deps, request } = context;
  const { callModel, env } = deps;
  if (callModel === null || env.salt === null) {
    const response = fail(STATUS.unavailable, 'AI is not configured; using built-in rules.');
    return { ok: false, response, outcome: 'not-configured' };
  }
  const decision = await deps.limiter.check(await clientKey(request, env.salt));
  const headers = limitHeaders(decision, deps.now());
  const refused = refusal<O>(decision, headers);
  if (refused !== null) return refused;
  const key = await sha256(
    spec.prompt.version,
    spec.task,
    env.models.join(','),
    JSON.stringify(input),
  );
  const cached = await fromCache(spec, input, key, deps);
  if (cached !== null) {
    return { ok: true, data: cached, model: CACHED_MODEL, outcome: 'cache', headers };
  }
  return fromModels(spec, input, { ...context, callModel, key, headers });
}

function taskRoute<I, O>(
  spec: TaskSpec<I, O>,
  deps: AiDeps,
): (request: Request) => Promise<Handled> {
  return handle({
    input: spec.input,
    output: spec.output,
    maxBytes: SERVER_CONFIG.maxBodyBytes,
    run: (input, request) => answer(spec, input, { request, started: deps.now(), deps }),
  });
}

/** The request handler for every AI task, around injected stores, model and logger. */
export function createAiRoute(deps: AiDeps): (request: Request) => Promise<Response> {
  const routes: Readonly<Record<AiTask, (request: Request) => Promise<Handled>>> = {
    plan: taskRoute(PLAN, deps),
  };
  return async (request) => {
    const started = deps.now();
    const task = AiTaskSchema.safeParse(new URL(request.url).pathname.split('/').at(-1));
    const handled: Handled = task.success
      ? await routes[task.data](request)
      : {
          response: fail(STATUS.notFound, 'Unknown task.', { fallback: false }),
          outcome: 'unknown-task',
        };
    deps.log.info('ai-request', {
      task: task.success ? task.data : 'unknown',
      status: handled.response.status,
      outcome: handled.outcome,
      ms: deps.now() - started,
      ...handled.detail,
    });
    return handled.response;
  };
}
