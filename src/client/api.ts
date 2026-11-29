/**
 * Browser side of /api/air and /api/ai/:task. Every answer is checked here again with the same schemas the
 * server uses; any failure becomes a reason, and the UI then uses its built-in rules. Never throws.
 */
import type { z } from 'zod';
import { successSchema, type AiTask } from '../../shared/schemas/api.js';
import { decodeJson } from '../../shared/schemas/json.js';
import { AirReportSchema, type AirQuery, type AirReport } from '../../shared/schemas/air.js';
import { PlanOutputSchema, type PlanInput, type PlanOutput } from '../../shared/schemas/plan.js';
import { AI_TIMING } from '../../shared/schemas/timing.js';

export type AiFailure =
  'offline' | 'unavailable' | 'limited' | 'rejected' | 'invalid' | 'timeout' | 'aborted';

export type AiResult<T> =
  | { readonly ok: true; readonly data: T; readonly model: string }
  | { readonly ok: false; readonly reason: AiFailure };

const HTTP = { tooMany: 429, badGateway: 502, unavailable: 503 } as const;

const reasonFor = (status: number): AiFailure => {
  if (status === HTTP.tooMany) return 'limited';
  if (status === HTTP.unavailable) return 'unavailable';
  return status === HTTP.badGateway ? 'invalid' : 'rejected';
};

/** Why a request that never produced a response failed. */
const lostReason = (signal: AbortSignal, timeout: AbortSignal): AiFailure => {
  if (signal.aborted) return 'aborted';
  return timeout.aborted ? 'timeout' : 'offline';
};

/** POSTs `input` to an API path and checks the answer with `output`. O(n) in the body size. */
async function postChecked<O>(
  path: string,
  input: unknown,
  output: z.ZodType<O>,
  signal: AbortSignal,
): Promise<AiResult<O>> {
  const timeout = AbortSignal.timeout(AI_TIMING.clientTimeoutMs);
  let text: string;
  try {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
      signal: AbortSignal.any([signal, timeout]),
    });
    if (!response.ok) return { ok: false, reason: reasonFor(response.status) };
    text = await response.text();
  } catch {
    return { ok: false, reason: lostReason(signal, timeout) };
  }
  const answer = decodeJson(text, successSchema(output));
  return answer.ok
    ? { ok: true, data: answer.value.data, model: answer.value.model }
    : { ok: false, reason: 'invalid' };
}

/** POSTs `input` to one AI task. */
export const askAi = <O>(
  task: AiTask,
  input: unknown,
  output: z.ZodType<O>,
  signal: AbortSignal,
): Promise<AiResult<O>> => postChecked(`/api/ai/${task}`, input, output, signal);

/** Live readings for one place; the answer is checked with the same schema the server uses. */
export const getAir = (query: AirQuery, signal: AbortSignal): Promise<AiResult<AirReport>> =>
  postChecked('/api/air', query, AirReportSchema, signal);

/** The model's picks for this household and its air. */
export const askPlan = (input: PlanInput, signal: AbortSignal): Promise<AiResult<PlanOutput>> =>
  askAi('plan', input, PlanOutputSchema, signal);
