import { describe, expect, it, vi } from 'vitest';
import { DELHI_UPSTREAM } from '../../shared/test/fixtures.js';
import { airUrl, openMeteoSource } from './openmeteo.js';

const DELHI = { lat: 28.61394, lon: 77.20902 };

const respond = (body: string, status = 200) =>
  vi.fn<typeof fetch>().mockResolvedValue(new Response(body, { status }));

describe('Open-Meteo air source', () => {
  it('asks for current pollutants and hourly particles in Indian time, rounded to ~100 m', () => {
    const url = new URL(airUrl(DELHI));
    expect(url.origin).toBe('https://air-quality-api.open-meteo.com');
    expect(url.searchParams.get('latitude')).toBe('28.614');
    expect(url.searchParams.get('longitude')).toBe('77.209');
    expect(url.searchParams.get('current')).toContain('pm2_5');
    expect(url.searchParams.get('current')).toContain('carbon_monoxide');
    expect(url.searchParams.get('timezone')).toBe('Asia/Kolkata');
  });

  it('returns the checked answer', async () => {
    const fetcher = respond(JSON.stringify({ ...DELHI_UPSTREAM, generationtime_ms: 0.4 }));
    const result = await openMeteoSource(1_000, fetcher)(DELHI);
    expect(result).toMatchObject({ ok: true, value: { current: { pm2_5: 205 } } });
  });

  it('turns each kind of failure into a typed error', async () => {
    const source = (fetcher: typeof fetch) => openMeteoSource(1_000, fetcher)(DELHI);
    expect(await source(respond('{}', 500))).toEqual({ ok: false, error: 'status' });
    expect(await source(respond('<html>'))).toEqual({ ok: false, error: 'json' });
    expect(await source(respond('{"current":{}}'))).toEqual({ ok: false, error: 'schema' });
    const offline = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('fetch failed'));
    expect(await source(offline)).toEqual({ ok: false, error: 'network' });
  });

  it('gives up after its timeout', async () => {
    const hang = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        }),
    );
    expect(await openMeteoSource(20, hang)(DELHI)).toEqual({ ok: false, error: 'timeout' });
  });
});
