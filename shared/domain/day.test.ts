import { describe, expect, it } from 'vitest';
import { DELHI_AIR } from '../test/fixtures.js';
import {
  cleanestHour,
  clockLabel,
  hourKey,
  hourOf,
  isLaterDay,
  partOf,
  summariseDay,
} from './day.js';

describe('Parts of the day', () => {
  it('reads local hours and names the part of the day they fall in', () => {
    expect(hourOf('2026-11-29T07:15')).toBe(7);
    expect(hourKey('2026-11-29T07:15')).toBe('2026-11-29T07:00');
    expect(partOf('2026-11-29T06:00')).toBe('morning');
    expect(partOf('2026-11-29T12:00')).toBe('afternoon');
    expect(partOf('2026-11-29T21:00')).toBe('evening');
    expect(partOf('2026-11-29T23:00')).toBeNull();
    expect(partOf('2026-11-29T03:00')).toBeNull();
  });

  it('writes 12-hour clock labels', () => {
    expect(
      ['00:00', '07:00', '12:00', '15:00'].map((time) => clockLabel(`2026-11-29T${time}`)),
    ).toEqual(['12 am', '7 am', '12 pm', '3 pm']);
  });

  it('averages the next hours by part of the day, worst band last', () => {
    const parts = summariseDay(DELHI_AIR.hours);
    expect(parts.map(({ part, band, hours }) => [part, band, hours])).toEqual([
      ['morning', 'very-poor', 6],
      ['afternoon', 'moderate', 5],
      ['evening', 'very-poor', 5],
    ]);
    expect(parts[1]?.averageAqi).toBe(168);
  });

  it('finds the cleanest waking hour, or none when no waking hour is known', () => {
    expect(cleanestHour(DELHI_AIR.hours)).toEqual({ time: '2026-11-29T15:00', aqi: 133, pm25: 70 });
    expect(cleanestHour([{ time: '2026-11-29T02:00', aqi: 10, pm25: 5 }])).toBeNull();
    expect(cleanestHour([])).toBeNull();
    expect(summariseDay([])).toEqual([]);
  });

  it('tells when an hour falls on the next day', () => {
    expect(isLaterDay('2026-11-30T15:00', '2026-11-29T19:30')).toBe(true);
    expect(isLaterDay('2026-11-29T21:00', '2026-11-29T19:30')).toBe(false);
  });
});
