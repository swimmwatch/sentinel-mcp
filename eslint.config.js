import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import vitest from '@vitest/eslint-plugin';
import { defineConfig } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import { flatConfigs as imports } from 'eslint-plugin-import-x';
import jsdoc from 'eslint-plugin-jsdoc';
import node from 'eslint-plugin-n';
import noSecrets from 'eslint-plugin-no-secrets';
import perfectionist from 'eslint-plugin-perfectionist';
import promise from 'eslint-plugin-promise';
import regexp from 'eslint-plugin-regexp';
import sonarjs from 'eslint-plugin-sonarjs';
import tseslint from 'typescript-eslint';
import { compoundConditions } from '#scripts/lint/compound-conditions';
import { sourceBoundaries } from '#scripts/lint/source-boundaries';

const hostExecution =
  'The MCP host must not execute code. Specify the isolation boundary first; see docs/engineering/imports.md.';

export default defineConfig([
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'artifacts/**',
      '.cache/**',
      '.local/**',
      '.vitest/**',
      '.agents/**',
      '.scratch/**',
    ],
  },
  js.configs.recommended,
  regexp.configs['flat/recommended'],
  promise.configs['flat/recommended'],
  node.configs['flat/recommended-module'],
  {
    plugins: {
      'import-x': imports.recommended.plugins['import-x'],
      jsdoc,
      'no-secrets': noSecrets,
      perfectionist,
      sentinel: {
        rules: { 'compound-conditions': compoundConditions, 'source-boundaries': sourceBoundaries },
      },
      sonarjs,
    },
    rules: {
      'sentinel/compound-conditions': 'error',
      'sonarjs/cognitive-complexity': ['error', 20],
      complexity: ['error', 15],
      'max-depth': ['error', 4],
      'max-lines-per-function': ['error', { max: 120, skipBlankLines: true, skipComments: true }],
      eqeqeq: ['error', 'smart'],
      'import-x/no-duplicates': 'error',
      'import-x/no-self-import': 'error',
      'perfectionist/sort-named-exports': ['error', { type: 'natural' }],
      'perfectionist/sort-named-imports': ['error', { type: 'natural' }],
      'promise/no-multiple-resolved': 'error',
      'promise/no-return-in-finally': 'error',
      // TypeScript resolves modules and reports missing ones.
      'n/no-missing-import': 'off',
      'no-secrets/no-secrets': [
        'error',
        {
          ignoreModules: true,
          additionalRegexes: {
            'GitHub token': 'gh[pousr]_[A-Za-z0-9_]{36,255}',
            'Private key block': '-----BEGIN [A-Z ]*PRIVATE KEY-----',
          },
        },
      ],
      'jsdoc/check-param-names': 'error',
      'jsdoc/check-tag-names': 'error',
      'jsdoc/require-description': 'error',
      'jsdoc/require-jsdoc': [
        'error',
        {
          enableFixer: false,
          minLineCount: 35,
          publicOnly: { esm: true, cjs: false, window: false },
          require: { ArrowFunctionExpression: true, ClassDeclaration: true, MethodDefinition: true },
        },
      ],
    },
  },
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommendedTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    files: ['src/**/*.ts'],
    rules: {
      'sentinel/source-boundaries': 'error',
      'no-console': 'error',
      'no-eval': 'error',
      'no-new-func': 'error',
      'no-restricted-properties': [
        'error',
        {
          object: 'process',
          property: 'stdout',
          message: 'Stdout belongs to the protocol transport. Write diagnostics to stderr.',
        },
      ],
      'no-restricted-syntax': ['error', { selector: 'ImportExpression', message: hostExecution }],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?:node:)?(?:child_process|cluster|module|vm|worker_threads)$',
              message: hostExecution,
            },
            {
              regex: '^(?:@tests|#scripts)/|/(?:tests|scripts)/',
              message: 'Runtime code must not depend on tests or development scripts.',
            },
          ],
        },
      ],
      'import-x/no-extraneous-dependencies': ['error', { devDependencies: false }],
    },
  },
  {
    // The pinned rule still marks the 24.15 SQLite module experimental. Keep member checks in the owner and native witnesses.
    files: [
      'src/storage/subscription-database.ts',
      'tests/e2e/package.test.ts',
      'tests/integration/revoke-access.test.ts',
      'tests/integration/subscription-migrations.test.ts',
      'tests/integration/subscription-store.test.ts',
      'tests/integration/test-event-recording.test.ts',
    ],
    rules: { 'n/no-unsupported-features/node-builtins': ['error', { ignores: ['sqlite'] }] },
  },
  {
    // The entry point owns the process: it hands the streams over and enforces the exit.
    files: ['src/cli.ts'],
    rules: {
      'n/hashbang': ['error', { convertPath: { 'src/**/*.ts': [String.raw`^src/(.+)\.ts$`, 'dist/$1.js'] } }],
      'n/no-process-exit': 'off',
      'no-restricted-properties': 'off',
    },
  },
  { files: ['tests/**/*.test.ts'], plugins: { vitest }, rules: vitest.configs.recommended.rules },
  prettier,
  {
    files: ['src/**/*.ts'],
    plugins: { '@stylistic': stylistic },
    rules: {
      '@stylistic/padding-line-between-statements': [
        'error',
        { blankLine: 'always', prev: 'if', next: '*' },
        { blankLine: 'always', prev: '*', next: 'return' },
      ],
    },
  },
]);
