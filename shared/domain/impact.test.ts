import { describe, expect, it } from 'vitest';
import { ELDERS, PARENT, RIDER } from '../test/fixtures.js';
import {
  dailyMinutes,
  indoorPm25,
  isSensitive,
  outdoorOk,
  percentLess,
  round1,
  weeklyCo2,
  weeklyKm,
} from './impact.js';

describe('Impact estimates', () => {
  it('works out the weekly commute distance and its CO₂ for any mode', () => {
    expect(weeklyKm(PARENT)).toBe(120);
    expect(weeklyCo2(PARENT)).toBe(20.4);
    expect(weeklyCo2(PARENT, 'metro')).toBe(3);
    expect(weeklyKm(ELDERS)).toBe(0);
    expect(weeklyCo2(ELDERS)).toBe(0);
  });

  it('estimates minutes a day in traffic air from distance and typical city speed', () => {
    expect(dailyMinutes(RIDER)).toBe(72);
    expect(dailyMinutes(ELDERS)).toBe(0);
  });

  it('uses a lower exertion threshold when a child, senior or asthmatic lives at home', () => {
    expect(isSensitive(PARENT)).toBe(true);
    expect(isSensitive(RIDER)).toBe(false);
    expect(outdoorOk(RIDER, 'moderate')).toBe(true);
    expect(outdoorOk(PARENT, 'moderate')).toBe(false);
    expect(outdoorOk(PARENT, 'satisfactory')).toBe(true);
  });

  it('models indoor PM2.5 with shut windows, open windows and a purifier', () => {
    expect(indoorPm25(205, false, true)).toBe(123);
    expect(indoorPm25(205, false, false)).toBe(156);
    expect(indoorPm25(205, true, true)).toBe(13);
    expect(indoorPm25(0, false, true)).toBe(0);
  });

  it('reports reductions as a whole positive percentage', () => {
    expect(percentLess(214, 70)).toBe(67);
    expect(percentLess(70, 214)).toBe(0);
    expect(percentLess(0, 5)).toBe(0);
    expect(round1(17.44)).toBe(17.4);
  });
});
