/**
 * India's National Air Quality Index (CPCB): each pollutant's concentration maps to a
 * sub-index through fixed breakpoints, and the AQI is the highest sub-index. Pure code, so the
 * number on screen never comes from a model.
 */
import type { Band, Pollutant, Reading } from '../schemas/air.js';
import { BANDS, POLLUTANTS } from '../schemas/air.js';
import { BAND_TOPS, BREAKPOINTS } from './tables.js';

const MAX_AQI = 500;
const UG_PER_MG = 1000;

/** The sub-index of one pollutant, linear inside its band, capped at 500. O(1). */
export function subIndex(pollutant: Pollutant, microgramsPerM3: number): number {
  // CO breakpoints are in mg/m³; readings arrive in µg/m³.
  const value = pollutant === 'co' ? microgramsPerM3 / UG_PER_MG : microgramsPerM3;
  let low = { concentration: 0, index: 0 };
  for (const [concentration, index] of BREAKPOINTS[pollutant]) {
    if (value <= concentration) {
      const share = (value - low.concentration) / (concentration - low.concentration);
      return Math.round(low.index + share * (index - low.index));
    }
    low = { concentration, index };
  }
  return MAX_AQI;
}

/** The band an AQI value falls in. O(1). */
export const bandOf = (aqi: number): Band =>
  BAND_TOPS.find(([, top]) => aqi <= top)?.[0] ?? 'severe';

/** Order of a band from 0 (good) to 5 (severe), for comparisons. O(1). */
export const bandRank = (band: Band): number => BANDS.indexOf(band);

export interface AqiResult {
  readonly aqi: number;
  readonly band: Band;
  readonly dominant: Pollutant;
}

/** AQI of a full reading: the worst sub-index and the pollutant behind it. O(1). */
export function aqiOf(reading: Reading): AqiResult {
  const scored = POLLUTANTS.map((pollutant) => ({
    pollutant,
    index: subIndex(pollutant, reading[pollutant]),
  }));
  const worst = scored.reduce((a, b) => (b.index > a.index ? b : a));
  return { aqi: worst.index, band: bandOf(worst.index), dominant: worst.pollutant };
}

/** AQI from the particle readings alone (used for hourly forecasts). O(1). */
export const particleAqi = (pm25: number, pm10: number): number =>
  Math.max(subIndex('pm25', pm25), subIndex('pm10', pm10));
