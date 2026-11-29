# 2. The model proposes, code decides

- Status: accepted

## Context

A model can return invalid JSON, the wrong shape, actions that do not fit the household, made-up figures or text that follows instructions hidden in the household note. Air readings and impact numbers must never come from a model.

## Decision

Code builds a shortlist of actions that apply to this household and today's air (`shared/domain/actions.ts`), each with its impact line already computed. The model may only pick ids from that shortlist, order them and write the reasons, a headline and an answer to the question. Its answer must match a JSON Schema, then the same Zod schema in code, then the domain guard (every pick on the shortlist, used once), then the number check (no figure above 10 that is not in the data it was given). Safety actions it left out are added back first. A failed answer moves to the second model inside one time budget; if both fail, the browser uses the built-in rules and says so. The browser runs the same checks again. Cached answers are checked like fresh ones.

## Consequences

- The AQI, the readings and every impact number on screen are computed by code.
- The app still gives a full plan, with a clear note, when the AI is off, slow, limited or wrong.
- New actions are added in code, with tests, before the model can suggest them.
