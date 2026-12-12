import js from '@eslint/js';
import vitest from '@vitest/eslint-plugin';
import { defineConfig } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import { flatConfigs as imports } from 'eslint-plugin-import-x';
import noSecrets from 'eslint-plugin-no-secrets';
import promise from 'eslint-plugin-promise';
import regexp from 'eslint-plugin-regexp';
import tseslint from 'typescript-eslint';

export default defineConfig([
  { ignores: ['dist/**', 'coverage/**', 'artifacts/**', '.vitest/**', '.agents/**', '.scratch/**'] },
  js.configs.recommended,
  regexp.configs['flat/recommended'],
  {
    plugins: { 'no-secrets': noSecrets, promise, 'import-x': imports.recommended.plugins['import-x'] },
    rules: {
      'no-secrets/no-secrets': ['error', { ignoreModules: true }],
      'import-x/no-duplicates': 'error',
      'import-x/no-self-import': 'error',
      'promise/no-return-in-finally': 'error',
      'promise/no-multiple-resolved': 'error',
      eqeqeq: ['error', 'smart'],
      complexity: ['error', 15],
      'max-depth': ['error', 4],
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
      'no-console': 'error',
      'no-restricted-imports': ['error', { patterns: ['@tests/*', '#scripts/*', 'vitest', 'vitest/*'] }],
    },
  },
  { files: ['tests/**/*.test.ts'], plugins: { vitest }, rules: vitest.configs.recommended.rules },
  prettier,
]);
