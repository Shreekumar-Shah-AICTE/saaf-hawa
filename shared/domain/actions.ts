/**
 * The action catalogue: every suggestion the app can make, when it applies to a household, and
 * the measured reason it helps. The model may only choose from what these rules shortlist.
 */
import type { PlanContext } from './context.js';
import type { Action, ActionRule } from './rule.js';
import { HOME_RULES } from './rules-home.js';
import { ROUTINE_RULES } from './rules-routine.js';
import { SWITCH_RULES } from './rules-switch.js';

export const ALL_RULES: readonly ActionRule[] = [...ROUTINE_RULES, ...HOME_RULES, ...SWITCH_RULES];

/** Applies one rule to the household. O(1). */
export function toAction(rule: ActionRule, context: PlanContext, why?: string): Action {
  return {
    id: rule.id,
    pillar: rule.pillar,
    slot: rule.slot(context),
    title: rule.title,
    impact: rule.impact(context),
    why: why ?? rule.why(context),
    safety: rule.safety(context),
  };
}

/** Every rule that applies to this household today, safety first, then by weight. O(r log r). */
export function shortlist(context: PlanContext): readonly ActionRule[] {
  return ALL_RULES.filter((rule) => rule.applies(context)).sort(
    (a, b) =>
      Number(b.safety(context)) - Number(a.safety(context)) ||
      b.weight - a.weight ||
      a.id.localeCompare(b.id, 'en'),
  );
}
