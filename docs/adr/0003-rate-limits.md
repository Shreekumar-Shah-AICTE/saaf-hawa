# 3. Shared rate limits that fail closed

- Status: accepted

## Context

Serverless instances do not share memory, so in-memory limits can be bypassed by spreading requests across instances. A store outage must not remove the limits.

## Decision

Upstash Redis counts a per-client sliding window and a whole-app daily ceiling for every instance. A store error or timeout refuses the request and is logged. Client IPs are hashed with `RATE_LIMIT_SALT`, a secret used for nothing else. Without Upstash settings (local runs, previews) the same limits are counted in memory.

## Consequences

- Quota use is bounded even under a store outage (the AI is refused, the rules still answer).
- Production needs the Upstash variables; the README says so.
