/** Checks that run before any input is parsed or any store is touched, and the capped body read. */
import { SERVER_CONFIG } from '../infra/config.js';
import { sha256 } from '../infra/hash.js';
import { STATUS, fail } from './respond.js';

function sameHost(origin: string, url: string): boolean {
  try {
    return new URL(origin).host === new URL(url).host;
  } catch {
    return false;
  }
}

/** The first failing check as a response, or null when the request may go on. O(1). */
export function checkRequest(request: Request, maxBytes: number): Response | null {
  if (request.method !== 'POST') {
    return fail(STATUS.methodNotAllowed, 'Use POST.', {
      fallback: false,
      headers: { Allow: 'POST' },
    });
  }
  const type = request.headers.get('content-type') ?? '';
  if (!type.toLowerCase().startsWith('application/json')) {
    return fail(STATUS.unsupportedType, 'Send JSON.', { fallback: false });
  }
  if (Number(request.headers.get('content-length') ?? '0') > maxBytes) {
    return fail(STATUS.tooLarge, 'Request too large.', { fallback: false });
  }
  const origin = request.headers.get('origin');
  if (origin === null || !sameHost(origin, request.url)) {
    return fail(STATUS.forbidden, 'Cross-site requests are not allowed.', { fallback: false });
  }
  return null;
}

/**
 * The body as text, read as a stream that stops as soon as it passes `maxBytes`, so a missing
 * or false Content-Length cannot make the function buffer a huge body. Null when too large. O(n).
 */
export async function readCapped(request: Request, maxBytes: number): Promise<string | null> {
  if (request.body === null) return '';
  const reader: ReadableStreamDefaultReader<Uint8Array> = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    size += part.value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(part.value, { stream: true });
  }
  return text + decoder.decode();
}

/**
 * A salted hash of the client IP, so the limiter never stores raw addresses. On Vercel both
 * headers are set by the platform's edge, not by the caller. O(1).
 */
export async function clientKey(request: Request, salt: string): Promise<string> {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const ip = request.headers.get('x-real-ip') ?? forwarded ?? 'unknown';
  return (await sha256(salt, ip)).slice(0, SERVER_CONFIG.clientKeyLength);
}
