/**
 * Fetches live air for the chosen place, then asks the AI to choose and explain actions, and
 * checks its answer with the same domain guard as the server. If the AI is off, slow or wrong,
 * the built-in rules answer; if live air is unavailable, no plan is made (no made-up readings).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { contextOf, type PlanContext } from '../../shared/domain/context.js';
import { checkAiPlan, fallbackPlan, type Plan } from '../../shared/domain/plan.js';
import type { AirQuery, AirReport } from '../../shared/schemas/air.js';
import type { PlanOutput } from '../../shared/schemas/plan.js';
import type { Profile } from '../../shared/schemas/profile.js';
import { askPlan, getAir, type AiResult } from '../client/api.js';
import { FALLBACK_NOTES } from './copy.js';

export type PlanState =
  | { readonly status: 'idle' }
  | { readonly status: 'air' }
  | { readonly status: 'no-air' }
  | { readonly status: 'planning'; readonly air: AirReport; readonly profile: Profile }
  | {
      readonly status: 'done';
      readonly air: AirReport;
      readonly context: PlanContext;
      readonly plan: Plan;
      /** The model that chose the actions, or null when the built-in rules did. */
      readonly model: string | null;
      readonly note: string | null;
    };

/** The plan to show for an AI result: the checked AI picks, or the rules with a reason. O(r). */
export function settle(context: PlanContext, result: AiResult<PlanOutput>): PlanState {
  const base = { status: 'done', air: context.air, context } as const;
  if (!result.ok) {
    return {
      ...base,
      plan: fallbackPlan(context),
      model: null,
      note: FALLBACK_NOTES[result.reason],
    };
  }
  const checked = checkAiPlan(context, result.data);
  return checked.ok
    ? { ...base, plan: checked.value, model: result.model, note: null }
    : { ...base, plan: fallbackPlan(context), model: null, note: FALLBACK_NOTES.invalid };
}

export function usePlan(): {
  readonly state: PlanState;
  readonly run: (profile: Profile, query: AirQuery) => void;
} {
  const [state, setState] = useState<PlanState>({ status: 'idle' });
  const pending = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      pending.current?.abort();
    },
    [],
  );
  const run = useCallback((profile: Profile, query: AirQuery) => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setState({ status: 'air' });
    void (async () => {
      const live = (): boolean => !controller.signal.aborted;
      const air = await getAir(query, controller.signal);
      if (!live()) return;
      if (!air.ok) {
        setState({ status: 'no-air' });
        return;
      }
      setState({ status: 'planning', air: air.data, profile });
      const result = await askPlan({ profile, air: air.data }, controller.signal);
      if (live()) setState(settle(contextOf(profile, air.data), result));
    })();
  }, []);
  return { state, run };
}
