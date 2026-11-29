import { describe, expect, it } from 'vitest';
import { inventedNumbers, numbersIn } from './numbers.js';

describe('Invented-number check', () => {
  it('finds whole and decimal numbers in text', () => {
    expect(numbersIn('AQI 365, 12.5 km and 3 pm')).toEqual(['365', '12.5', '3']);
    expect(numbersIn('no figures')).toEqual([]);
  });

  it('flags numbers above 10 that are not in the source data', () => {
    const source = JSON.stringify({ aqi: 365, saving: 17.4, km: 12 });
    expect(inventedNumbers(['AQI 365 today; saves 17.4 kg'], source)).toEqual([]);
    expect(inventedNumbers(['Cuts exposure by 80%'], source)).toEqual(['80']);
    expect(inventedNumbers(['Go out at 3 pm for 2 hours'], source)).toEqual([]);
    expect(inventedNumbers(['12.0 km'], source)).toEqual([]);
  });
});
