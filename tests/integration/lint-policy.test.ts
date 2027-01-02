import { ESLint } from 'eslint';
import { format, resolveConfig } from 'prettier';
import tseslint from 'typescript-eslint';
import { expect, test } from 'vitest';
import { runtimePaddingOptions } from '#scripts/format-runtime';

// Probe files do not exist on disk, so only the typed rules are switched off.
const eslint = new ESLint({ overrideConfig: tseslint.configs.disableTypeChecked });
const sourceRule = 'sentinel/source-boundaries';
const databaseOwner = 'src/storage/subscription-database.ts';
const withoutSourceRule = new ESLint({
  overrideConfig: [tseslint.configs.disableTypeChecked, { rules: { [sourceRule]: 'off' } }],
});

async function violatedRules(filePath: string, code: string, linter = eslint): Promise<(string | null)[]> {
  const results = await linter.lintText(code, { filePath });
  return results.flatMap(({ messages }) => messages.map(({ ruleId }) => ruleId));
}

const paddingRule = '@stylistic/padding-line-between-statements';
const runtimeLayoutPath = 'src/nested/layout-probe.ts';
const guardChain = `export function readLabel(value: string): string {
  const trimmed = value.trim();
  const marker = trimmed.toLowerCase();
  if (marker === 'unknown') {
    return '';
  } else if (marker === 'short') {
    return '-';
  } else {
    value = trimmed;
  }
  const prefix = value.slice(0, 5);
  const label = prefix.toUpperCase();
  return label;
}
`;

const wrappedCall = `function renderLabel(label: string, options: { maxLength: number }): string {
  return label.slice(0, options.maxLength);
}

export function readPreview(maxLength: number): string {
  return renderLabel('This deliberately long synthetic label shows that Prettier wraps a call without rewriting its arguments.', { maxLength });
}
`;

const spacedChain = guardChain
  .replace('  }\n  const prefix', '  }\n\n  const prefix')
  .replace('  return label;', '\n  return label;');

test('requires a gap after a complete runtime if chain and before a sibling return', async () => {
  expect(await violatedRules(runtimeLayoutPath, guardChain)).toEqual([paddingRule, paddingRule]);

  const withoutPadding = new ESLint({
    overrideConfig: [tseslint.configs.disableTypeChecked, { rules: { [paddingRule]: 'off' } }],
  });
  expect(await violatedRules(runtimeLayoutPath, guardChain, withoutPadding)).toEqual([]);
});

test('formats runtime gaps and call wrapping independently of unrelated lint errors', async () => {
  const prettierOptions = { ...(await resolveConfig(runtimeLayoutPath)), filepath: runtimeLayoutPath };

  const layoutFixer = new ESLint({
    ...runtimePaddingOptions,
    overrideConfig: tseslint.configs.disableTypeChecked,
  });

  const withConsole = (code: string) =>
    code.replace('  const label', '  console.error(prefix);\n  const label');
  const code = `${withConsole(guardChain)}\n${wrappedCall}`;
  const [fixed] = await layoutFixer.lintText(code, { filePath: runtimeLayoutPath });
  expect(fixed?.messages).toEqual([]);
  const fixedCode = fixed?.output ?? code;
  expect(fixedCode).toBe(`${withConsole(spacedChain)}\n${wrappedCall}`);

  const expected = `${withConsole(spacedChain)}
function renderLabel(label: string, options: { maxLength: number }): string {
  return label.slice(0, options.maxLength);
}

export function readPreview(maxLength: number): string {
  return renderLabel(
    'This deliberately long synthetic label shows that Prettier wraps a call without rewriting its arguments.',
    { maxLength },
  );
}
`;
  const formatted = await format(fixedCode, prettierOptions);
  expect(formatted).toBe(expected);
  expect(await violatedRules(runtimeLayoutPath, formatted)).toEqual(['no-console']);

  const [repeated] = await layoutFixer.lintText(formatted, { filePath: runtimeLayoutPath });
  expect(repeated?.messages).toEqual([]);
  expect(repeated?.output).toBeUndefined();
  expect(await format(repeated?.output ?? formatted, prettierOptions)).toBe(expected);
});

