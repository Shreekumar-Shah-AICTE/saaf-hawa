/**
 * The numbers behind "why this helps": commute CO₂, time spent in traffic air, and indoor
 * particle levels. Factors are rounded public averages (docs/IMPACT.md lists the sources);
 * results are estimates and the UI labels them so.
 */
import type { Commute, Member, Profile } from '../schemas/profile.js';
import type { Band } from '../schemas/air.js';
import { bandRank } from './aqi.js';

/** kg of CO₂ per passenger-km. */
export const CO2_PER_KM: Readonly<Record<Commute, number>> = {
  car: 0.17,
  'two-wheeler': 0.045,
  auto: 0.07,
  bus: 0.03,
  metro: 0.025,
  'walk-cycle': 0,
  home: 0,
};

/** Typical door-to-door city speed, km/h. */
const SPEED_KMH: Readonly<Record<Commute, number>> = {
  car: 25,
  'two-wheeler': 30,
  auto: 22,
  bus: 18,
  metro: 32,
  'walk-cycle': 12,
  home: 1,
};

/** Modes that put the traveller in street air. */
export const OPEN_AIR: ReadonlySet<Commute> = new Set(['two-wheeler', 'auto', 'walk-cycle', 'bus']);

const MINUTES_PER_HOUR = 60;
const TRIPS_PER_DAY = 2;

/** Weekly commute distance, there and back. O(1). */
export const weeklyKm = (profile: Profile): number =>
  profile.commute === 'home' ? 0 : profile.commuteKm * TRIPS_PER_DAY * profile.officeDays;

/** kg CO₂ a week for the current commute, or for the same distance by another mode. O(1). */
export const weeklyCo2 = (profile: Profile, mode: Commute = profile.commute): number =>
  round1(weeklyKm(profile) * CO2_PER_KM[mode]);

/** Minutes a day in transit. O(1). */
export const dailyMinutes = (profile: Profile): number =>
  profile.commute === 'home'
    ? 0
    : Math.round(
        ((profile.commuteKm * TRIPS_PER_DAY) / SPEED_KMH[profile.commute]) * MINUTES_PER_HOUR,
      );

const TENTHS = 10;

/** Round to one decimal place. O(1). */
export const round1 = (value: number): number => Math.round(value * TENTHS) / TENTHS;

/** Members whose lungs need a lower threshold. */
const SENSITIVE: ReadonlySet<Member> = new Set(['child', 'senior', 'breathing', 'pregnant']);

/** Whether anyone in the home is in a sensitive group. O(m). */
export const isSensitive = (profile: Profile): boolean =>
  profile.members.some((member) => SENSITIVE.has(member));

/** Highest band at which outdoor exertion is still advised for this household. */
export const exertionLimit = (profile: Profile): Band =>
  isSensitive(profile) ? 'satisfactory' : 'moderate';

/** Whether outdoor exercise is advised in this band for this household. O(1). */
export const outdoorOk = (profile: Profile, band: Band): boolean =>
  bandRank(band) <= bandRank(exertionLimit(profile));

/** Air changes an hour through a shut Indian flat's gaps, and with windows open. */
const LEAK_ACH = 0.6;
const OPEN_ACH = 4;
const PENETRATION = 0.8;
const DEPOSITION = 0.2;
/** A mid-range home purifier (CADR 250 m³/h) in a 12 m² bedroom with a 3 m ceiling. */
const PURIFIER_CADR_M3H = 250;
const ROOM_M3 = 36;

/**
 * Steady-state indoor PM2.5 from a single-room mass balance: outdoor air leaks in at
 * `LEAK_ACH` air changes an hour, particles settle at `DEPOSITION`, and a purifier adds its clean
 * air delivery rate over the room volume. O(1).
 */
export function indoorPm25(outdoor: number, purifier: boolean, windowsShut: boolean): number {
  const leak = windowsShut ? LEAK_ACH : OPEN_ACH;
  const cleaning = purifier ? PURIFIER_CADR_M3H / ROOM_M3 : 0;
  return Math.round((PENETRATION * leak * outdoor) / (leak + DEPOSITION + cleaning));
}

/** Percentage change from `from` to `to`, as a positive "less" figure. O(1). */
export const percentLess = (from: number, to: number): number =>
  from <= 0 ? 0 : Math.max(0, Math.round(((from - to) / from) * 100));
