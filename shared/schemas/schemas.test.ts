import { describe, expect, it } from 'vitest';
import { DELHI_AIR, DELHI_UPSTREAM, PARENT } from '../test/fixtures.js';
import { AirQuerySchema, AirReportSchema } from './air.js';
import { LIMITS } from './limits.js';
import { PlanInputSchema, PlanOutputSchema } from './plan.js';
import { ProfileSchema } from './profile.js';
import { OpenMeteoAirSchema } from './upstream.js';

const OUTPUT = {
  headline: 'Keep play indoors.',
  picks: [
    { id: 'a-b', why: 'One.' },
    { id: 'c', why: 'Two.' },
    { id: 'd', why: 'Three.' },
  ],
  answer: '',
};

describe('Contracts', () => {
  it('accepts places in India only', () => {
    expect(AirQuerySchema.safeParse({ lat: 28.61, lon: 77.21 }).success).toBe(true);
    expect(AirQuerySchema.safeParse({ lat: 51.5, lon: -0.12 }).success).toBe(false);
    expect(AirQuerySchema.safeParse({ lat: '28', lon: 77 }).success).toBe(false);
    expect(AirQuerySchema.safeParse({ lat: 28.6, lon: 77.2, extra: 1 }).success).toBe(false);
  });

  it('bounds the household: known values, unique members, note length', () => {
    expect(ProfileSchema.safeParse(PARENT).success).toBe(true);
    expect(ProfileSchema.safeParse({ ...PARENT, members: ['child', 'child'] }).success).toBe(false);
    expect(ProfileSchema.safeParse({ ...PARENT, commute: 'rocket' }).success).toBe(false);
    expect(ProfileSchema.safeParse({ ...PARENT, officeDays: 8 }).success).toBe(false);
    expect(
      ProfileSchema.safeParse({ ...PARENT, note: 'x'.repeat(LIMITS.maxNoteLength + 1) }).success,
    ).toBe(false);
  });

  it('checks air reports and the upstream answer before anything reads them', () => {
    expect(AirReportSchema.safeParse(DELHI_AIR).success).toBe(true);
    expect(AirReportSchema.safeParse({ ...DELHI_AIR, aqi: 900 }).success).toBe(false);
    expect(OpenMeteoAirSchema.safeParse(DELHI_UPSTREAM).success).toBe(true);
    const broken = { ...DELHI_UPSTREAM, current: { ...DELHI_UPSTREAM.current, pm2_5: -1 } };
    expect(OpenMeteoAirSchema.safeParse(broken).success).toBe(false);
    expect(PlanInputSchema.safeParse({ profile: PARENT, air: DELHI_AIR }).success).toBe(true);
  });

  it('limits the model’s answer: 3–7 picks, safe ids, bounded text', () => {
    expect(PlanOutputSchema.safeParse(OUTPUT).success).toBe(true);
    expect(PlanOutputSchema.safeParse({ ...OUTPUT, picks: OUTPUT.picks.slice(0, 2) }).success).toBe(
      false,
    );
    const badId = { ...OUTPUT, picks: [...OUTPUT.picks.slice(1), { id: 'DROP TABLE', why: 'x' }] };
    expect(PlanOutputSchema.safeParse(badId).success).toBe(false);
    const long = { ...OUTPUT, headline: 'x'.repeat(LIMITS.maxHeadlineLength + 1) };
    expect(PlanOutputSchema.safeParse(long).success).toBe(false);
  });
});
