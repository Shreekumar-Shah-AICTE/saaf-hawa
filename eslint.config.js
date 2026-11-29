// Lint is part of the quality bar: strict type-aware rules, small functions and files, no magic
// numbers outside config, accessible JSX, and the layer rules of docs/ARCHITECTURE.md. Zero warnings.
import js from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const TESTS = ['**/*.test.ts', '**/*.test.tsx'];
const SERVER_ONLY = ['@upstash/*', '@google/genai', 'node:*'];

/**
 * One layer: its files may not import the listed folders or packages. Imports point one way:
 * contracts ← domain ← (infra, http) ← routes ← entry; the browser uses contracts, domain and client.
 */
function layer(files, folders, packages = [], ignores = []) {
  const patterns = folders.map((folder) => ({
    group: [`**/${folder}/**`],
    message: `This layer may not import ${folder}/ (see docs/ARCHITECTURE.md).`,
  }));
  if (packages.length > 0) {
    patterns.push({ group: packages, message: 'Server-only package outside the server layers.' });
  }
  return {
    files,
    ignores: [...TESTS, ...ignores],
    rules: { 'no-restricted-imports': ['error', { patterns }] },
  };
}

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'playwright-report', 'test-results', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.json', './tsconfig.app.json', './tsconfig.tools.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      complexity: ['error', 8],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { ignoreRestSiblings: true, argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'max-depth': ['error', 3],
      'max-lines': ['error', { max: 250, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 50, skipBlankLines: true, skipComments: true }],
      'max-params': ['error', 4],
      eqeqeq: 'error',
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-magic-numbers': 'off',
      '@typescript-eslint/no-magic-numbers': [
        'error',
        {
          ignore: [0, 1, -1, 2, 100],
          ignoreArrayIndexes: true,
          ignoreDefaultValues: true,
          ignoreEnums: true,
          ignoreNumericLiteralTypes: true,
          ignoreReadonlyClassProperties: true,
          ignoreTypeIndexes: true,
          detectObjects: false,
        },
      ],
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: false }],
    },
  },
  { files: ['**/*.tsx'], ...jsxA11y.flatConfigs.strict },
  reactHooks.configs.flat['recommended-latest'],
  layer(['shared/schemas/**'], ['domain', 'server', 'src', 'api'], [...SERVER_ONLY, 'react']),
  layer(['shared/domain/**'], ['server', 'src', 'api'], [...SERVER_ONLY, 'react', 'zod']),
  layer(['server/infra/**'], ['domain', 'http', 'routes', 'src', 'api']),
  layer(['server/http/**'], ['domain', 'routes', 'src', 'api']),
  layer(['server/routes/**'], ['src', 'api']),
  layer(['api/**'], ['infra', 'domain', 'schemas', 'src']),
  layer(['src/client/**'], ['domain', 'ui', 'server', 'api'], [...SERVER_ONLY, 'react']),
  layer(['src/**'], ['server', 'api'], SERVER_ONLY, ['src/client/**']),
  {
    // Tests, named limits and tool configs may use literal numbers and run long.
    files: [
      ...TESTS,
      'e2e/**',
      'src/test/**',
      'server/test/**',
      'shared/test/**',
      'server/infra/config.ts',
      'shared/schemas/limits.ts',
      'shared/schemas/timing.ts',
      'shared/domain/tables.ts',
      '*.config.ts',
      '*.config.js',
    ],
    rules: {
      '@typescript-eslint/no-magic-numbers': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
      'max-lines-per-function': 'off',
      'max-lines': 'off',
    },
  },
  { files: ['**/*.js'], ...tseslint.configs.disableTypeChecked },
);
