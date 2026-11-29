import { describe, expect, it } from 'vitest';
import type { AirReport } from '../schemas/air.js';
import type { PlanOutput } from '../schemas/plan.js';
import { COMMUTES, FUELS, MEMBERS, OUTDOOR_TIMES, type Profile } from '../schemas/profile.js';
import { CLEAN_AIR, DELHI_AIR, ELDERS, PARENT, RIDER } from '../test/fixtures.js';
import { ALL_RULES, shortlist, toAction } from './actions.js';
import { cleanestPart, contextOf, partSummary } from './context.js';
import { checkAiPlan, fallbackPlan } from './plan.js';
import { cleanestLabel, PILLARS } from './rule.js';

const SLOTS = ['all-day', 'morning', 'afternoon', 'evening'];

const parent = contextOf(PARENT, DELHI_AIR);
const elders = contextOf(ELDERS, DELHI_AIR);
const rider = contextOf(RIDER, DELHI_AIR);
const ids = (plan: { readonly actions: readonly { readonly id: string }[] }) =>
  plan.actions.map(({ id }) => id);

const picks = (...list: string[]): PlanOutput => ({
  headline: 'Keep evening play indoors today.',
  picks: list.map((id) => ({ id, why: `Because of ${id}.` })),
  answer: 'Yes, with care.',
});

describe('Action catalogue', () => {
  it('has unique ids and covers all three pillars', () => {
    const unique = new Set(ALL_RULES.map(({ id }) => id));
    expect(unique.size).toBe(ALL_RULES.length);
    expect(new Set(ALL_RULES.map(({ pillar }) => pillar))).toEqual(new Set(PILLARS));
  });

  it('puts safety actions first, then by weight', () => {
    const list = shortlist(parent);
    const firstOther = list.findIndex((rule) => !rule.safety(parent));
    expect(list.slice(0, firstOther).every((rule) => rule.safety(parent))).toBe(true);
    expect(list.slice(firstOther).some((rule) => rule.safety(parent))).toBe(false);
  });

  it('writes every action with live numbers from this household, never placeholders', () => {
    for (const context of [parent, elders, rider]) {
      for (const action of fallbackPlan(context).actions) {
        expect(action.title.length).toBeGreaterThan(0);
        expect(action.why.length).toBeGreaterThan(0);
        expect(`${action.why} ${action.impact}`).not.toMatch(/undefined|NaN|null/u);
      }
    }
  });
});

describe('Same city, different households', () => {
  it('gives the Delhi parent and the Delhi grandparents different plans from the same air', () => {
    const parentPlan = ids(fallbackPlan(parent));
    const eldersPlan = ids(fallbackPlan(elders));
    expect(parentPlan).toContain('kids-play-indoors');
    expect(parentPlan).toContain('no-coils-incense');
    expect(eldersPlan).toContain('breathing-plan');
    expect(eldersPlan).toContain('senior-walk');
    expect(eldersPlan).not.toContain('kids-play-indoors');
    expect(parentPlan).not.toEqual(eldersPlan);
  });

  it('moves the child’s evening play to the cleanest hour with the measured difference', () => {
    const shift = fallbackPlan(parent).actions.find(({ id }) => id === 'shift-outdoor-time');
    expect(shift).toMatchObject({ slot: 'afternoon', pillar: 'routine' });
    expect(shift?.impact).toContain('3 pm');
    expect(shift?.impact).toContain('67% less');
  });

  it('prices the commute swap from the household’s own distance', () => {
    const metro = fallbackPlan(rider).actions.find(({ id }) => id === 'metro-bus');
    expect(metro?.impact).toContain('180 km by two-wheeler');
    const carMetro = fallbackPlan(parent).actions.find(({ id }) => id === 'metro-bus');
    expect(carMetro?.impact).toContain('17.4 kg CO₂');
  });

  it('drops smog safety steps on a clean day', () => {
    const clean = shortlist(contextOf(PARENT, CLEAN_AIR)).map(({ id }) => id);
    expect(clean).not.toContain('kids-play-indoors');
    expect(clean).toContain('walk-cycle-short');
  });
});

describe('Built-in plan', () => {
  it('keeps every safety action and fills up with the highest-weighted others', () => {
    const plan = fallbackPlan(elders);
    expect(plan.source).toBe('rules');
    expect(plan.answer).toBeNull();
    expect(plan.actions.slice(0, 3).every(({ safety }) => safety)).toBe(true);
    expect(plan.actions).toHaveLength(6);
    expect(plan.headline).toBe(
      'Delhi: AQI 365 (very poor), mostly PM2.5. 6 steps for your household today.',
    );
  });
});

