/** Indoor air rules: purifier use, ventilation timing, cooking, incense, cleaning, plants. */
import type { PlanContext } from './context.js';
import { indoorPm25, percentLess } from './impact.js';
import { atLeast, cleanestLabel, cleanestSlot, never, type ActionRule } from './rule.js';

const outdoorPm = (c: PlanContext): number => Math.round(c.air.reading.pm25);

export const HOME_RULES: readonly ActionRule[] = [
  {
    id: 'purifier-bedroom',
    pillar: 'indoor',
    slot: () => 'evening',
    title: 'Run the purifier on high in the bedroom, door shut',
    weight: 8,
    applies: (c) => c.profile.purifier && atLeast(c.air.band, 'moderate'),
    safety: never,
    impact: (c) => {
      const shut = indoorPm25(outdoorPm(c), false, true);
      const cleaned = indoorPm25(outdoorPm(c), true, true);
      return `Estimated bedroom PM2.5: ${String(shut)} → ${String(cleaned)} µg/m³ (${String(percentLess(shut, cleaned))}% less) for the 8 hours you sleep.`;
    },
    why: () =>
      'A purifier cleans one closed room well; the bedroom is where the family spends the most hours.',
  },
  {
    id: 'fan-filter-box',
    pillar: 'indoor',
    slot: () => 'evening',
    title: 'Build a fan-and-filter box if there is no purifier',
    weight: 7,
    applies: (c) => !c.profile.purifier && atLeast(c.air.band, 'poor'),
    safety: never,
    impact: (c) => {
      const shut = indoorPm25(outdoorPm(c), false, true);
      const cleaned = indoorPm25(outdoorPm(c), true, true);
      return `A box fan with a MERV-13 filter taped on can clean a bedroom about as well as a mid-range purifier: estimated ${String(shut)} → ${String(cleaned)} µg/m³.`;
    },
    why: () => 'It costs a fraction of a purifier and uses parts sold in most Indian cities.',
  },
  {
    id: 'windows-timing',
    pillar: 'indoor',
    slot: cleanestSlot,
    title: 'Keep windows shut; air the home for 10 minutes at the cleanest hour',
    weight: 7,
    applies: (c) => atLeast(c.air.band, 'poor') || c.profile.busyRoad,
    safety: never,
    impact: (c) => {
      const open = indoorPm25(outdoorPm(c), c.profile.purifier, false);
      const shut = indoorPm25(outdoorPm(c), c.profile.purifier, true);
      return `Estimated indoor PM2.5 with windows open ${String(open)} vs shut ${String(shut)} µg/m³. Best time to air out: ${cleanestLabel(c)}.`;
    },
    why: (c) =>
      c.profile.busyRoad
        ? 'A window on a busy road lets in exhaust all day; a short airing at the cleanest hour clears cooking fumes and CO₂.'
        : 'Shut windows keep most of the smog out; a short airing still clears cooking fumes and CO₂.',
  },
  {
    id: 'kitchen-exhaust',
    pillar: 'indoor',
    slot: () => 'evening',
    title: 'Run the chimney or exhaust while cooking and 10 minutes after',
    weight: 5,
    applies: (c) => c.profile.fuel === 'lpg' || c.profile.fuel === 'png',
    safety: never,
    impact: () =>
      'Gas flames give off nitrogen dioxide and frying adds fine particles; venting at the source removes them before they spread.',
    why: () => 'With windows shut for smog, cooking fumes have nowhere else to go.',
  },
  {
    id: 'clean-fuel',
    pillar: 'indoor',
    slot: () => 'all-day',
    title: 'Move cooking from wood or dung to LPG or induction',
    weight: 10,
    applies: (c) => c.profile.fuel === 'biomass',
    safety: () => true,
    impact: () =>
      'Smoke from solid-fuel cooking is one of the largest sources of household air pollution; LPG and induction cut it to a small share.',
    why: () => 'Low-income homes can get an LPG connection under the PM Ujjwala Yojana.',
  },
  {
    id: 'no-coils-incense',
    pillar: 'indoor',
    slot: () => 'evening',
    title: 'Replace mosquito coils and incense with a net or plug-in repellent',
    weight: 8,
    applies: (c) => c.profile.incense,
    safety: never,
    impact: () =>
      'A lab study found one burning mosquito coil gives off as much PM2.5 as 75–137 cigarettes.',
    why: () => 'It is smoke you add indoors on top of the smog that gets in.',
  },
  {
    id: 'wet-mopping',
    pillar: 'indoor',
    slot: () => 'morning',
    title: 'Mop with a damp cloth instead of dry sweeping',
    weight: 4,
    applies: (c) => atLeast(c.air.band, 'moderate'),
    safety: never,
    impact: () =>
      'Dry sweeping throws settled dust and particles back into the air; a damp cloth traps them.',
    why: () => 'Smog particles that get in settle on floors and sills.',
  },
  {
    id: 'plants-honest',
    pillar: 'indoor',
    slot: () => 'all-day',
    title: 'Keep house plants for cheer, not as an air cleaner',
    weight: 2,
    applies: (c) => atLeast(c.air.band, 'moderate'),
    safety: never,
    impact: () =>
      'A review of plant studies (Cummings & Waring, 2019) found it would take 10 to 1,000 plants per square metre to match the air exchange a home already has.',
    why: () =>
      'Plants are often sold as air purifiers; on a smoggy day a shut window and a filter do far more.',
  },
];
