/** Low-emission swaps: each one with the CO₂ it saves for this household's own commute. */
import type { Commute } from '../schemas/profile.js';
import type { PlanContext } from './context.js';
import { CO2_PER_KM, dailyMinutes, round1, weeklyCo2, weeklyKm } from './impact.js';
import { atLeast, never, type ActionRule } from './rule.js';

/** Office days a week from which one more day at home is a real option. */
const MANY_OFFICE_DAYS = 3;

/** Modes with a clean-enough shared or zero-emission alternative. */
const PRIVATE: ReadonlySet<Commute> = new Set(['car', 'two-wheeler', 'auto']);
/** Riders who share a car in a carpool, driver included. */
const CARPOOL_SIZE = 3;
/** A typical errand trip there and back, km. */
const ERRAND_KM = 6;
/** Distance worth walking or cycling, km. */
const SHORT_TRIP_KM = 3;

const saved = (c: PlanContext, mode: Commute): number =>
  round1(weeklyCo2(c.profile) - weeklyCo2(c.profile, mode));

const commutes = (c: PlanContext): boolean =>
  c.profile.commute !== 'home' && c.profile.officeDays > 0 && c.profile.commuteKm > 0;

export const SWITCH_RULES: readonly ActionRule[] = [
  {
    id: 'metro-bus',
    pillar: 'switch',
    slot: () => 'morning',
    title: 'Take the metro or bus for the office commute',
    weight: 8,
    applies: (c) =>
      commutes(c) && PRIVATE.has(c.profile.commute) && c.profile.commuteKm > SHORT_TRIP_KM,
    safety: never,
    impact: (c) =>
      `Saves about ${String(saved(c, 'metro'))} kg CO₂ a week on your ${String(weeklyKm(c.profile))} km by ${c.profile.commute}, and keeps one more engine off smoggy roads.`,
    why: () =>
      'Vehicle exhaust is one of the biggest sources of winter smog in Indian cities, and a full train or bus spreads it over many riders.',
  },
  {
    id: 'carpool',
    pillar: 'switch',
    slot: () => 'morning',
    title: 'Share the car with two colleagues',
    weight: 7,
    applies: (c) => commutes(c) && c.profile.commute === 'car',
    safety: never,
    impact: (c) =>
      `Your share drops from ${String(weeklyCo2(c.profile))} to ${String(round1(weeklyCo2(c.profile) / CARPOOL_SIZE))} kg CO₂ a week.`,
    why: () => 'Same trip, a third of the cars.',
  },
  {
    id: 'work-from-home-day',
    pillar: 'switch',
    slot: () => 'morning',
    title: 'Work from home one more day on the worst air days',
    weight: 6,
    applies: (c) =>
      commutes(c) && c.profile.officeDays >= MANY_OFFICE_DAYS && atLeast(c.air.band, 'very-poor'),
    safety: never,
    impact: (c) =>
      `One day at home saves ${String(round1(c.profile.commuteKm * 2 * CO2_PER_KM[c.profile.commute]))} kg CO₂ and ${String(dailyMinutes(c.profile))} min in traffic air.`,
    why: () => 'GRAP stage III and IV advisories in Delhi-NCR ask offices to do the same.',
  },
  {
    id: 'walk-cycle-short',
    pillar: 'switch',
    slot: () => 'afternoon',
    title: 'Walk or cycle trips under 3 km at the cleanest hour',
    weight: 5,
    applies: (c) => PRIVATE.has(c.profile.commute) && !atLeast(c.air.band, 'very-poor'),
    safety: never,
    impact: (c) =>
      `Each 3 km trip not driven saves about ${String(round1(SHORT_TRIP_KM * 2 * CO2_PER_KM[c.profile.commute]))} kg CO₂ there and back.`,
    why: () => 'Short trips are where engines run coldest and pollute most per km.',
  },
  {
    id: 'combine-errands',
    pillar: 'switch',
    slot: () => 'afternoon',
    title: 'Combine errands into one trip',
    weight: 4,
    applies: (c) => PRIVATE.has(c.profile.commute) || c.profile.commute === 'home',
    safety: never,
    impact: (c) => {
      const mode = c.profile.commute === 'home' ? 'car' : c.profile.commute;
      return `Each errand trip skipped saves about ${String(round1(ERRAND_KM * CO2_PER_KM[mode]))} kg CO₂ and a stretch of street air.`;
    },
    why: () =>
      'One planned loop instead of three short drives means less exhaust and less exposure.',
  },
  {
    id: 'no-burning',
    pillar: 'switch',
    slot: () => 'all-day',
    title: 'Never burn leaves or waste; report fires on the CPCB Sameer app',
    weight: 3,
    applies: (c) => atLeast(c.air.band, 'poor'),
    safety: never,
    impact: () =>
      'Open burning releases smoke at street level, where people breathe it; reports go to the local pollution board.',
    why: () => 'Community action: one reported fire protects the whole street.',
  },
];
