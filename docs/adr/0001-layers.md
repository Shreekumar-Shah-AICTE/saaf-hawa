# 1. One-way layers enforced by lint

- Status: accepted

## Context

Code that mixes transport, storage, model calls and rules is hard to test and review. Folder names alone do not stop a wrong-way import.

## Decision

Eight layers (contracts, domain, infra, http, routes, entry, client, ui) with an allow-list per layer, enforced by `no-restricted-imports` in `eslint.config.js`. The domain is pure and shared by browser and server.

## Consequences

- A wrong-way import fails `npm run lint`, so it fails CI.
- The domain can be tested without mocks and reused for the browser fallback.
- A new feature touches a fixed set of files (see ARCHITECTURE.md).
