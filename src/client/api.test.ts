import { describe, expect, it, vi } from 'vitest';
import { aiAnswer, jsonResponse, mockFetch, untilAborted } from '../test/ai.js';
import { DELHI_AIR, PARENT } from '../../shared/test/fixtures.js';
import { askPlan, getAir } from './api.js';

const INPUT = { profile: PARENT, air: DELHI_AIR };
const ANSWER = {
  headline: 'Keep play indoors.',
  picks: [
    { id: 'kids-play-indoors', why: 'One.' },
    { id: 'carpool', why: 'Two.' },
    { id: 'metro-bus', why: 'Three.' },
  ],
  answer: '',
};
const signal = () => new AbortController().signal;

describe('API client', () => {
  it('posts JSON and returns a checked answer', async () => {
    const fetchMock = mockFetch(aiAnswer(ANSWER));
    expect(await askPlan(INPUT, signal())).toEqual({
      ok: true,
      data: ANSWER,
      model: 'gemini-test',
    });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('/api/ai/plan');
    expect(init).toMatchObject({ method: 'POST', body: JSON.stringify(INPUT) });
  });

  it.each([
    [429, 'limited'],
    [503, 'unavailable'],
    [502, 'invalid'],
    [400, 'rejected'],
  ] as const)('turns status %i into %s', async (status, reason) => {
    mockFetch(() => jsonResponse({ ok: false, error: 'x', fallback: true }, status));
    expect(await askPlan(INPUT, signal())).toEqual({ ok: false, reason });
  });

  it('refuses answers of the wrong shape or not JSON', async () => {
    mockFetch(aiAnswer({ headline: 'x', picks: 'a' }));
    expect(await askPlan(INPUT, signal())).toEqual({ ok: false, reason: 'invalid' });
    mockFetch(() => Promise.resolve(new Response('<html>')));
    expect(await askPlan(INPUT, signal())).toEqual({ ok: false, reason: 'invalid' });
  });

  it('tells offline, cancelled and timed-out requests apart', async () => {
    mockFetch(() => Promise.reject(new TypeError('Failed to fetch')));
    expect(await askPlan(INPUT, signal())).toEqual({ ok: false, reason: 'offline' });
    mockFetch(untilAborted);
    const controller = new AbortController();
    const pending = askPlan(INPUT, controller.signal);
    controller.abort();
    expect(await pending).toEqual({ ok: false, reason: 'aborted' });
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort());
    expect(await askPlan(INPUT, signal())).toEqual({ ok: false, reason: 'timeout' });
  });

  it('fetches live air for coordinates and checks the report', async () => {
    const fetchMock = mockFetch(aiAnswer(DELHI_AIR, 'open-meteo'));
    expect(await getAir({ lat: 28.6, lon: 77.2 }, signal())).toEqual({
      ok: true,
      data: DELHI_AIR,
      model: 'open-meteo',
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/air');
    mockFetch(aiAnswer({ ...DELHI_AIR, aqi: -4 }));
    expect(await getAir({ lat: 28.6, lon: 77.2 }, signal())).toEqual({
      ok: false,
      reason: 'invalid',
    });
  });
});
