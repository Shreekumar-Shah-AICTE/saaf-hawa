import { z } from 'zod';
import { describe, expect, it, vi } from 'vitest';
import { ORIGIN, post } from '../test/fakes.js';
import { clientKey } from './guard.js';
import { handle, type RouteReply } from './handle.js';
import { STATUS, fail } from './respond.js';

interface Out {
  readonly doubled: number;
}

function route(run?: (n: number) => Promise<RouteReply<Out>>) {
  const work = vi.fn(
    run ??
      ((n: number) =>
        Promise.resolve<RouteReply<Out>>({
          ok: true,
          data: { doubled: n * 2 },
          model: 'm',
          outcome: 'ok',
          headers: { 'X-Test': 'yes' },
          detail: { note: 'fine' },
        })),
  );
  const handler = handle({
    input: z.object({ n: z.number() }),
    output: z.object({ doubled: z.number().max(100) }),
    maxBytes: 64,
    run: ({ n }) => work(n),
  });
  return { handler, work };
}

describe('Request boundary', () => {
  it('answers validated input with the checked output and headers', async () => {
    const { handler } = route();
    const handled = await handler(post('/api/x', { n: 4 }));
    expect(handled.response.status).toBe(STATUS.ok);
    expect(handled.response.headers.get('X-Test')).toBe('yes');
    expect(handled.response.headers.get('Cache-Control')).toBe('no-store');
    expect(await handled.response.json()).toEqual({ ok: true, data: { doubled: 8 }, model: 'm' });
    expect(handled).toMatchObject({ outcome: 'ok', detail: { note: 'fine' } });
  });

  it('refuses the wrong method, type, size and origin before reading the body', async () => {
    const { handler, work } = route();
    const get = new Request(`${ORIGIN}/api/x`, { method: 'GET' });
    const cases: [Request, number][] = [
      [get, STATUS.methodNotAllowed],
      [post('/api/x', { n: 1 }, { 'content-type': 'text/plain' }), STATUS.unsupportedType],
      [
        new Request(`${ORIGIN}/api/x`, { method: 'POST', body: new Uint8Array([123, 125]) }),
        STATUS.unsupportedType,
      ],
      [post('/api/x', { n: 1 }, { 'content-length': '999' }), STATUS.tooLarge],
      [post('/api/x', { n: 1 }, { origin: 'https://evil.example' }), STATUS.forbidden],
      [post('/api/x', { n: 1 }, { origin: 'null' }), STATUS.forbidden],
    ];
    for (const [request, status] of cases) {
      const handled = await handler(request);
      expect(handled.response.status).toBe(status);
      expect(handled.outcome).toBe('rejected');
    }
    expect((await handler(get)).response.headers.get('Allow')).toBe('POST');
    const noOrigin = new Request(`${ORIGIN}/api/x`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    });
    expect((await handler(noOrigin)).response.status).toBe(STATUS.forbidden);
    expect(work).not.toHaveBeenCalled();
  });

  it('stops reading a body that grows past the cap without a Content-Length', async () => {
    const { handler } = route();
    const handled = await handler(post('/api/x', JSON.stringify({ n: 1, pad: 'x'.repeat(200) })));
    expect(handled.response.status).toBe(STATUS.tooLarge);
    expect(handled.outcome).toBe('too-large');
  });

  it('names bad JSON and bad shapes, and tells the browser to fall back', async () => {
    const { handler } = route();
    const broken = await handler(post('/api/x', '{"n":'));
    expect(broken.outcome).toBe('input-json');
    expect(await broken.response.json()).toEqual({
      ok: false,
      error: 'Invalid input.',
      fallback: true,
    });
    expect((await handler(post('/api/x', { n: 'one' }))).outcome).toBe('input-schema');
    const empty = new Request(`${ORIGIN}/api/x`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: ORIGIN },
    });
    expect((await handler(empty)).outcome).toBe('input-json');
  });

  it('passes a route refusal through and checks route output', async () => {
    const refusal = route(() =>
      Promise.resolve({
        ok: false,
        response: fail(STATUS.tooMany, 'Slow down.'),
        outcome: 'limited',
      }),
    );
    expect((await refusal.handler(post('/api/x', { n: 1 }))).response.status).toBe(STATUS.tooMany);
    const { handler } = route();
    const tooBig = await handler(post('/api/x', { n: 60 }));
    expect(tooBig.response.status).toBe(STATUS.badGateway);
    expect(tooBig.outcome).toBe('output-schema');
  });

  it('omits detail when the route gives none', async () => {
    const { handler } = route((n) =>
      Promise.resolve({ ok: true, data: { doubled: n }, model: 'm', outcome: 'ok' }),
    );
    expect(await handler(post('/api/x', { n: 1 }))).not.toHaveProperty('detail');
  });
});

describe('Client key', () => {
  it('hashes the platform IP with the salt and never returns the address', async () => {
    const request = (headers: Record<string, string>) => post('/api/x', {}, headers);
    const real = await clientKey(request({ 'x-real-ip': '198.51.100.1' }), 'salt-one');
    expect(real).toMatch(/^[0-9a-f]{32}$/);
    expect(real).not.toContain('198');
    expect(await clientKey(request({ 'x-real-ip': '198.51.100.1' }), 'salt-two')).not.toBe(real);
    const forwarded = new Request(`${ORIGIN}/x`, {
      headers: { 'x-forwarded-for': '198.51.100.1, 10.0.0.1' },
    });
    expect(await clientKey(forwarded, 'salt-one')).toBe(real);
    const none = new Request(`${ORIGIN}/x`);
    expect(await clientKey(none, 'salt-one')).toMatch(/^[0-9a-f]{32}$/);
  });
});
