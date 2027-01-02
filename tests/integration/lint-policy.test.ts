import { ESLint } from 'eslint';
import { format, resolveConfig } from 'prettier';
import tseslint from 'typescript-eslint';
import { expect, test } from 'vitest';

// Probe files do not exist on disk, so only the typed rules are switched off.
const eslint = new ESLint({ overrideConfig: tseslint.configs.disableTypeChecked });
const sourceRule = 'sentinel/source-boundaries';
const withoutSourceRule = new ESLint({
  overrideConfig: [tseslint.configs.disableTypeChecked, { rules: { [sourceRule]: 'off' } }],
});

async function violatedRules(filePath: string, code: string, linter = eslint): Promise<(string | null)[]> {
  const results = await linter.lintText(code, { filePath });
  return results.flatMap(({ messages }) => messages.map(({ ruleId }) => ruleId));
}

const paddingRule = 'padding-line-between-statements';
const paddingProbe = `export function readLabel(value: string): string {
  let result: string;
  try {
    result = value.trim();
  } catch {
    return '';
  }
  return result;
}

export function wrapLabel(value: string): { value: string } {
  const result = {
    value,
  };
  return result;
}
`;

test('adds only the missing runtime return gaps and keeps them after Prettier', async () => {
  const filePath = 'src/nested/layout-probe.ts';
  const prettierOptions = { ...(await resolveConfig(filePath)), filepath: filePath };
  const formatted = await format(paddingProbe, prettierOptions);
  expect(formatted).toBe(paddingProbe);
  expect(await violatedRules(filePath, formatted)).toEqual([paddingRule, paddingRule]);

  const withoutPadding = new ESLint({
    overrideConfig: [tseslint.configs.disableTypeChecked, { rules: { [paddingRule]: 'off' } }],
  });
  expect(await violatedRules(filePath, formatted, withoutPadding)).toEqual([]);

  const layoutFixer = new ESLint({
    fix: true,
    fixTypes: ['layout'],
    overrideConfig: tseslint.configs.disableTypeChecked,
  });
  const [fixed] = await layoutFixer.lintText(formatted, { filePath });
  const expected = paddingProbe
    .replace('  }\n  return result;', '  }\n\n  return result;')
    .replace('  };\n  return result;', '  };\n\n  return result;');
  const fixedCode = fixed?.output ?? formatted;
  expect(fixed?.messages).toEqual([]);
  expect(fixedCode).toBe(expected);

  const reformatted = await format(fixedCode, prettierOptions);
  expect(reformatted).toBe(expected);
  const [repeated] = await layoutFixer.lintText(reformatted, { filePath });
  expect(repeated?.messages).toEqual([]);
  expect(repeated?.output).toBeUndefined();
});

test('allows compact guards and returns outside the two runtime statement pairs', async () => {
  const code = `export function readLabel(value: string): string {
  if (!value) return '';
  const trimmed = value.trim();
  if (trimmed.length > 12) {
    return trimmed.slice(0, 12);
  }
  return trimmed;
}

export function wrapLabel(value: string): string {
  const result = {
    value,
  };
  const copy = result.value;
  return copy;
}

export const simple = (value: string): string => value.trim();
`;
  expect(await violatedRules('src/nested/layout-probe.ts', code)).toEqual([]);
});

test.each(['scripts/ci/layout-probe.ts', 'tests/unit/layout-probe.ts'])(
  'leaves the same missing return gaps alone in %s',
  async (filePath) => {
    expect(await violatedRules(filePath, paddingProbe)).toEqual([]);
  },
);

test.each([
  ['src/probe.ts', "import { readFileSync } from 'node:fs';\nexport const read = readFileSync;\n"],
  ['src/nested/probe.ts', "import { value } from '#src/diagnostics/logger';\nexport const copy = value;\n"],
])('keeps the previous allowances without granting an unnamed owner in %s', async (filePath, code) => {
  expect(await violatedRules(filePath, code)).toEqual([sourceRule]);
  expect(await violatedRules(filePath, code, withoutSourceRule)).toEqual([]);
});