test('allows optional gaps before runtime ifs and no gaps against braces', async () => {
  expect(await violatedRules(runtimeLayoutPath, spacedChain)).toEqual([]);
  const optionalGap = spacedChain.replace('  if (marker', '\n  if (marker');
  expect(await violatedRules(runtimeLayoutPath, optionalGap)).toEqual([]);

  const terminalIf = `export function keepLabel(value: string, publish: (label: string) => void): void {
  if (value) {
    publish(value.trim());
    publish(value.toUpperCase());
  }
}
`;
  expect(await violatedRules(runtimeLayoutPath, terminalIf)).toEqual([]);
});

test.each([
  [
    'a compact if',
    `export function preferLabel(result: string): string {
  if (!result) return 'default';
  return result;
}
`,
  ],
  [
    'a try statement',
    `export function readLabel(value: string): string {
  let result: string;
  try {
    result = value.trim();
  } catch {
    return '';
  }
  return result;
}
`,
  ],
  [
    'a multiline declaration',
    `export function wrapLabel(value: string): { value: string } {
  const result = {
    value,
  };
  return result;
}
`,
  ],
])('requires just one gap before a return following %s in runtime code', async (_statement, code) => {
  expect(await violatedRules(runtimeLayoutPath, code)).toEqual([paddingRule]);
  const padded = code.replace('  return result;', '\n  return result;');
  expect(await violatedRules(runtimeLayoutPath, padded)).toEqual([]);
});

test.each(['scripts/ci/layout-probe.ts', 'tests/unit/layout-probe.ts'])(
  'leaves the same missing statement gaps alone in %s',
  async (filePath) => {
    expect(await violatedRules(filePath, guardChain)).toEqual([]);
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
  [databaseOwner, "export { DatabaseSync } from 'node:sqlite';\n"],
  ['tests/integration/revoke-access.test.ts', "export { DatabaseSync } from 'node:sqlite';\n"],
  ['tests/e2e/package.test.ts', "export { DatabaseSync } from 'node:sqlite';\n"],
  ['tests/integration/subscription-store.test.ts', "export { DatabaseSync } from 'node:sqlite';\n"],
  ['tests/integration/test-event-recording.test.ts', "export { DatabaseSync } from 'node:sqlite';\n"],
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
  ['src/storage/probe.ts', "export { DatabaseSync } from 'node:sqlite';\n"],
  ['tests/e2e/probe.ts', "export { DatabaseSync } from 'node:sqlite';\n"],
  ['tests/e2e/package.test.ts', "export { Database } from 'node:sqlite';\n"],
  [databaseOwner, "export { Database } from 'node:sqlite';\n"],
  ['tests/integration/revoke-access.test.ts', "export { Database } from 'node:sqlite';\n"],
  ['tests/integration/subscription-store.test.ts', "export { Database } from 'node:sqlite';\n"],
  ['tests/integration/test-event-recording.test.ts', "export { Database } from 'node:sqlite';\n"],
])('keeps Node.js built-in compatibility checks outside the precise SQLite exception', async (file, code) => {
  expect(await violatedRules(file, code)).toContain('n/no-unsupported-features/node-builtins');
});

test('keeps the execution ban in the entry point', async () => {
  const code = "import { value } from 'node:child_process';\nexport const copy = value;\n";
  expect(await violatedRules('src/cli.ts', code)).toContain('no-restricted-imports');
});

