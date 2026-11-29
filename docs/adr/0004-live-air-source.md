# 4. Open-Meteo (CAMS) for live air, AQI computed in code

- Status: accepted

## Context

The app needs live PM2.5, PM10 and gas readings for any place in India, with a time, and an hourly view of the day ahead to plan morning, afternoon and evening. Options: OpenAQ v3 (station data, API key, uneven coverage and gaps), the CPCB / data.gov.in feed (API key, station-level, irregular updates), WAQI (token, terms limit reuse), and Open-Meteo's Air Quality API (no key, any coordinates, current values and an hourly forecast from the CAMS model).

## Decision

Use Open-Meteo for current values and the next 24 hours at the chosen coordinates (`server/infra/openmeteo.ts`). Every answer is checked against a schema (`shared/schemas/upstream.ts`) before use. India's National AQI is computed in code with the CPCB breakpoints (`shared/domain/aqi.ts`). Readings are cached per place for 15 minutes. If the source fails, the app says so and makes no plan: there is no fallback reading.

## Consequences

- Any city or browser location in India works, with one free source and no key to leak.
- Values are model-based at about 10 km; the UI says so and names the source, the reading time and the fetch time.
- Swapping in a station feed later means one new `AirSource` in `server/infra/`.
