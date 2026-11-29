/** The /api/ai/:task wire contract, shared by the browser client and the server. */
import { z } from 'zod';
import { LIMITS } from './limits.js';

export const AI_TASKS = ['plan'] as const;
export type AiTask = (typeof AI_TASKS)[number];
export const AiTaskSchema = z.enum(AI_TASKS);

/** Model name reported when a stored, already-checked answer is reused. */
export const CACHED_MODEL = 'cache';

/** Every error: a short message and whether the browser should use its built-in rules. */
export const AiErrorSchema = z.object({
  ok: z.literal(false),
  error: z.string().max(LIMITS.maxErrorLength),
  fallback: z.boolean(),
});
export type AiError = z.infer<typeof AiErrorSchema>;

/** A successful answer: data checked against `data`, and which model wrote it. O(1). */
export const successSchema = <T>(data: z.ZodType<T>) =>
  z.object({ ok: z.literal(true), data, model: z.string().min(1).max(LIMITS.maxModelName) });
