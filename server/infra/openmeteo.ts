/**
 * Live air readings from Open-Meteo's Air Quality API (no key needed). The answer is checked
 * against its schema before anything reads it; any failure is a typed error, never a guess.
 */
import type { AirQuery } from '../../shared/schemas/air.js';
import { decodeJson } from '../../shared/schemas/json.js';
import { err, type Result } from '../../shared/schemas/result.js';
import {
  OPEN_METEO_CURRENT,
  OPEN_METEO_HOURLY,
  OpenMeteoAirSchema,
  type OpenMeteoAir,
} from '../../shared/schemas/upstream.js';

export type UpstreamFailure = 'timeout' | 'network' | 'status' | 'json' | 'schema';

/** Reads one place's current and hourly air; `fetcher` is swapped in tests. */
export type AirSource = (query: AirQuery) => Promise<Result<OpenMeteoAir, UpstreamFailure>>;

const ENDPOINT = 'https://air-quality-api.open-meteo.com/v1/air-quality';
/** Two days, so "the next 24 hours" is covered late in the evening too. */
const FORECAST_DAYS = 2;
const COORD_DIGITS = 3;

/** The request URL for a place: rounded coordinates, Indian local time. O(1). */
export function airUrl(query: AirQuery): string {
  const params = new URLSearchParams({
    latitude: query.lat.toFixed(COORD_DIGITS),
    longitude: query.lon.toFixed(COORD_DIGITS),
    current: OPEN_METEO_CURRENT.join(','),
    hourly: OPEN_METEO_HOURLY.join(','),
    forecast_days: String(FORECAST_DAYS),
    timezone: 'Asia/Kolkata',
  });
  return `${ENDPOINT}?${params.toString()}`;
}

/** The live source with a hard timeout. */
export function openMeteoSource(timeoutMs: number, fetcher: typeof fetch = fetch): AirSource {
  return async (query) => {
    const signal = AbortSignal.timeout(timeoutMs);
    let text: string;
    try {
      const response = await fetcher(airUrl(query), {
        signal,
        headers: { accept: 'application/json' },
      });
      if (!response.ok) return err('status');
      text = await response.text();
    } catch {
      return err(signal.aborted ? 'timeout' : 'network');
    }
    return decodeJson(text, OpenMeteoAirSchema);
  };
}
