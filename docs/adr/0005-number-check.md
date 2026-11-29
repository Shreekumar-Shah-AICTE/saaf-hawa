# 5. The model may not invent figures

- Status: accepted

## Context

Advice is persuasive when it quotes numbers ("cuts exposure by 80%"). A model can produce such numbers without any basis, and the problem statement asks that the impact of each choice is explained truthfully.

## Decision

Every number above 10 in the model's headline, answer or reasons must already appear in the data it was given: the live readings, the day parts, the household profile and the code-written impact lines (`shared/domain/numbers.ts`, applied in `server/routes/tasks.ts`). Small counts ("2 minutes", "3 steps") stay free. An answer that fails is treated like any other failed check.

## Consequences

- Figures on screen are either computed by code or quoted from it.
- Some good answers are refused when the model rounds a number; the second model or the built-in rules answer instead.
