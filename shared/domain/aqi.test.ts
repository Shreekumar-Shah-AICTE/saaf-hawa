import { describe, expect, it } from 'vitest';
import { aqiOf, bandOf, bandRank, particleAqi, subIndex } from './aqi.js';

const CLEAN = { pm25: 10, pm10: 20, no2: 10, o3: 10, so2: 5, co: 300 };

describe('India National AQI (CPCB breakpoints)', () => {
  it('maps band edges of each pollutant to the published index values', () => {
    expect(subIndex('pm25', 30)).toBe(50);
    expect(subIndex('pm25', 60)).toBe(100);
    expect(subIndex('pm25', 90)).toBe(200);
    expect(subIndex('pm25', 250)).toBe(400);
    expect(subIndex('pm10', 100)).toBe(100);
    expect(subIndex('pm10', 350)).toBe(300);
    expect(subIndex('no2', 180)).toBe(200);
    expect(subIndex('o3', 168)).toBe(200);
    expect(subIndex('so2', 800)).toBe(300);
  });

  it('interpolates inside a band and caps above the scale', () => {
    expect(subIndex('pm25', 0)).toBe(0);
    expect(subIndex('pm25', 15)).toBe(25);
    expect(subIndex('pm25', 75)).toBe(150);
    expect(subIndex('pm25', 380)).toBe(500);
    expect(subIndex('pm25', 900)).toBe(500);
  });

  it('reads CO in µg/m³ and applies the mg/m³ breakpoints', () => {
    expect(subIndex('co', 2000)).toBe(100);
    expect(subIndex('co', 10_000)).toBe(200);
  });

  it('names the band of an AQI value at each edge', () => {
    expect([0, 50, 51, 100, 101, 200, 201, 300, 301, 400, 401, 500].map(bandOf)).toEqual([
      'good',
      'good',
      'satisfactory',
      'satisfactory',
      'moderate',
      'moderate',
      'poor',
      'poor',
      'very-poor',
      'very-poor',
      'severe',
      'severe',
    ]);
    expect(bandOf(9999)).toBe('severe');
    expect(bandRank('good')).toBeLessThan(bandRank('severe'));
  });

  it('takes the highest sub-index as the AQI and reports which pollutant set it', () => {
    expect(aqiOf(CLEAN)).toEqual({ aqi: 20, band: 'good', dominant: 'pm10' });
    expect(aqiOf({ ...CLEAN, no2: 300 })).toMatchObject({ dominant: 'no2', band: 'very-poor' });
    expect(aqiOf({ ...CLEAN, pm25: 205, pm10: 320 })).toEqual({
      aqi: 365,
      band: 'very-poor',
      dominant: 'pm25',
    });
  });

  it('gives an hourly particle AQI from PM2.5 and PM10 alone', () => {
    expect(particleAqi(70, 105)).toBe(133);
    expect(particleAqi(10, 400)).toBe(subIndex('pm10', 400));
  });
});
