/**
 * The day ahead from hourly readings: how the air looks each part of the day and the cleanest
 * waking hour for anything outdoors. Pure code over the data source's forecast.
 */
import type { Band, Hour } from '../schemas/air.js';
import { bandOf } from './aqi.js';
import { PART_HOURS } from './tables.js';

/** Length of the `YYYY-MM-DD` date part of a local ISO time. */
const DATE_LENGTH = 10;

/** Index of the hour digits in a local "YYYY-MM-DDTHH:mm" time. */
const HOUR_AT = 11;
const HALF_DAY = 12;

/** "YYYY-MM-DDTHH:00" for the hour containing a local time. O(1). */
export const hourKey = (time: string): string => `${time.slice(0, HOUR_AT + 2)}:00`;

export const PARTS = ['morning', 'afternoon', 'evening'] as const;
export type Part = (typeof PARTS)[number];

export interface PartSummary {
  readonly part: Part;
  readonly averageAqi: number;
  readonly averagePm25: number;
  readonly band: Band;
  readonly hours: number;
}

/** Hour of day (0–23) of a local "YYYY-MM-DDTHH:mm" time. O(1). */
export const hourOf = (time: string): number => Number(time.slice(HOUR_AT, HOUR_AT + 2));

/** Whether a local time falls inside a part of the day. O(1). */
export function partOf(time: string): Part | null {
  const hour = hourOf(time);
  return PARTS.find((part) => hour >= PART_HOURS[part][0] && hour < PART_HOURS[part][1]) ?? null;
}

const mean = (values: readonly number[]): number =>
  Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);

/** One summary per part of the day that the forecast covers. O(n). */
export function summariseDay(hours: readonly Hour[]): readonly PartSummary[] {
  return PARTS.flatMap((part) => {
    const inPart = hours.filter((hour) => partOf(hour.time) === part);
    if (inPart.length === 0) return [];
    const averageAqi = mean(inPart.map((hour) => hour.aqi));
    return [
      {
        part,
        averageAqi,
        averagePm25: mean(inPart.map((hour) => hour.pm25)),
        band: bandOf(averageAqi),
        hours: inPart.length,
      },
    ];
  });
}

/** The waking hour (06:00–21:59) with the lowest AQI; the earliest wins a tie. O(n). */
export function cleanestHour(hours: readonly Hour[]): Hour | null {
  const waking = hours.filter((hour) => partOf(hour.time) !== null);
  if (waking.length === 0) return null;
  return waking.reduce((best, hour) => (hour.aqi < best.aqi ? hour : best));
}

/** "6 pm"-style label for a local time. O(1). */
export function clockLabel(time: string): string {
  const hour = hourOf(time);
  const suffix = hour < HALF_DAY ? 'am' : 'pm';
  const twelve = hour % HALF_DAY === 0 ? HALF_DAY : hour % HALF_DAY;
  return `${String(twelve)} ${suffix}`;
}

/** True when `time` falls on a later calendar day than `reference` (both local ISO). O(1). */
export const isLaterDay = (time: string, reference: string): boolean =>
  time.slice(0, DATE_LENGTH) > reference.slice(0, DATE_LENGTH);
