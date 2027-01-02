import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { expect, test } from 'vitest';

// Probe files do not exist on disk, so only the typed rules are switched off.
const eslint = new ESLint({ overrideConfig: tseslint.configs.disableTypeChecked });

async function violatedRules(filePath: string, code: string): Promise<(string | null)[]> {
  const results = await eslint.lintText(code, { filePath });
  return results.flatMap(({ messages }) => messages.map(({ ruleId }) => ruleId));
}

test.each([
  ['src/probe.ts', "import { readFileSync } from 'node:fs';\nexport const read = readFileSync;\n"],
  ['src/nested/probe.ts', "import { value } from '#src/logger';\nexport const copy = value;\n"],
  ['src/subscription-database.ts', "export { DatabaseSync } from 'node:sqlite';\n"],
  ['src/cli.ts', "#!/usr/bin/env node\nimport process from 'node:process';\nprocess.stdout.end();\n"],
  ['scripts/ci/probe.ts', "import { spawnSync } from 'node:child_process';\nexport const run = spawnSync;\n"],
  [
    'tests/unit/probe.ts',
    "import { value } from '@tests/helpers/workspace.js';\nexport const copy = value;\n",
  ],
])('allows supported imports in %s', async (filePath, code) => {
  expect(await violatedRules(filePath, code)).toEqual([]);
});

test.each([
  ['node:vm', 'no-restricted-imports'],
  ['vm', 'no-restricted-imports'],
  ['node:child_process', 'no-restricted-imports'],
  ['node:cluster', 'no-restricted-imports'],
  ['node:worker_threads', 'no-restricted-imports'],
  ['node:module', 'no-restricted-imports'],
  ['@tests/helpers/workspace.js', 'no-restricted-imports'],
  ['../tests/helpers/workspace.js', 'no-restricted-imports'],
  ['../../scripts/testing/worker-configuration.js', 'no-restricted-imports'],
  ['#scripts/testing/worker-configuration', 'no-restricted-imports'],
  ['prettier', 'import-x/no-extraneous-dependencies'],
  // Installed through ESLint but not declared by this package.
  ['minimatch', 'n/no-extraneous-import'],
])('rejects importing %s from runtime code', async (specifier, rule) => {
  const code = `import { value } from '${specifier}';\nexport const copy = value;\n`;
  expect(await violatedRules('src/nested/probe.ts', code)).toContain(rule);
});

test.each([
  ['src/probe.ts', "export { DatabaseSync } from 'node:sqlite';\n"],
  ['src/subscription-database.ts', "export { Database } from 'node:sqlite';\n"],
])('keeps Node.js built-in compatibility checks outside the precise SQLite exception', async (file, code) => {
  expect(await violatedRules(file, code)).toContain('n/no-unsupported-features/node-builtins');
});

test('keeps the execution ban in the entry point', async () => {
  const code = "import { value } from 'node:child_process';\nexport const copy = value;\n";
  expect(await violatedRules('src/cli.ts', code)).toContain('no-restricted-imports');
});

test.each([
  ['export const run = (code: string): unknown => eval(code);\n', 'no-eval'],
  ['export const run = (code: string): unknown => new Function(code);\n', 'no-new-func'],
  ['export const load = (path: string): Promise<unknown> => import(path);\n', 'no-restricted-syntax'],
  ["import process from 'node:process';\nprocess.stdout.write('noise');\n", 'no-restricted-properties'],
  ["console.error('noise');\n", 'no-console'],
  ['export const ok = (a: boolean): boolean => a && Boolean(String(a));\n', 'sentinel/compound-conditions'],
])('rejects unsafe runtime code: %s', async (code, rule) => {
  expect(await violatedRules('src/probe.ts', code)).toContain(rule);
});
