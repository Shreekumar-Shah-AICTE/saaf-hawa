/**
 * The part of Open-Meteo's Air Quality API answer this app reads. Every upstream response is
 * checked against it before use; a missing or out-of-range field fails the whole reading.
 */
import { z } from 'zod';
import { LIMITS } from './limits.js';

const value = z.number().min(0).max(LIMITS.maxConcentration);
const localTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/u);

export const OpenMeteoAirSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  current: z.object({
    time: localTime,
    pm2_5: value,
    pm10: value,
    nitrogen_dioxide: value,
    ozone: value,
    sulphur_dioxide: value,
    carbon_monoxide: value,
  }),
  hourly: z.object({
    time: z.array(localTime).max(LIMITS.maxUpstreamHours),
    pm2_5: z.array(value.nullable()).max(LIMITS.maxUpstreamHours),
    pm10: z.array(value.nullable()).max(LIMITS.maxUpstreamHours),
  }),
});
export type OpenMeteoAir = z.infer<typeof OpenMeteoAirSchema>;

/** The variables requested, in the API's names. */
export const OPEN_METEO_CURRENT = [
  'pm2_5',
  'pm10',
  'nitrogen_dioxide',
  'ozone',
  'sulphur_dioxide',
  'carbon_monoxide',
] as const;
export const OPEN_METEO_HOURLY = ['pm2_5', 'pm10'] as const;
export const OPEN_METEO_SOURCE = 'Open-Meteo Air Quality API (CAMS atmospheric model)';
