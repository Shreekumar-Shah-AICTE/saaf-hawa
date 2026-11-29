/** JSON responses with safe headers, and the one error shape the browser understands. */
import type { AiError } from '../../shared/schemas/api.js';

/** HTTP status codes used by the API. */
export const STATUS = {
  ok: 200,
  badRequest: 400,
  forbidden: 403,
  notFound: 404,
  methodNotAllowed: 405,
  tooLarge: 413,
  unsupportedType: 415,
  tooMany: 429,
  badGateway: 502,
  unavailable: 503,
} as const;

const BASE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
} as const;

export type HeaderMap = Readonly<Record<string, string>>;

/** A JSON response that is never cached or sniffed. O(n) in the body size. */
export function json(body: unknown, status: number, headers: HeaderMap = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...BASE_HEADERS, ...headers } });
}

/** An error the browser shows briefly; `fallback` tells it to use its built-in rules. O(1). */
export function fail(
  status: number,
  error: string,
  options: { readonly fallback?: boolean; readonly headers?: HeaderMap } = {},
): Response {
  const body: AiError = { ok: false, error, fallback: options.fallback ?? true };
  return json(body, status, options.headers);
}
