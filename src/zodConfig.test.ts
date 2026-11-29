import { z } from 'zod';
import { describe, expect, it } from 'vitest';

describe('zod config', () => {
  it('turns off the eval-based fast path the CSP would block', async () => {
    await import('./zodConfig.js');
    expect(z.config().jitless).toBe(true);
  });
});
