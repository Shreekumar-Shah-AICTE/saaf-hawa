/**
 * Contract of the plan task: the household and its live air report in, the model's picks out.
 * The model may only choose action ids from the shortlist code builds and explain them; the
 * impact numbers, safety rules and air readings stay with code (shared/domain/plan.ts).
 */
import { z } from 'zod';
import { AirReportSchema } from './air.js';
import { LIMITS } from './limits.js';
import { ProfileSchema } from './profile.js';

export const PlanInputSchema = z.strictObject({ profile: ProfileSchema, air: AirReportSchema });
export type PlanInput = z.infer<typeof PlanInputSchema>;

const id = z
  .string()
  .max(LIMITS.maxIdLength)
  .regex(/^[a-z0-9-]+$/u);

/** What the model must return; its JSON Schema is sent as the structured-output format. */
export const PlanOutputSchema = z.object({
  headline: z.string().trim().min(1).max(LIMITS.maxHeadlineLength),
  picks: z
    .array(z.object({ id, why: z.string().trim().min(1).max(LIMITS.maxWhyLength) }))
    .min(LIMITS.minPicks)
    .max(LIMITS.maxPicks),
  answer: z.string().trim().max(LIMITS.maxAnswerLength),
});
export type PlanOutput = z.infer<typeof PlanOutputSchema>;
