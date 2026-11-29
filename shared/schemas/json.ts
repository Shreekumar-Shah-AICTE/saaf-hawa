/**
 * The one place JSON text becomes data: parse, then validate against a schema. Request bodies,
 * model answers, cached answers and API responses all come through here, so nothing downstream
 * ever holds unchecked JSON.
 */
import type { z } from 'zod';
import { err, ok, type Result } from './result.js';

/** `json`: not JSON at all; `schema`: JSON of the wrong shape. */
export type JsonFailure = 'json' | 'schema';

/** Parses `text` and validates it with `schema`; never throws. O(n) in the text length. */
export function decodeJson<T>(text: string, schema: z.ZodType<T>): Result<T, JsonFailure> {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return err('json');
  }
  const parsed = schema.safeParse(data);
  return parsed.success ? ok(parsed.data) : err('schema');
}
