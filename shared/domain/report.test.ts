import { describe, expect, it } from 'vitest';
import { AirReportSchema } from '../schemas/air.js';
import { OPEN_METEO_SOURCE } from '../schemas/upstream.js';
import { DELHI_UPSTREAM, FETCHED_AT } from '../test/fixtures.js';
import { nextHours, toAirReport } from './report.js';

describe('Air report from the data source', () => {
  it('keeps readings as sent, computes the AQI in code and names the source and times', () => {
    const report = toAirReport(DELHI_UPSTREAM, FETCHED_AT);
    expect(AirReportSchema.safeParse(report).success).toBe(true);
    expect(report).toMatchObject({
      lat: 28.625,
      lon: 77.25,
      observedAt: '2026-11-29T07:15',
      fetchedAt: FETCHED_AT,
      source: OPEN_METEO_SOURCE,
      reading: { pm25: 205, pm10: 320, no2: 85, o3: 20, so2: 12, co: 1800 },
      aqi: 365,
      band: 'very-poor',
      dominant: 'pm25',
    });
  });

  it('starts the hours at the current hour and keeps the next 24', () => {
    const hours = nextHours(DELHI_UPSTREAM);
    expect(hours).toHaveLength(24);
    expect(hours[0]?.time).toBe('2026-11-29T07:00');
    expect(hours.at(-1)?.time).toBe('2026-11-30T06:00');
  });

  it('skips hours the source left empty instead of guessing them', () => {
    const gaps = {
      ...DELHI_UPSTREAM,
      hourly: {
        ...DELHI_UPSTREAM.hourly,
        pm2_5: DELHI_UPSTREAM.hourly.pm2_5.map((value, index) => (index === 8 ? null : value)),
        pm10: DELHI_UPSTREAM.hourly.pm10.map((value, index) => (index === 9 ? null : value)),
      },
    };
    const times = nextHours(gaps).map(({ time }) => time);
    expect(times).not.toContain('2026-11-29T08:00');
    expect(times).not.toContain('2026-11-29T09:00');
    expect(times[1]).toBe('2026-11-29T10:00');
  });
});
