/** Hashing for rate-limit keys and cache keys (Web Crypto, no dependency). */

const HEX = 16;

/** SHA-256 hex of the parts joined with NUL, so ("ab","c") and ("a","bc") differ. O(n). */
export async function sha256(...parts: readonly string[]): Promise<string> {
  const bytes = new TextEncoder().encode(parts.join('\u0000'));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(HEX).padStart(2, '0')).join('');
}