test('keeps the execution ban in the SQLite owner even without the directed rule', async () => {
  const code = "export { spawnSync } from 'node:child_process';\n";
  expect(await violatedRules(databaseOwner, code, withoutSourceRule)).toContain('no-restricted-imports');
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
  [
    'bootstrap importing the concrete database opener for injection',
    'src/bootstrap/run.ts',
    "export { openSubscriptionDatabase } from '#src/storage/subscription-database';\n",
  ],
  [
    'the command importing the dependency-free storage failure contract',
    'src/command/run-command.ts',
    "export { StorageError } from '#src/storage/failure';\n",
  ],
  [
    'the database importing only the shared failure and cleanup contracts',
    databaseOwner,
    "export { StorageError } from '#src/storage/failure';\nexport { CleanupError } from '#src/lifecycle/resources';\n",
  ],
  [
    'the database importing its private numbered migrations',
    databaseOwner,
    "export { migrations } from '#src/storage/subscription-migrations';\n",
  ],
  [
    'configuration importing native path parsing',
    'src/configuration/read.ts',
    "export { isAbsolute } from 'node:path';\n",
  ],
  [
    'bootstrap composing local revocation with the shared scope',
    'src/bootstrap/run.ts',
    "export * from '#src/access/revoke-access';\nexport { withResources } from '#src/lifecycle/resources';\n",
  ],
  [
    'the subscription service owning its Forms declarations',
    'src/subscriptions/service.ts',
    "export { defineForm } from '#src/forms/form';\nexport * from '#src/forms/rules';\n",
  ],
  [
    'the subscription storage adapter using its two type-only boundaries',
    'src/storage/subscription-operations.ts',
    "export type * from '#src/subscriptions/service';\nexport type * from '#src/storage/subscription-database';\n",
  ],
  ...[databaseOwner, 'src/storage/subscription-operations.ts'].map((file): [string, string, string] => [
    `${file} using the canonical stored record decoder`,
    file,
    "export { subscriptionFrom } from '#src/storage/subscription-record';\n",
  ]),
  [
    'the stored record decoder using the private storage error contract',
    'src/storage/subscription-record.ts',
    "export { StorageError } from '#src/storage/failure';\n",
  ],
  [
    'the webhook store adapter using SDK and subscription service types',
    'src/mcp/http/webhook-store.ts',
    "export type * from '#src/subscriptions/service';\nexport type { WebhookSubscriptionStore } from '@modelcontextprotocol/server/ext/events';\n",
  ],
  [
    'bootstrap composing the HTTP application operation and its two adapters',
    'src/bootstrap/run.ts',
    "export { createWebhookStore } from '#src/mcp/http/webhook-store';\nexport { sqliteSubscriptions } from '#src/storage/subscription-operations';\nexport { createSubscriptionService } from '#src/subscriptions/service';\n",
  ],
  [
    'bootstrap composing the Event recorder and its native adapter',
    'src/bootstrap/run.ts',
    "export { createTestEventRecorder } from '#src/events/record-test-event';\nexport { sqliteTestEventRecording } from '#src/storage/test-event-operations';\n",
  ],
  ...['run-http', 'dispatch'].map((file): [string, string, string] => [
    `HTTP ${file} keeping the recording contract type-only`,
    `src/mcp/http/${file}.ts`,
    "export type { TestEventRecorder } from '#src/events/record-test-event';\n",
  ]),
  [
    'HTTP dispatch attaching its private Events module',
    'src/mcp/http/dispatch.ts',
    "export { createHttpEvents } from '#src/mcp/http/events';\n",
  ],
  [
    'HTTP Events registering the shared technical Event name and payload schema',
    'src/mcp/http/events.ts',
    "export { testEventName, testEventPayloadSchema } from '#src/events/test-event';\n",
  ],
  [
    'the Event service using its technical definition',
    'src/events/record-test-event.ts',
    "export { createTestEvent } from '#src/events/test-event';\n",
  ],
  [
    'the technical Event deriving an opaque Event ID',
    'src/events/test-event.ts',
    "export { createHash } from 'node:crypto';\n",
  ],
  [
    'the first-attempt service using the saved-work operation, signer and subscription service type',
    'src/events/first-test-attempt.ts',
    "export { readUnstartedTestEvent } from '#src/events/record-test-event';\nexport { signTestEvent } from '#src/delivery/sign-test-event';\nexport type { SubscriptionService } from '#src/subscriptions/service';\n",
  ],
  [
    'the signing adapter using the technical Event type and native HMAC',
    'src/delivery/sign-test-event.ts',
    "export type { TestEventRecord } from '#src/events/test-event';\nexport { createHmac } from 'node:crypto';\n",
  ],
  [
    'the native adapter implementing the first-attempt port as a type-only edge',
    'src/storage/test-event-operations.ts',
    "export type { FirstTestEventAttemptPort } from '#src/events/first-test-attempt';\n",
  ],
  [
    'the Event storage adapter using its port, scoped owner type, failures and subscription owner checks',
    'src/storage/test-event-operations.ts',
    "export type { TestEventRecordingPort } from '#src/events/record-test-event';\nexport type { openSubscriptionDatabase } from '#src/storage/subscription-database';\nexport { StorageWriteError } from '#src/storage/failure';\nexport { activeSubscriptionGenerations } from '#src/storage/subscription-operations';\nexport { validSubscriptionId } from '#src/subscriptions/service';\n",
  ],
  ...['run-http', 'dispatch'].map((file): [string, string, string] => [
    `HTTP ${file} keeping the webhook store contract type-only`,
    `src/mcp/http/${file}.ts`,
    "export type { WebhookSubscriptionStore } from '@modelcontextprotocol/server/ext/events';\n",
  ]),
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
  [
    'a database import bypassing composition in the command',
    'src/command/run-command.ts',
    "export { openSubscriptionDatabase } from '#src/storage/subscription-database';\n",
  ],
  [
    'a database import bypassing injection in HTTP',
    'src/mcp/http/run-http.ts',
    "export { openSubscriptionDatabase } from '../../storage/subscription-database.js';\n",
  ],
  [
    'bootstrap importing the private migrations bypassing the database owner',
    'src/bootstrap/run.ts',
    "export { migrations } from '#src/storage/subscription-migrations';\n",
  ],
  [
    'a SQLite import beside the exact database owner',
    'src/storage/subscription-migrations.ts',
    "export { DatabaseSync } from 'node:sqlite';\n",
  ],
  [
    'the record decoder accessing the database connection',
    'src/storage/subscription-record.ts',
    "export { openSubscriptionDatabase } from '#src/storage/subscription-database';\n",
  ],
  [
    'the record decoder importing native SQLite',
    'src/storage/subscription-record.ts',
    "export { DatabaseSync } from 'node:sqlite';\n",
  ],
  [
    'the database importing the concrete subscription operations',
    databaseOwner,
    "export { sqliteSubscriptions } from '#src/storage/subscription-operations';\n",
  ],
  [
    'the failure contract importing the database back',
    'src/storage/failure.ts',
    "export type { openSubscriptionDatabase } from '#src/storage/subscription-database';\n",
  ],
  [
    'the database owner importing the unapproved native HTTP module',
    databaseOwner,
    "export { request } from 'node:http';\n",
  ],
  [
    'the subscription service importing its concrete storage adapter',
    'src/subscriptions/service.ts',
    "export * from '#src/storage/subscription-operations';\n",
  ],
  [
    'the storage adapter treating the service as a value dependency',
    'src/storage/subscription-operations.ts',
    "export * from '#src/subscriptions/service';\n",
  ],
  [
    'the shipped dispatcher bypassing bootstrap for the webhook store adapter',
    'src/mcp/http/dispatch.ts',
    "export * from '#src/mcp/http/webhook-store';\n",
  ],
  [
    'bootstrap bypassing HTTP dispatch for its private Events module',
    'src/bootstrap/run.ts',
    "export { createHttpEvents } from '#src/mcp/http/events';\n",
  ],
  [
    'stdio importing the private HTTP Events module',
    'src/mcp/stdio/run-stdio.ts',
    "export { createHttpEvents } from '#src/mcp/http/events';\n",
  ],
  [
    'HTTP Events importing a production webhook dialer',
    'src/mcp/http/events.ts',
    "export { nodeWebhookSender } from '@modelcontextprotocol/server/ext/events/node';\n",
  ],
  [
    'HTTP Events bypassing bootstrap for subscription operations',
    'src/mcp/http/events.ts',
    "export { createSubscriptionService } from '#src/subscriptions/service';\n",
  ],
  [
    'the HTTP dispatcher bypassing composition for local revocation',
    'src/mcp/http/dispatch.ts',
    "export * from '#src/access/revoke-access';\n",
  ],
  [
    'the command bypassing bootstrap for local revocation',
    'src/command/run-command.ts',
    "export * from '#src/access/revoke-access';\n",
  ],
  [
    'the fieldless revocation operation importing concrete SQLite',
    'src/access/revoke-access.ts',
    "export * from '#src/storage/subscription-database';\n",
  ],
  [
    'the fieldless revocation operation importing Forms',
    'src/access/revoke-access.ts',
    "export * from '#src/forms/form';\n",
  ],
  [
    'the Event service importing its concrete native adapter',
    'src/events/record-test-event.ts',
    "export { sqliteTestEventRecording } from '#src/storage/test-event-operations';\n",
  ],
  [
    'the fieldless Event service importing Forms',
    'src/events/record-test-event.ts',
    "export { defineForm } from '#src/forms/form';\n",
  ],
  [
    'the Event service importing the HTTP descriptor instead of the technical Event',
    'src/events/record-test-event.ts',
    "export { createHttpEvents } from '#src/mcp/http/events';\n",
  ],
  [
    'the Event service reaching the subscription owner directly',
    'src/events/record-test-event.ts',
    "export { validSubscriptionId } from '#src/subscriptions/service';\n",
  ],
  [
    'HTTP Events bypassing composition for the local Event service',
    'src/mcp/http/events.ts',
    "export { createTestEventRecorder } from '#src/events/record-test-event';\n",
  ],
  ...['run-http', 'dispatch'].flatMap((file): [string, string, string][] => [
    [
      `HTTP ${file} constructing the Event recorder`,
      `src/mcp/http/${file}.ts`,
      "export { createTestEventRecorder } from '#src/events/record-test-event';\n",
    ],
    [
      `HTTP ${file} reaching the concrete Event storage adapter`,
      `src/mcp/http/${file}.ts`,
      "export type { sqliteTestEventRecording } from '#src/storage/test-event-operations';\n",
    ],
  ]),
  [
    'stdio reaching the HTTP-only technical Event definition',
    'src/mcp/stdio/events.ts',
    "export { testEventName, testEventPayloadSchema } from '#src/events/test-event';\n",
  ],
  [
    'the Event service directly importing the hash primitive owned by the technical Event',
    'src/events/record-test-event.ts',
    "export { createHash } from 'node:crypto';\n",
  ],
  [
    'the Event storage adapter importing the concrete database opener instead of its type',
    'src/storage/test-event-operations.ts',
    "export { openSubscriptionDatabase } from '#src/storage/subscription-database';\n",
  ],
  [
    'the Event storage adapter taking a runtime dependency on the service instead of its port type',
    'src/storage/test-event-operations.ts',
    "export { createTestEventRecorder } from '#src/events/record-test-event';\n",
  ],
  [
    'the Event storage adapter reaching around the subscription selection owner',
    'src/storage/test-event-operations.ts',
    "export { subscriptionFrom } from '#src/storage/subscription-record';\n",
  ],
  [
    'the Event storage adapter opening another SQLite connection',
    'src/storage/test-event-operations.ts',
    "export { DatabaseSync } from 'node:sqlite';\n",
  ],
  [
    'stdio reaching the local Event service',
    'src/mcp/stdio/run-stdio.ts',
    "export { createTestEventRecorder } from '#src/events/record-test-event';\n",
  ],
  [
    'bootstrap binding the fixture-only first attempt',
    'src/bootstrap/run.ts',
    "export { runFirstTestEventAttempt } from '#src/events/first-test-attempt';\n",
  ],
  [
    'the HTTP dispatcher binding the signer',
    'src/mcp/http/dispatch.ts',
    "export { signTestEvent } from '#src/delivery/sign-test-event';\n",
  ],
  [
    'the signing adapter opening a connection',
    'src/delivery/sign-test-event.ts',
    "export { request } from 'node:https';\n",
  ],
  [
    'the first-attempt service constructing a subscription service',
    'src/events/first-test-attempt.ts',
    "export { createSubscriptionService } from '#src/subscriptions/service';\n",
  ],
  [
    'the native adapter reaching the first-attempt implementation instead of its port type',
    'src/storage/test-event-operations.ts',
    "export { runFirstTestEventAttempt } from '#src/events/first-test-attempt';\n",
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
