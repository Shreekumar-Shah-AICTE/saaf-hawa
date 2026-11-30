# Testing

## Result

| Measure | Value | Where |
| --- | --- | --- |
| Unit and component tests | 128 in 24 files, all passing | `vitest run` (`coverage/test-results.json`) |
| Browser tests | 4 specs × 2 devices (desktop Chrome, Pixel 7) | `e2e/app.spec.ts`, `playwright.config.ts` |
| Coverage, measured | 100% statements (829/829), 100% functions (318/318), 100% lines (749/749), 99.48% branches (388/390) | `npm run test:coverage` |
| Coverage gate (fails the build) | 100% statements, functions and lines, 99% branches; 100% of everything in `shared/domain/` | `vite.config.ts` → `coverage.thresholds` |
| CI | format, lint, type-check, tests with coverage, build, dependency audit, browser tests | `.github/workflows/ci.yml` |

## How the suite is built

- **Two Vitest projects**, because the code runs in two places: `node` for `shared/` and `server/`, `jsdom` for the React page in `src/` (`vite.config.ts`).
- **No network in any unit test.** The server gets its clock, limiter, cache, model and air source through ports, and tests pass fakes (`server/test/fakes.ts`). The page tests stub `fetch` (`src/test/ai.ts`). Fixtures use the real Open-Meteo answer shape (`shared/test/fixtures.ts`).
- **Browser tests run the production build** under the production headers, with the API mocked at the network level, so the CSP, the focus order and axe are checked on what ships.

## Layers

| Layer | Test files | Tests | What they pin |
| --- | --- | --- | --- |
| Contracts | `shared/schemas/schemas.test.ts` | 4 | places in India only, bounded household values, air reports and the upstream answer, the model answer (3–7 picks, safe ids, bounded text) |
| Domain | `shared/domain/*.test.ts` (6 files) | 36 | CPCB breakpoints for six pollutants, day parts and the cleanest hour (including "tomorrow"), impact maths, the number check, the model-answer guard, every rule across commutes, members, habits and clean / smoggy / severe / no-forecast days |
| Infra | `server/infra/*.test.ts` (6 files) | 28 | env parsing, the shared Redis limiter and its in-memory fallback, the daily ceiling, model calls in order with time budgets, Open-Meteo requests, typed errors and timeouts, the Upstash store |
| HTTP boundary | `server/http/handle.test.ts` | 7 | method, content type (including none), size, origin, capped body read, input and output schemas, salted client key |
| Routes | `server/routes/*.test.ts` (3 files) | 19 | live / cached / failed air, model fallback chain, refused and off-list answers, rate limits, missing settings, the two Vercel entry points |
| Client | `src/client/api.test.ts` | 8 | every answer schema-checked; offline, cancelled and timed-out requests told apart |
| Page | `src/ui/*.test.tsx`, `src/contrast.test.ts`, `src/zodConfig.test.ts` | 26 | form editing and what is sent, presets, geolocation (found, refused, pending), fallbacks, focus moves, axe on three page states, measured colour contrast |
| Browser | `e2e/app.spec.ts` | 4 × 2 | full flow with and without the AI, keyboard order from the skip link, 44 px targets, axe before and after a plan, no CSP violations |

## Failure paths that are tested

- **Air:** the source fails or times out (the page says so and never makes up a reading), a cached report that fails its schema is ignored, places outside India and malformed bodies are refused before the source is called, empty hours are skipped instead of guessed.
- **AI:** picks off the shortlist or with invented figures are refused, the second model is tried, both failing gives a 502 with the built-in rules as the fallback, a missing key or salt gives a 503, a cached answer that fails its checks is ignored, no call starts without enough time left, the household note never reaches the log.
- **HTTP:** wrong method (405), wrong or no content type (415), too large (413, including a body without Content-Length that grows past the cap), foreign or `null` origin (403), bad JSON or shape (400), rate limits per client that fail closed when the store is down (429).
- **Client:** offline, cancelled and timed-out requests are told apart; answers of the wrong shape are refused.
- **Page:** AI down, air down, location refused or still pending, an unknown select value, the page closing while a plan is being made (the request is aborted and no state is set).

## Commands

```bash
npm test               # unit and component tests
npm run test:coverage  # the same with the coverage gate
npm run e2e            # browser tests (desktop + mobile) on the production build
npm run verify         # format, lint, type-check, coverage, build: what CI runs first
```
