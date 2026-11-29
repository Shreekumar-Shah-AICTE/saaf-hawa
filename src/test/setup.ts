import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { aiDown, mockFetch } from './ai.js';

beforeEach(() => {
  // The AI is "down" unless a test says otherwise.
  mockFetch(aiDown);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
