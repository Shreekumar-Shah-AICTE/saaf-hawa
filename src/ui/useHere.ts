/**
 * "Use my location": asks the browser for the position once and keeps it only in memory.
 * Points outside India are refused, since the app's advice and AQI scale are India's.
 */
import { useCallback, useState } from 'react';
import { AirQuerySchema, type AirQuery } from '../../shared/schemas/air.js';

export const HERE = 'My location';

export interface Here {
  readonly query: AirQuery | null;
  readonly locating: boolean;
  readonly error: string | null;
  readonly locate: (onFound: () => void) => void;
}

const LOCATE_TIMEOUT_MS = 10_000;

export function useHere(): Here {
  const [query, setQuery] = useState<AirQuery | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const locate = useCallback((onFound: () => void) => {
    setError(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const parsed = AirQuerySchema.safeParse({ lat: coords.latitude, lon: coords.longitude });
        if (!parsed.success) {
          setError('That location is outside India. Please pick a city instead.');
          return;
        }
        setQuery(parsed.data);
        onFound();
      },
      () => {
        setLocating(false);
        setError('Location is not available. Please pick a city instead.');
      },
      { timeout: LOCATE_TIMEOUT_MS, maximumAge: 600_000 },
    );
  }, []);
  return { query, locating, error, locate };
}
