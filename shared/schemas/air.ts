/**
 * Contract for live air readings: a location in, pollutant concentrations, the Indian National
 * AQI computed by code, and the next 24 hours out. Every number here comes from the data source
 * or from code (shared/domain/aqi.ts); the model never writes one.
 */
import { z } from 'zod';
import { LIMITS } from './limits.js';

/** India's bounding box with a margin, so a reading can only be asked for inside India. */
export const INDIA_BOUNDS = { minLat: 6, maxLat: 37.5, minLon: 68, maxLon: 97.5 } as const;

export const AirQuerySchema = z.strictObject({
  lat: z.number().min(INDIA_BOUNDS.minLat).max(INDIA_BOUNDS.maxLat),
  lon: z.number().min(INDIA_BOUNDS.minLon).max(INDIA_BOUNDS.maxLon),
});
export type AirQuery = z.infer<typeof AirQuerySchema>;

export const POLLUTANTS = ['pm25', 'pm10', 'no2', 'o3', 'so2', 'co'] as const;
export const PollutantSchema = z.enum(POLLUTANTS);
export type Pollutant = z.infer<typeof PollutantSchema>;

export const BANDS = ['good', 'satisfactory', 'moderate', 'poor', 'very-poor', 'severe'] as const;
export const BandSchema = z.enum(BANDS);
export type Band = z.infer<typeof BandSchema>;

const concentration = z.number().min(0).max(LIMITS.maxConcentration);

/** Concentrations in µg/m³ (CO too; code converts it to mg/m³ for the AQI). */
export const ReadingSchema = z.object({
  pm25: concentration,
  pm10: concentration,
  no2: concentration,
  o3: concentration,
  so2: concentration,
  co: concentration,
});
export type Reading = z.infer<typeof ReadingSchema>;

const aqi = z.int().min(0).max(LIMITS.maxAqi);

export const HourSchema = z.object({
  /** Local time in India, "YYYY-MM-DDTHH:mm". */
  time: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/u),
  aqi,
  pm25: concentration,
});
export type Hour = z.infer<typeof HourSchema>;

export const AirReportSchema = z.object({
  lat: z.number(),
  lon: z.number(),
  observedAt: HourSchema.shape.time,
  fetchedAt: z.iso.datetime(),
  source: z.string().max(LIMITS.maxPlaceLength * 2),
  reading: ReadingSchema,
  aqi,
  band: BandSchema,
  dominant: PollutantSchema,
  hours: z.array(HourSchema).max(LIMITS.maxHours),
});
export type AirReport = z.infer<typeof AirReportSchema>;
