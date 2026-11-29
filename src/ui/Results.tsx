/** The live region, the air card and the plan, in the order they arrive. */
import { contextOf } from '../../shared/domain/context.js';
import { AirCard } from './AirCard.js';
import { PlanView } from './PlanView.js';
import type { PlanState } from './usePlan.js';

/** The words for the polite live region. O(1). */
export function statusText(state: PlanState): string {
  switch (state.status) {
    case 'idle':
      return '';
    case 'air':
      return 'Fetching live air readings…';
    case 'no-air':
      return 'Live air data is unavailable right now. No plan is made without live readings; please try again shortly.';
    case 'planning':
      return `Live AQI ${String(state.air.aqi)}. Writing your plan…`;
    case 'done':
      return `Plan ready: ${String(state.plan.actions.length)} steps.`;
  }
}

interface Props {
  readonly state: PlanState;
}

/** The air card for the household the shown plan was made for (not later form edits). */
function AirPart({ state }: Props) {
  if (state.status !== 'planning' && state.status !== 'done') return null;
  const context = state.status === 'done' ? state.context : contextOf(state.profile, state.air);
  return (
    <AirCard
      air={state.air}
      place={context.profile.place}
      parts={context.parts}
      cleanest={context.cleanest}
    />
  );
}

export function Results({ state }: Props) {
  return (
    <div className="results">
      <p role="status" className="status">
        {statusText(state)}
      </p>
      {state.status === 'idle' ? (
        <p className="empty">
          Pick a sample household or fill in yours, then press “Make today’s plan”. The plan uses
          live readings for your city and your household’s details.
        </p>
      ) : null}
      <AirPart state={state} />
      {state.status === 'done' ? (
        <PlanView
          plan={state.plan}
          model={state.model}
          note={state.note}
          lang={state.context.profile.language}
        />
      ) : null}
    </div>
  );
}
