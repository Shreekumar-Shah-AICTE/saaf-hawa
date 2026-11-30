import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { z } from 'zod';

const VercelConfig = z.object({
  headers: z.array(
    z.object({
      source: z.string(),
      headers: z.array(z.object({ key: z.string(), value: z.string() })),
    }),
  ),
});

/** The production headers from vercel.json, so `vite preview` and the browser tests run under the same CSP. */
function productionHeaders(): Record<string, string> {
  const text = readFileSync(new URL('vercel.json', import.meta.url), 'utf8');
  const config = VercelConfig.parse(JSON.parse(text));
  const rule = config.headers.find(({ source }) => source === '/(.*)');
  return Object.fromEntries((rule?.headers ?? []).map(({ key, value }) => [key, value]));
}

export default defineConfig({
  plugins: [react()],
  preview: { headers: productionHeaders() },
  build: {
    target: 'es2022',
    sourcemap: false,
    // Fail loudly if the main bundle grows past what this app needs.
    chunkSizeWarningLimit: 250,
    rolldownOptions: {
      output: {
        // Libraries change less often than the app, so they get their own long-cached files.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'zod', test: /node_modules[\\/]zod[\\/]/ },
          ],
        },
      },
    },
  },
  test: {
    // The JSON report records the real test count quoted in the README.
    reporters: ['default', ['json', { outputFile: 'coverage/test-results.json' }]],
    // src/contrast.test.ts measures the shipped stylesheet, so Vitest loads it instead of stubbing it.
    css: { include: [/styles\.css/u] },
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['shared/**/*.test.ts', 'server/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
          setupFiles: ['src/test/setup.ts'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'json-summary'],
      include: ['src/**/*.{ts,tsx}', 'server/**/*.ts', 'shared/**/*.ts', 'api/**/*.ts'],
      exclude: [
        '**/*.test.{ts,tsx}',
        'src/test/**',
        'server/test/**',
        'shared/test/**',
        'src/main.tsx',
        'src/vite-env.d.ts',
      ],
      thresholds: {
        lines: 100,
        statements: 100,
        functions: 100,
        branches: 99,
        'shared/domain/**/*.ts': { lines: 100, statements: 100, functions: 100, branches: 100 },
      },
    },
  },
});
