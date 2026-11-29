/**
 * Published reference tables, kept apart from the logic that reads them so each value can be
 * checked against its source in one place (sources listed in docs/IMPACT.md).
 */
import type { Band, Pollutant } from '../schemas/air.js';
import type { Part } from './day.js';

/**
 * India's National AQI (CPCB, 2014): for each band Good → Severe, the top concentration and
 * the index value it maps to. µg/m³, except CO in mg/m³. The last row caps the scale.
 */
export const BREAKPOINTS: Readonly<Record<Pollutant, readonly (readonly [number, number])[]>> = {
  pm25: [
    [30, 50],
    [60, 100],
    [90, 200],
    [120, 300],
    [250, 400],
    [380, 500],
  ],
  pm10: [
    [50, 50],
    [100, 100],
    [250, 200],
    [350, 300],
    [430, 400],
    [510, 500],
  ],
  no2: [
    [40, 50],
    [80, 100],
    [180, 200],
    [280, 300],
    [400, 400],
    [500, 500],
  ],
  o3: [
    [50, 50],
    [100, 100],
    [168, 200],
    [208, 300],
    [748, 400],
    [1000, 500],
  ],
  co: [
    [1, 50],
    [2, 100],
    [10, 200],
    [17, 300],
    [34, 400],
    [50, 500],
  ],
  so2: [
    [40, 50],
    [80, 100],
    [380, 200],
    [800, 300],
    [1600, 400],
    [2100, 500],
  ],
};

/** The top index value of each AQI band. */
export const BAND_TOPS: readonly (readonly [Band, number])[] = [
  ['good', 50],
  ['satisfactory', 100],
  ['moderate', 200],
  ['poor', 300],
  ['very-poor', 400],
  ['severe', 500],
];

/** Local hours (inclusive start, exclusive end) of each part of the waking day. */
export const PART_HOURS: Readonly<Record<Part, readonly [number, number]>> = {
  morning: [6, 12],
  afternoon: [12, 17],
  evening: [17, 22],
};
