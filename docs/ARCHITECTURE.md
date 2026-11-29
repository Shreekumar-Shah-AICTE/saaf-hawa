# Architecture

## Layers

Imports point one way. ESLint (`no-restricted-imports` per folder in `eslint.config.js`) fails the build on a wrong-way import.

| Layer | Folder | May import | Holds |
| --- | --- | --- | --- |
| contracts | `shared/schemas/` | nothing | Zod schemas, limits, timing, `Result`, the one JSON decoder |
| domain | `shared/domain/` | contracts | pure rules: CPCB AQI, day parts, impact maths, the 21-action catalogue, the model-answer guard, the number check, the fallback plan |
| infra | `server/infra/` | contracts | env, config, log, hash, limiter, cache, model calls, the live air source, time |
| http | `server/http/` | contracts, infra | request checks, capped body read, `handle()` boundary, responses |
| routes | `server/routes/` | contracts, domain, infra, http | the air route, the AI route, task registry, prompts, production wiring |
| entry | `api/` | routes | the two Vercel functions (one line of wiring each) |
| client | `src/client/` | contracts | the typed API client (checks every answer) |
| ui | `src/` | contracts, domain, client | React components, state hook, styles |

The domain runs on both sides: the server uses the guard to refuse bad model answers, and the browser uses the same guard and the same fallback rules.

## Two requests per plan

1. `POST /api/air` with coordinates → limiter → 15-minute cache → Open-Meteo (timeout, schema) → AQI in code → air report.
2. `POST /api/ai/plan` with the household and that air report → limiter → 1-hour answer cache → Gemini with the code-built shortlist → schema, guard and number check → picks. The browser checks again and turns the picks into the plan.

## One request

```mermaid
sequenceDiagram
  participant B as Browser (src/client)
  participant H as handle() (server/http)
  participant R as AI route (server/routes)
  participant L as Limiter (Upstash)
  participant M as Gemini
  B->>H: POST /api/ai/plan (household + air report)
  H->>H: method, type, size, origin; capped read; JSON + input schema
  H->>R: validated input
  R->>L: salted client key
  L-->>R: allowed / refused (fails closed)
  R->>R: cache lookup (checked again)
  R->>M: household + shortlist as JSON data, JSON Schema
  M-->>R: JSON text
  R->>R: output schema + shortlist guard + number check (second model if it fails)
  R-->>H: data + model
  H-->>B: output schema again, then 200
  B->>B: schema + guard again; rules if anything failed
```

## Adding a feature

1. Contract: `shared/schemas/<feature>.ts` (input, output, limits).
2. Rules: `shared/domain/<feature>.ts` (pure; the fallback and the guard), with tests.
3. Task: one entry in `server/routes/tasks.ts` and one line in `createAiRoute`.
4. Client: one typed call in `src/client/api.ts`; UI under `src/ui/`.

Decisions are recorded in `docs/adr/`.
