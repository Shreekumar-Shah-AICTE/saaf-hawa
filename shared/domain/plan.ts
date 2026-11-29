/**
 * A plan is the household's actions for today, a headline, and where the words came from.
 * The model's choice is used only if every pick is on the code-built shortlist; safety actions
 * are added back whatever it picked, and impact numbers always come from code.
 */
import type { Pollutant } from '../schemas/air.js';
import { LIMITS } from '../schemas/limits.js';
import type { PlanOutput } from '../schemas/plan.js';
import { err, ok, type Result } from '../schemas/result.js';
import { shortlist, toAction } from './actions.js';
import type { PlanContext } from './context.js';
import type { Action, ActionRule } from './rule.js';

export interface Plan {
  readonly source: 'ai' | 'rules';
  readonly headline: string;
  /** The model's answer to the household's own question; null from the rules. */
  readonly answer: string | null;
  readonly actions: readonly Action[];
}

/** Why a model's picks were refused. */
export type GuardFailure = 'unknown-id' | 'duplicate-id';

/** Pollutant names as written in Indian AQI bulletins. */
const POLLUTANT_NAMES: Readonly<Record<Pollutant, string>> = {
  pm25: 'PM2.5',
  pm10: 'PM10',
  no2: 'NO₂',
  o3: 'ozone',
  so2: 'SO₂',
  co: 'CO',
};

/** How many actions the built-in rules show. */
const RULE_PICKS = 6;

/** The rules' own headline, from live numbers only. O(1). */
export function ruleHeadline(context: PlanContext, count: number): string {
  const { air, profile } = context;
  return `${profile.place}: AQI ${String(air.aqi)} (${air.band.replace('-', ' ')}), mostly ${POLLUTANT_NAMES[air.dominant]}. ${String(count)} steps for your household today.`;
}

/** Safety rules from the shortlist, which every plan keeps. O(r). */
const safetyRules = (context: PlanContext, rules: readonly ActionRule[]): readonly ActionRule[] =>
  rules.filter((rule) => rule.safety(context));

/** The built-in plan: safety actions, then the highest-weighted others. O(r log r). */
export function fallbackPlan(context: PlanContext): Plan {
  const rules = shortlist(context);
  const chosen = rules.slice(0, Math.max(RULE_PICKS, safetyRules(context, rules).length));
  return {
    source: 'rules',
    headline: ruleHeadline(context, chosen.length),
    answer: null,
    actions: chosen.map((rule) => toAction(rule, context)),
  };
}

/**
 * Accepts the model's picks only when each names a shortlisted action once. Safety actions it
 * left out are put first with the rules' reason; the rest follow in the model's order. O(r).
 */
export function checkAiPlan(context: PlanContext, answer: PlanOutput): Result<Plan, GuardFailure> {
  const rules = shortlist(context);
  const byId = new Map(rules.map((rule) => [rule.id, rule]));
  const seen = new Set<string>();
  const picked: Action[] = [];
  for (const pick of answer.picks) {
    const rule = byId.get(pick.id);
    if (rule === undefined) return err('unknown-id');
    if (seen.has(pick.id)) return err('duplicate-id');
    seen.add(pick.id);
    picked.push(toAction(rule, context, pick.why));
  }
  const missingSafety = safetyRules(context, rules).filter((rule) => !seen.has(rule.id));
  return ok({
    source: 'ai',
    headline: answer.headline,
    answer: answer.answer === '' ? null : answer.answer,
    actions: [...missingSafety.map((rule) => toAction(rule, context)), ...picked].slice(
      0,
      LIMITS.maxCandidates,
    ),
  });
}
