/**
 * Per-task contract, prompt and checks. A model answer (or a cached one) is used only after it
 * passes the output schema and the domain guards; whatever fails is dropped, never repaired.
 * Add a feature: a contract in shared/schemas, rules in shared/domain, one entry here.
 */
import { z } from 'zod';
import { contextOf } from '../../shared/domain/context.js';
import { inventedNumbers } from '../../shared/domain/numbers.js';
import { checkAiPlan } from '../../shared/domain/plan.js';
import type { AiTask } from '../../shared/schemas/api.js';
import { decodeJson } from '../../shared/schemas/json.js';
import {
  PlanInputSchema,
  PlanOutputSchema,
  type PlanInput,
  type PlanOutput,
} from '../../shared/schemas/plan.js';
import { err, type Result } from '../../shared/schemas/result.js';
import { SERVER_CONFIG } from '../infra/config.js';
import type { Rejection } from '../infra/model.js';
import { PLAN_PROMPT, planData, type TaskPrompt } from './prompts.js';

export interface TaskSpec<I, O> {
  readonly task: AiTask;
  readonly input: z.ZodType<I>;
  readonly output: z.ZodType<O>;
  /** The output schema as JSON Schema, sent to the model as its response format. */
  readonly responseSchema: unknown;
  readonly maxOutputTokens: number;
  /** System instruction, user prompt and prompt version (server/routes/prompts.ts). */
  readonly prompt: TaskPrompt<I>;
  /** Decodes raw answer text and checks it against the input. */
  readonly accept: (input: I, text: string) => Result<O, Rejection>;
}

/** Shortlist ids only, and no figure that is not in the data the model was given. O(n). */
function acceptPlan(input: PlanInput, text: string): Result<PlanOutput, Rejection> {
  const answer = decodeJson(text, PlanOutputSchema);
  if (!answer.ok) return answer;
  const context = contextOf(input.profile, input.air);
  if (!checkAiPlan(context, answer.value).ok) return err('guard');
  const { headline, answer: reply, picks } = answer.value;
  const texts = [headline, reply, ...picks.map((pick) => pick.why)];
  return inventedNumbers(texts, planData(context)).length === 0 ? answer : err('guard');
}

export const PLAN: TaskSpec<PlanInput, PlanOutput> = {
  task: 'plan',
  input: PlanInputSchema,
  output: PlanOutputSchema,
  responseSchema: z.toJSONSchema(PlanOutputSchema),
  maxOutputTokens: SERVER_CONFIG.maxOutputTokens.plan,
  prompt: PLAN_PROMPT,
  accept: acceptPlan,
};
