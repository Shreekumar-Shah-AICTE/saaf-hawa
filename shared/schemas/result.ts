/** Expected failures are values, not exceptions. Every layer returns this shape. */
export type Result<T, E> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

/** Wraps a success value. O(1). */
export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });

/** Wraps an expected failure. O(1). */
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });
