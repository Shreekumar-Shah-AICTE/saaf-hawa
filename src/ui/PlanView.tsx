/** Today's plan: the headline, the answer to the household's question, then actions by time of day. */
import type { Plan } from '../../shared/domain/plan.js';
import type { Action, Slot } from '../../shared/domain/rule.js';
import { PILLAR_LABELS, SLOT_LABELS } from './copy.js';

interface Props {
  readonly plan: Plan;
  readonly model: string | null;
  readonly note: string | null;
  /** Language of the model's words (impact lines are always written by code in English). */
  readonly lang: string;
}

/** Where the plan's words came from, in plain language. O(1). */
export function sourceText(model: string | null, note: string | null): string {
  if (model === null) return note ?? 'Chosen by the built-in rules.';
  const by = model === 'cache' ? 'Gemini (same request earlier this hour)' : `Gemini (${model})`;
  return `AI suggestion by ${by}, checked by code. Impact numbers are computed by code.`;
}

const SLOT_ORDER: readonly Slot[] = ['all-day', 'morning', 'afternoon', 'evening'];

function ActionItem({ action, lang }: { readonly action: Action; readonly lang: string }) {
  return (
    <li className={`action pillar-${action.pillar}`}>
      <p className="action-tags">
        <span className="tag">{PILLAR_LABELS[action.pillar]}</span>
        {action.safety ? <span className="tag tag-safety">Safety</span> : null}
      </p>
      <h4>{action.title}</h4>
      <p lang={lang}>{action.why}</p>
      <p className="impact">
        <span className="impact-label">Impact (estimate):</span> {action.impact}
      </p>
    </li>
  );
}

export function PlanView({ plan, model, note, lang }: Props) {
  const words = plan.source === 'ai' ? lang : 'en';
  const slots = SLOT_ORDER.map((slot) => ({
    slot,
    actions: plan.actions.filter((action) => action.slot === slot),
  })).filter(({ actions }) => actions.length > 0);
  return (
    <section className="plan" aria-labelledby="plan-title">
      <h2 id="plan-title" tabIndex={-1}>
        Today’s plan
      </h2>
      <p className="headline" lang={words}>
        {plan.headline}
      </p>
      <p className="source">{sourceText(model, note)}</p>
      {plan.answer === null ? null : (
        <section className="answer" aria-labelledby="answer-title">
          <h3 id="answer-title">Your question</h3>
          <p lang={words}>{plan.answer}</p>
        </section>
      )}
      {slots.map(({ slot, actions }) => (
        <section key={slot} className="slot" aria-labelledby={`slot-${slot}`}>
          <h3 id={`slot-${slot}`}>{SLOT_LABELS[slot]}</h3>
          <ul className="actions-list">
            {actions.map((action) => (
              <ActionItem key={action.id} action={action} lang={words} />
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