describe('Checking the model’s picks', () => {
  it('accepts shortlisted picks, keeps the model’s words and puts missing safety steps first', () => {
    const checked = checkAiPlan(parent, picks('shift-outdoor-time', 'metro-bus', 'carpool'));
    expect(checked.ok).toBe(true);
    if (!checked.ok) return;
    expect(ids(checked.value)).toEqual([
      'kids-play-indoors',
      'exercise-indoors',
      'shift-outdoor-time',
      'metro-bus',
      'carpool',
    ]);
    expect(checked.value.actions[2]?.why).toBe('Because of shift-outdoor-time.');
    expect(checked.value).toMatchObject({ source: 'ai', answer: 'Yes, with care.' });
  });

  it('refuses an id that is not on the shortlist, or the same id twice', () => {
    expect(checkAiPlan(parent, picks('kids-play-indoors', 'senior-walk', 'carpool'))).toEqual({
      ok: false,
      error: 'unknown-id',
    });
    expect(checkAiPlan(parent, picks('carpool', 'carpool', 'metro-bus'))).toEqual({
      ok: false,
      error: 'duplicate-id',
    });
  });

  it('turns an empty answer into no answer', () => {
    const checked = checkAiPlan(rider, {
      ...picks('metro-bus', 'n95-mask', 'kitchen-exhaust'),
      answer: '',
    });
    expect(checked.ok && checked.value.answer).toBeNull();
  });
});

const NO_FORECAST: AirReport = { ...DELHI_AIR, hours: [] };
const SEVERE: AirReport = {
  ...DELHI_AIR,
  aqi: 450,
  band: 'severe',
  hours: DELHI_AIR.hours.map((hour) => ({ ...hour, aqi: 450, pm25: 300 })),
};
const DAYS = { DELHI_AIR, CLEAN_AIR, NO_FORECAST, SEVERE };

/** Households across every commute, outdoor habit, member and home setting. */
const HOUSEHOLDS: readonly Profile[] = COMMUTES.flatMap((commute, index) =>
  OUTDOOR_TIMES.map((outdoor, step) => ({
    ...PARENT,
    commute,
    commuteKm: commute === 'home' ? 0 : 2 + index * 4,
    officeDays: commute === 'home' ? 0 : 3 + (step % 3),
    outdoor,
    members: MEMBERS.filter((_, member) => (member + index + step) % 2 === 0),
    purifier: step % 2 === 0,
    busyRoad: index % 2 === 0,
    incense: step % 2 === 1,
    fuel: FUELS[(index + step) % FUELS.length] ?? 'lpg',
  })),
);

describe('Every rule, every household, every kind of day', () => {
  it('writes complete text with real numbers wherever a rule applies', () => {
    const applied = new Set<string>();
    for (const [day, air] of Object.entries(DAYS)) {
      for (const profile of HOUSEHOLDS) {
        const context = contextOf(profile, air);
        for (const rule of ALL_RULES.filter((candidate) => candidate.applies(context))) {
          applied.add(rule.id);
          const action = toAction(rule, context);
          const text = `${action.title} ${action.why} ${action.impact}`;
          expect(text, `${rule.id} on ${day}`).not.toMatch(/undefined|NaN|Infinity|null/u);
          expect(SLOTS).toContain(action.slot);
        }
        expect(fallbackPlan(context).actions.length).toBeGreaterThan(0);
      }
    }
    expect([...applied].sort()).toEqual(ALL_RULES.map(({ id }) => id).sort());
  });

  it('never writes broken text, even for a household a rule does not apply to', () => {
    for (const air of Object.values(DAYS)) {
      for (const profile of HOUSEHOLDS) {
        const context = contextOf(profile, air);
        for (const rule of ALL_RULES) {
          const action = toAction(rule, context);
          expect(`${action.why} ${action.impact}`).not.toMatch(/undefined|NaN|Infinity|null/u);
        }
      }
    }
  });

  it('falls back to the current reading and a plain phrase when there is no forecast', () => {
    const context = contextOf(PARENT, NO_FORECAST);
    expect(partSummary(context, 'evening')).toMatchObject({ averageAqi: 365, hours: 0 });
    expect(cleanestPart(context)).toBe('morning');
    expect(cleanestLabel(context)).toBe('the cleanest hour shown in the forecast');
  });

  it('says "tomorrow" when the cleanest hour falls on the next day', () => {
    const late: AirReport = {
      ...DELHI_AIR,
      observedAt: '2026-11-29T21:00',
      hours: [{ ...DELHI_AIR.hours[0]!, time: '2026-11-30T15:00', aqi: 110 }],
    };
    expect(cleanestLabel(contextOf(PARENT, late))).toBe('3 pm tomorrow (AQI 110)');
  });
});
