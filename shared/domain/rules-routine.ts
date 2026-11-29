/** Daily-routine rules: when to go out, how to protect the people most at risk, air at work. */
import {
  indoorPm25,
  isSensitive,
  outdoorOk,
  percentLess,
  dailyMinutes,
  OPEN_AIR,
} from './impact.js';
import { partSummary } from './context.js';
import {
  atLeast,
  cleanestLabel,
  cleanestSlot,
  hasMember,
  never,
  usualBand,
  type ActionRule,
} from './rule.js';

/** Gap in AQI points that makes moving an outdoor activity worth it. */
const WORTH_MOVING = 25;

export const ROUTINE_RULES: readonly ActionRule[] = [
  {
    id: 'shift-outdoor-time',
    pillar: 'routine',
    slot: cleanestSlot,
    title: 'Move outdoor time to the cleanest hour',
    weight: 9,
    applies: (c) =>
      c.profile.outdoor !== 'none' &&
      c.cleanest !== null &&
      partSummary(c, c.profile.outdoor).averageAqi - c.cleanest.aqi >= WORTH_MOVING,
    safety: never,
    impact: (c) => {
      const usual = partSummary(c, c.profile.outdoor === 'none' ? 'morning' : c.profile.outdoor);
      const best = c.cleanest?.pm25 ?? usual.averagePm25;
      return `PM2.5 ${String(Math.round(best))} µg/m³ at ${cleanestLabel(c)} vs ${String(usual.averagePm25)} in your usual ${usual.part}: about ${String(percentLess(usual.averagePm25, best))}% less inhaled.`;
    },
    why: (c) =>
      `Smog builds up at some hours and thins at others; today the forecast is lowest at ${cleanestLabel(c)}.`,
  },
  {
    id: 'exercise-indoors',
    pillar: 'routine',
    slot: (c) => (c.profile.outdoor === 'none' ? 'all-day' : c.profile.outdoor),
    title: 'Swap outdoor exercise for an indoor session',
    weight: 8,
    applies: (c) => c.profile.outdoor !== 'none' && !outdoorOk(c.profile, usualBand(c)),
    safety: (c) => isSensitive(c.profile) && atLeast(usualBand(c), 'poor'),
    impact: (c) => {
      const outside = Math.round(c.air.reading.pm25);
      const inside = indoorPm25(outside, c.profile.purifier, true);
      return `Indoors with windows shut: about ${String(inside)} µg/m³ PM2.5 instead of ${String(outside)} outside. Hard exercise makes you breathe 2–3 times more air.`;
    },
    why: () =>
      'Exercise pulls fine particles deep into the lungs; doing it indoors keeps the habit without the dose.',
  },
  {
    id: 'kids-play-indoors',
    pillar: 'routine',
    slot: () => 'evening',
    title: 'Keep evening play indoors for the children',
    weight: 10,
    applies: (c) => hasMember(c, 'child') && atLeast(partSummary(c, 'evening').band, 'poor'),
    safety: (c) => atLeast(partSummary(c, 'evening').band, 'very-poor'),
    impact: (c) =>
      `Evening AQI about ${String(partSummary(c, 'evening').averageAqi)} (${partSummary(c, 'evening').band.replace('-', ' ')}). Children breathe more air per kg of body weight than adults.`,
    why: () =>
      'Smog usually thickens after sunset as the air cools and stops mixing, right when children play outside.',
  },
  {
    id: 'senior-walk',
    pillar: 'routine',
    slot: cleanestSlot,
    title: 'Take the elder’s walk indoors or at the cleanest hour',
    weight: 9,
    applies: (c) => hasMember(c, 'senior') && atLeast(partSummary(c, 'morning').band, 'poor'),
    safety: (c) => atLeast(partSummary(c, 'morning').band, 'very-poor'),
    impact: (c) =>
      `Morning AQI about ${String(partSummary(c, 'morning').averageAqi)}; ${cleanestLabel(c)} is the cleanest window today.`,
    why: () =>
      'Early-morning winter air is often the dirtiest of the day, and older hearts and lungs react to it first.',
  },
  {
    id: 'breathing-plan',
    pillar: 'routine',
    slot: () => 'all-day',
    title: 'Keep the reliever inhaler and doctor’s action plan at hand',
    weight: 10,
    applies: (c) => hasMember(c, 'breathing') && atLeast(c.air.band, 'poor'),
    safety: () => true,
    impact: (c) =>
      `AQI ${String(c.air.aqi)} now. Poor air is a common trigger for asthma and COPD flare-ups.`,
    why: () =>
      'Planning for a flare-up on smoggy days is the advice doctors give; this app does not replace it.',
  },
  {
    id: 'n95-mask',
    pillar: 'routine',
    slot: () => 'morning',
    title: 'Wear a well-fitted N95 for time in street air',
    weight: 7,
    applies: (c) =>
      atLeast(c.air.band, 'poor') &&
      (OPEN_AIR.has(c.profile.commute) || hasMember(c, 'outdoor-worker')),
    safety: never,
    impact: (c) =>
      `${String(dailyMinutes(c.profile))} min a day in traffic air. An N95 filters at least 95% of fine particles in lab tests; a good fit matters most.`,
    why: () => 'Cloth and surgical masks leak at the sides; an N95 with a nose clip seals.',
  },
  {
    id: 'office-air',
    pillar: 'routine',
    slot: () => 'morning',
    title: 'At work, keep windows shut and ask for the purifier to run',
    weight: 4,
    applies: (c) =>
      c.profile.commute !== 'home' && c.profile.officeDays > 0 && atLeast(c.air.band, 'poor'),
    safety: never,
    impact: (c) => {
      const open = indoorPm25(Math.round(c.air.reading.pm25), false, false);
      const cleaned = indoorPm25(Math.round(c.air.reading.pm25), true, true);
      return `Estimated PM2.5 in a small office room: ${String(open)} µg/m³ with windows open, ${String(cleaned)} with windows shut and a purifier on.`;
    },
    why: () =>
      'A working day is about 8 hours indoors at the office; the same fixes that work at home work there.',
  },
];
