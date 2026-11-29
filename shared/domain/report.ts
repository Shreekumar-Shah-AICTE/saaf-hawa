/**
 * Turns the data source's answer into the app's air report: CPCB AQI for now and for each of
 * the next 24 hours. Readings pass through unchanged; only code derives the indices.
 */
import type { AirReport, Hour } from '../schemas/air.js';
import { LIMITS } from '../schemas/limits.js';
import { OPEN_METEO_SOURCE, type OpenMeteoAir } from '../schemas/upstream.js';
import { aqiOf, particleAqi } from './aqi.js';
import { hourKey } from './day.js';

/** Hourly entries from the current hour on, skipping hours the source left empty. O(n). */
export function nextHours(upstream: OpenMeteoAir): readonly Hour[] {
  const currentHour = hourKey(upstream.current.time);
  const { time, pm2_5: pm25, pm10 } = upstream.hourly;
  return time
    .flatMap((stamp, index) => {
      const fine = pm25[index];
      const coarse = pm10[index];
      if (stamp < currentHour || fine === null || fine === undefined) return [];
      if (coarse === null || coarse === undefined) return [];
      return [{ time: stamp, aqi: particleAqi(fine, coarse), pm25: fine }];
    })
    .slice(0, LIMITS.maxHours);
}

/** The air report for one place. O(n) in the forecast length. */
export function toAirReport(upstream: OpenMeteoAir, fetchedAt: string): AirReport {
  const { current } = upstream;
  const reading = {
    pm25: current.pm2_5,
    pm10: current.pm10,
    no2: current.nitrogen_dioxide,
    o3: current.ozone,
    so2: current.sulphur_dioxide,
    co: current.carbon_monoxide,
  };
  return {
    lat: upstream.latitude,
    lon: upstream.longitude,
    observedAt: current.time,
    fetchedAt,
    source: OPEN_METEO_SOURCE,
    reading,
    ...aqiOf(reading),
    hours: [...nextHours(upstream)],
  };
}