test.each([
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

test('allows the HTTP entry to import its admission implementation', async () => {
  const code =
    "import { createHttpBoundary } from '#src/mcp/http/admission';\nexport const make = createHttpBoundary;\n";
  expect(await violatedRules('src/mcp/http/run-http.ts', code)).toEqual([]);
});

test('allows an explicit edge with a normalized relative JS path', async () => {
  const code = "export { createHttpBoundary } from '././admission.js';\n";
  expect(await violatedRules('src/mcp/http/run-http.ts', code)).toEqual([]);
});

test.each([
  [
    'dispatcher importing the admission callback type',
    'src/mcp/http/dispatch.ts',
    "import type { HttpMcpDispatch } from '#src/mcp/http/admission';\nexport type Dispatch = HttpMcpDispatch;\n",
  ],
  [
    'configuration naming the HTTP settings type',
    'src/configuration/read.ts',
    "export type { HttpConfiguration } from '../mcp/http/settings.ts';\n",
  ],
  [
    'HTTP entry importing dispatch as the forward edge of the cycle fixture',
    'src/mcp/http/run-http.ts',
    "import { createHttpMcp } from '#src/mcp/http/dispatch';\nexport const make = createHttpMcp;\n",
  ],
  [
    'Forms rules importing an engine type',
    'src/forms/rules.ts',
    "import type { FormRule } from '#src/forms/form';\nexport type Rule = FormRule<string, unknown, 'invalid'>;\n",
  ],
  [
    'a type star re-export across the Forms type-only edge',
    'src/forms/rules.ts',
    "export type * from './form.js';\n",
  ],
  [
    'metadata importing its filesystem dependency',
    'src/metadata.ts',
    "export { readFileSync } from 'node:fs';\n",
  ],
])('allows %s', async (_witness, filePath, code) => {
  expect(await violatedRules(filePath, code)).toEqual([]);
});

test('preserves the style diagnostic for an otherwise allowed literal import type', async () => {
  const code = "export type Dispatch = import('#src/mcp/http/admission').HttpMcpDispatch;\n";
  expect(await violatedRules('src/mcp/http/dispatch.ts', code)).toEqual([
    '@typescript-eslint/consistent-type-imports',
  ]);
});

const formsCrossings = [
  ['src/forms/form.ts', '#src/forms/rules'],
  ['src/forms/rules.ts', './private/probe.js'],
  ['src/cli.ts', '#src/forms/form'],
  ['src/bootstrap/run.ts', '#src/forms/rules'],
  ['src/forms/form.ts', '#src/cli'],
  ['src/forms/rules.ts', '#src/bootstrap/run'],
  ['src/mcp/http/admission.ts', '#src/forms/form'],
  ['src/forms/form.ts', '#src/mcp/stdio/run-stdio'],
  ['src/storage/probe.ts', '#src/forms/rules'],
  ['src/forms/rules.ts', '#src/storage/probe'],
] as const;

test.each([
  [
    'bootstrap importing private HTTP dispatch through the production alias',
    'src/bootstrap/run.ts',
    "import { createHttpMcp } from '#src/mcp/http/dispatch';\nexport const make = createHttpMcp;\n",
  ],
  [
    'a relative bootstrap bypass',
    'src/bootstrap/run.ts',
    "export { createHttpMcp } from '../mcp/http/dispatch.js';\n",
  ],
  [
    'a normalized alias bootstrap bypass',
    'src/bootstrap/run.ts',
    "export { createHttpMcp } from '#src/mcp/http/./dispatch';\n",
  ],
  [
    'a package alias capture ending in .js for a different module',
    'src/mcp/http/run-http.ts',
    "export { createHttpBoundary } from '#src/mcp/http/admission.js';\n",
  ],
  [
    'a package alias capture ending in .ts for a different module',
    'src/mcp/http/run-http.ts',
    "export { createHttpBoundary } from '#src/mcp/http/admission.ts';\n",
  ],
  [
    'a nested stdio crossing',
    'src/mcp/stdio/internal/probe.ts',
    "export { createHttpMcp } from '../../http/dispatch.js';\n",
  ],
  [
    'an unlisted nested target in an otherwise allowed owner',
    'src/mcp/http/run-http.ts',
    "export { createHttpBoundary } from '#src/mcp/http/private/admission';\n",
  ],
  [
    'a tooling alias for an otherwise allowed edge',
    'src/mcp/http/run-http.ts',
    "export { createHttpBoundary } from '@/mcp/http/admission.js';\n",
  ],
  [
    'the reverse edge of the HTTP entry/dispatch cycle',
    'src/mcp/http/dispatch.ts',
    "import { serveHttp } from '#src/mcp/http/run-http';\nexport const serve = serveHttp;\n",
  ],
  [
    'a same-rank stdio edge',
    'src/mcp/stdio/events.ts',
    "export { serve } from '#src/mcp/stdio/connection';\n",
  ],
  [
    'a reverse type import',
    'src/mcp/http/admission.ts',
    "import type { createHttpMcp } from '#src/mcp/http/dispatch';\nexport type Dispatch = typeof createHttpMcp;\n",
  ],
  [
    'a private named re-export',
    'src/mcp/http/admission.ts',
    "export { createHttpMcp } from '#src/mcp/http/dispatch';\n",
  ],
  [
    'a private type star re-export',
    'src/mcp/http/admission.ts',
    "export type * from '#src/mcp/http/dispatch';\n",
  ],
  [
    'a reverse literal import type',
    'src/mcp/http/admission.ts',
    "export type Dispatch = typeof import('#src/mcp/http/dispatch').createHttpMcp;\n",
  ],
  [
    'a value import across the Forms type-only edge',
    'src/forms/rules.ts',
    "import { defineForm } from '#src/forms/form';\nexport const define = defineForm;\n",
  ],
  ['a side-effect import across the Forms type-only edge', 'src/forms/rules.ts', "import './form.js';\n"],
  [
    'an inline type specifier that leaves a Forms runtime import',
    'src/forms/rules.ts',
    "import { type FormRule } from '#src/forms/form';\nexport type Rule = FormRule<string, unknown, 'invalid'>;\n",
  ],
  [
    'an inline type specifier that leaves a Forms runtime re-export',
    'src/forms/rules.ts',
    "export { type FormRule } from '#src/forms/form';\n",
  ],
  [
    'dispatch using admission as a runtime dependency',
    'src/mcp/http/dispatch.ts',
    "export { createHttpBoundary } from '#src/mcp/http/admission';\n",
  ],
  [
    'an SDK import in identity',
    'src/metadata.ts',
    "export { McpServer } from '@modelcontextprotocol/server';\n",
  ],
  [
    'an unlisted SDK subpath in an adapter that owns another subpath',
    'src/mcp/stdio/run-stdio.ts',
    "export { EventsExtension } from '@modelcontextprotocol/server/ext/events';\n",
  ],
  ['process ownership in bootstrap', 'src/bootstrap/run.ts', "export { default } from 'node:process';\n"],
  [
    'a SQLite dependency in bootstrap',
    'src/bootstrap/run.ts',
    "export { DatabaseSync } from 'node:sqlite';\n",
  ],
  ...formsCrossings.map(([filePath, specifier]): [string, string, string] => {
    const hashbang = filePath === 'src/cli.ts' ? '#!/usr/bin/env node\n' : '';
    return [
      `Forms boundary crossing from ${filePath} to ${specifier}`,
      filePath,
      `${hashbang}export * from '${specifier}';\n`,
    ];
  }),
])('rejects %s', async (_witness, filePath, code) => {
  const violations = await violatedRules(filePath, code);
  expect(violations).toContain(sourceRule);
  expect(await violatedRules(filePath, code, withoutSourceRule)).toEqual(
    violations.filter((rule) => rule !== sourceRule),
  );
});
