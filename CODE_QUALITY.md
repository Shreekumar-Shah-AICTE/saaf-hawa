# Code Quality

## Design in four rules

| Rule | How it is held | Where |
| --- | --- | --- |
| Imports point one way | contracts ← domain ← (infra, http) ← routes ← entry; the browser uses contracts, domain and client. ESLint `no-restricted-imports` per folder fails the build on a wrong-way import | `eslint.config.js` (`layer(...)`), `docs/ARCHITECTURE.md` |
| One request boundary | every API route is built with `handle()`: request checks, one capped body read, input schema, output schema, one response shape. Routes never see the raw body | `server/http/handle.ts`, `server/http/guard.ts`, `server/http/respond.ts` |
| Every boundary is validated | Zod schemas for browser input, the Open-Meteo answer, the model answer and every API answer; the browser checks each answer again before use | `shared/schemas/`, `src/client/api.ts` |
| One implementation per concern | one JSON decoder, one limiter, one cache, one model caller, one AQI calculator, one guard; the server and the browser share the same domain rules | `shared/schemas/json.ts`, `server/infra/`, `shared/domain/` |

## Layers

| Layer | Folder | Holds |
| --- | --- | --- |
| contracts | `shared/schemas/` | Zod schemas, limits, timing, `Result`, the JSON decoder |
| domain | `shared/domain/` | pure rules: CPCB AQI, day parts, impact maths, the 21-action catalogue, the answer guard, the number check, the fallback plan |
| infra | `server/infra/` | env, config, log, hash, limiter, cache, model calls, the live air source, time |
| http | `server/http/` | request checks, capped body read, `handle()`, responses |
| routes | `server/routes/` | the air route, the AI route, task registry, prompts, production wiring |
| entry | `api/` | the two Vercel functions, one line of wiring each |
| client | `src/client/` | the typed API client |
| ui | `src/ui/` | React components, the plan state hook, styles |

The domain has no I/O and no framework imports (lint forbids `zod`, `react` and server packages there), so it is tested without mocks and runs unchanged on both sides.

## Dependencies are passed in

Routes receive their limiter, cache, model caller, air source and logger as one deps object. Production wiring is `liveDeps` / `liveAirDeps` in `server/routes/deps.ts`, called from the two files in `api/`. Tests pass fakes (`server/test/fakes.ts`), so no test touches the network.

## Errors are values

Expected failures (bad input, upstream down, model refused, rate limited) travel as typed `Result` values (`shared/schemas/result.ts`) and become one JSON error shape at the boundary. The browser maps each to a plain message and the built-in rules plan.

## Limits enforced by lint and the compiler

- TypeScript `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax` (`tsconfig.base.json`).
- typescript-eslint `strictTypeChecked` + `stylisticTypeChecked`, zero warnings (`npm run lint`).
- Per function: complexity ≤ 8, nesting ≤ 3, ≤ 50 lines, ≤ 4 parameters; per file ≤ 250 lines; no magic numbers outside config (`eslint.config.js`).
- Prettier formatting is checked in CI (`npm run format:check`).

## One source of truth

- Input limits: `shared/schemas/limits.ts`. Timeouts, cache lifetimes and the time budget: `shared/schemas/timing.ts`.
- Model chain and server settings: `server/infra/config.ts`, read once from the environment (`server/infra/env.ts`).
- The README numbers (tests, dependencies) come from the test report, and the test counts here match it.

## Decisions

Recorded with their reasons in `docs/adr/`: layers (0001), the AI boundary (0002), rate limits (0003), the live air source (0004), the number check (0005).
