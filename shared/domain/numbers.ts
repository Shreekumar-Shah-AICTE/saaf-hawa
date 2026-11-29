/**
 * Keeps the model from inventing figures: every number above `FREE_UP_TO` in its text must
 * already appear in the data it was given. Small counts ("2 minutes", "3 steps") stay free.
 */
const NUMBER = /\d+(?:\.\d+)?/gu;
const FREE_UP_TO = 10;

/** The numbers written in a text, as strings ("12.5", "300"). O(n). */
export const numbersIn = (text: string): readonly string[] => text.match(NUMBER) ?? [];

/** Numbers in `texts` that are above the free limit and absent from `source`. O(n + m). */
export function inventedNumbers(texts: readonly string[], source: string): readonly string[] {
  const known = new Set(numbersIn(source).map((value) => String(Number(value))));
  return texts
    .flatMap(numbersIn)
    .filter((value) => Number(value) > FREE_UP_TO && !known.has(String(Number(value))));
}
