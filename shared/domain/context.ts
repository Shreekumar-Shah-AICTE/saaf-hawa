/** Everything the action rules read, computed once per plan from the profile and live air. */
import type { AirReport, Hour } from '../schemas/air.js';
import type { Profile } from '../schemas/profile.js';
import { cleanestHour, partOf, summariseDay, type Part, type PartSummary } from './day.js';

export interface PlanContext {
  readonly profile: Profile;
  readonly air: AirReport;
  readonly parts: readonly PartSummary[];
  readonly cleanest: Hour | null;
}

/** Builds the context. O(n) in the forecast hours. */
export function contextOf(profile: Profile, air: AirReport): PlanContext {
  return { profile, air, parts: summariseDay(air.hours), cleanest: cleanestHour(air.hours) };
}

/** The summary of one part of the day, or one built from the current reading if not covered. O(1). */
export function partSummary(context: PlanContext, part: Part): PartSummary {
  return (
    context.parts.find((summary) => summary.part === part) ?? {
      part,
      averageAqi: context.air.aqi,
      averagePm25: Math.round(context.air.reading.pm25),
      band: context.air.band,
      hours: 0,
    }
  );
}

/** The part of the day the cleanest hour falls in (morning if unknown). O(1). */
export const cleanestPart = (context: PlanContext): Part =>
  (context.cleanest === null ? null : partOf(context.cleanest.time)) ?? 'morning';
