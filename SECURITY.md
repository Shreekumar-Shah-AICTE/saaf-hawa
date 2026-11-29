# Security

## Reporting a problem

Please open a private security advisory on this repository (Security → Advisories → Report a vulnerability). Do not open a public issue for a vulnerability.

## What the app does to stay safe

- **Secrets stay on the server.** The model key, the rate-limit salt and the store token are read only by the Vercel functions (`api/air.ts`, `api/ai/[task].ts` → `server/routes/deps.ts`). Nothing is prefixed `VITE_`, so nothing reaches the browser bundle.
- **One request boundary.** Every API request goes through `server/http/handle.ts`: POST only, JSON only, a size cap enforced while the body streams, a same-origin check, then one parse and a strict Zod schema (unknown fields are refused). Routes never read the raw body.
- **Model output is untrusted.** Answers must match a JSON schema and then pass code checks: every pick on the code-built shortlist and used once (`shared/domain/plan.ts`), and no figure the data does not contain (`shared/domain/numbers.ts`). Anything that fails is dropped and the built-in rules answer instead. The browser checks the answer again with the same schemas and guard.
- **Upstream data is untrusted too.** Every Open-Meteo answer is schema-checked with bounded values and lengths (`shared/schemas/upstream.ts`) and fetched with a timeout; failures are typed errors and no reading is made up.
- **Location.** The browser position is asked for only when the user taps "Use my location", kept in memory, refused outside India, and sent only as coordinates. `Permissions-Policy` allows geolocation for this site only.
- **Prompt injection.** User text is sent as fenced JSON data with an instruction to treat it as data. The code checks above decide what is shown, whatever the model writes.
- **Rate limits.** A per-client sliding window and a whole-app daily ceiling, shared by all instances through Upstash Redis. If the store fails or times out, the request is refused (fails closed) and the error is logged. Client IPs are hashed with their own secret salt before use as keys.
- **Headers.** A strict Content-Security-Policy with no `unsafe-inline` or `unsafe-eval`, HSTS, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, COOP, CORP and a Permissions-Policy (`vercel.json`). The browser tests run under the same headers and fail on any CSP violation.
- **Logs.** One JSON line per request with the route, outcome, status, models tried and timing. Never household text, IPs, keys or tokens.
- **Dependencies.** Exact versions, a lockfile, `npm audit` in CI, Dependabot and CodeQL.

## Limits

- Without Upstash settings the limits are counted in each instance's memory. That is fine locally and in previews, but weaker in production, so production should set the Upstash variables.
