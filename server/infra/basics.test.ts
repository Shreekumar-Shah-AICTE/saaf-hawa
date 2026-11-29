import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AI_TIMING } from '../../shared/schemas/timing.js';
import { SERVER_CONFIG } from './config.js';
import { sha256 } from './hash.js';
import { errorFields, stdoutLogger } from './log.js';
import { within } from './time.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Time budget', () => {
  it('gives up in order: models, server, browser, platform', () => {
    const { timing } = SERVER_CONFIG;
    expect(timing.minAttemptMs).toBeLessThan(timing.modelTimeoutMs);
    expect(timing.modelTimeoutMs).toBeLessThan(timing.serverBudgetMs - timing.storeTimeoutMs);
    expect(AI_TIMING.serverBudgetMs).toBeLessThan(AI_TIMING.clientTimeoutMs);
    expect(AI_TIMING.clientTimeoutMs).toBeLessThan(AI_TIMING.functionMaxDurationS * 1000);
  });

  it('matches the function limit in vercel.json', () => {
    const text = readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8');
    const config = z
      .object({ functions: z.record(z.string(), z.object({ maxDuration: z.number() })) })
      .parse(JSON.parse(text));
    expect(config.functions['api/ai/[task].ts']?.maxDuration).toBe(AI_TIMING.functionMaxDurationS);
  });

  it('resolves with the work, or the fallback on failure or delay', async () => {
    expect(await within(Promise.resolve('done'), 50, 'late')).toBe('done');
    expect(await within(Promise.reject(new Error('x')), 50, 'late')).toBe('late');
    expect(await within(new Promise<string>(() => undefined), 5, 'late')).toBe('late');
  });
});

describe('Hash and log', () => {
  it('hashes joined parts so that the split matters', async () => {
    expect(await sha256('ab', 'c')).not.toBe(await sha256('a', 'bc'));
    expect(await sha256('x')).toMatch(/^[0-9a-f]{64}$/);
  });

  it('writes one JSON line per event with only the given fields', () => {
    const write = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    stdoutLogger.info('ai-request', { status: 200 });
    stdoutLogger.warn('cache-read-error');
    const lines = write.mock.calls.map(
      ([text]) => JSON.parse(String(text)) as Record<string, unknown>,
    );
    expect(lines[0]).toMatchObject({ level: 'info', event: 'ai-request', status: 200 });
    expect(lines[1]).toMatchObject({ level: 'warn', event: 'cache-read-error' });
  });

  it('logs an error by name and a short message only', () => {
    expect(errorFields(new TypeError('x'.repeat(500)))['error']).toHaveLength(
      'TypeError: '.length + 160,
    );
    expect(errorFields('text')).toEqual({ error: 'non-error value thrown' });
  });
});
