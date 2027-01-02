import type { Rule } from 'eslint';
import { posix, relative } from 'node:path';

type Edge = 'type' | 'value';
type Edges = Readonly<Record<string, Edge>>;

interface Role {
  readonly rank: number;
  readonly local?: Edges;
  readonly external?: Edges;
}

interface Target {
  readonly kind: 'local' | 'tooling' | 'external';
  readonly path: string;
}

// Every local edge needs both a name and a lower rank. A value edge also permits type references.
const roles = new Map<string, Role>([
  [
    'src/cli',
    { rank: 7, local: { 'src/command/run-command': 'value' }, external: { 'node:process': 'value' } },
  ],
  [
    'src/command/run-command',
    {
      rank: 6,
      local: {
        'src/bootstrap/run': 'value',
        'src/configuration/read': 'value',
        'src/diagnostics/logger': 'value',
        'src/lifecycle/resources': 'value',
        'src/metadata': 'value',
        'src/storage/failure': 'value',
      },
      external: { 'node:stream': 'type', 'node:util': 'value' },
    },
  ],
  [
    'src/bootstrap/run',
    {
      rank: 5,
      local: {
        'src/access/revoke-access': 'value',
        'src/diagnostics/logger': 'type',
        'src/events/record-test-event': 'value',
        'src/lifecycle/resources': 'value',
        'src/mcp/http/run-http': 'value',
        'src/mcp/http/settings': 'type',
        'src/mcp/http/webhook-store': 'value',
        'src/mcp/stdio/run-stdio': 'value',
        'src/storage/subscription-database': 'value',
        'src/storage/subscription-operations': 'value',
        'src/storage/test-event-operations': 'value',
        'src/subscriptions/service': 'value',
      },
    },
  ],
  [
    'src/mcp/http/run-http',
    {
      rank: 3,
      local: {
        'src/diagnostics/logger': 'type',
        'src/events/record-test-event': 'type',
        'src/lifecycle/resources': 'value',
        'src/mcp/http/admission': 'value',
        'src/mcp/http/dispatch': 'value',
        'src/mcp/http/settings': 'type',
      },
      external: {
        '@modelcontextprotocol/server/ext/events': 'type',
        'node:events': 'value',
        'node:http': 'value',
      },
    },
  ],
  [
    'src/mcp/http/webhook-store',
    {
      rank: 3,
      local: { 'src/subscriptions/service': 'type' },
      external: { '@modelcontextprotocol/server/ext/events': 'type' },
    },
  ],
  [
    'src/mcp/stdio/run-stdio',
    {
      rank: 3,
      local: {
        'src/diagnostics/logger': 'type',
        'src/mcp/stdio/connection': 'value',
        'src/mcp/stdio/events': 'value',
      },
      external: { '@modelcontextprotocol/server/stdio': 'value', 'node:stream': 'type' },
    },
  ],
  [
    'src/mcp/http/dispatch',
    {
      rank: 2,
      local: {
        'src/diagnostics/logger': 'type',
        'src/events/record-test-event': 'type',
        'src/lifecycle/resources': 'type',
        'src/mcp/http/admission': 'type',
        'src/mcp/http/events': 'value',
        'src/mcp/http/settings': 'type',
        'src/metadata': 'value',
      },
      external: {
        '@modelcontextprotocol/node': 'value',
        '@modelcontextprotocol/server': 'value',
        '@modelcontextprotocol/server/ext/events': 'type',
        jose: 'value',
        'node:http': 'type',
      },
    },
  ],
  [
    'src/mcp/http/events',
    {
      rank: 1,
      local: { 'src/events/test-event': 'value' },
      external: {
        '@modelcontextprotocol/server': 'value',
        '@modelcontextprotocol/server/ext/events': 'value',
      },
    },
  ],
  [
    'src/configuration/read',
    {
      rank: 1,
      local: { 'src/diagnostics/logger': 'value', 'src/mcp/http/settings': 'type' },
      external: { 'node:path': 'value' },
    },
  ],
  [
    'src/delivery/sign-test-event',
    { rank: 1, local: { 'src/events/test-event': 'type' }, external: { 'node:crypto': 'value' } },
  ],
  [
    'src/events/first-test-attempt',
    {
      rank: 3,
      local: {
        'src/delivery/sign-test-event': 'value',
        'src/events/record-test-event': 'value',
        'src/subscriptions/service': 'type',
      },
    },
  ],
  ['src/events/record-test-event', { rank: 1, local: { 'src/events/test-event': 'value' } }],
  ['src/events/test-event', { rank: 0, external: { 'node:crypto': 'value' } }],
  ['src/forms/rules', { rank: 1, local: { 'src/forms/form': 'type' } }],
  [
    'src/mcp/http/admission',
    {
      rank: 1,
      local: { 'src/mcp/http/settings': 'type' },
      external: { '@modelcontextprotocol/server': 'value', 'node:http': 'type' },
    },
  ],
  [
    'src/mcp/stdio/connection',
    {
      rank: 1,
      local: {
        'src/diagnostics/logger': 'type',
        'src/lifecycle/resources': 'value',
        'src/metadata': 'value',
      },
      external: {
        '@modelcontextprotocol/server': 'value',
        '@modelcontextprotocol/server/ext/events': 'type',
        '@modelcontextprotocol/server/stdio': 'value',
      },
    },
  ],
  [
    'src/mcp/stdio/events',
    {
      rank: 1,
      local: { 'src/diagnostics/logger': 'type' },
      external: { '@modelcontextprotocol/server/ext/events': 'value' },
    },
  ],
  [
    'src/storage/subscription-operations',
    {
      rank: 3,
      local: {
        'src/storage/failure': 'value',
        'src/storage/subscription-database': 'type',
        'src/storage/subscription-migrations': 'value',
        'src/storage/subscription-record': 'value',
        'src/subscriptions/service': 'type',
      },
    },
  ],
  [
    'src/subscriptions/service',
    { rank: 2, local: { 'src/forms/form': 'value', 'src/forms/rules': 'value' } },
  ],
  [
    'src/storage/subscription-database',
    {
      rank: 2,
      local: {
        'src/lifecycle/resources': 'value',
        'src/storage/failure': 'value',
        'src/storage/subscription-migrations': 'value',
        'src/storage/subscription-record': 'value',
      },
      external: {
        'node:fs': 'value',
        'node:path': 'value',
        'node:process': 'value',
        'node:sqlite': 'value',
        'node:util/types': 'value',
      },
    },
  ],
  [
    'src/storage/test-event-operations',
    {
      rank: 4,
      local: {
        'src/events/first-test-attempt': 'type',
        'src/events/record-test-event': 'type',
        'src/storage/failure': 'value',
        'src/storage/subscription-database': 'type',
        'src/storage/subscription-operations': 'value',
        'src/subscriptions/service': 'value',
      },
    },
  ],
  ['src/access/revoke-access', { rank: 0 }],
  ['src/diagnostics/logger', { rank: 0 }],
  ['src/forms/form', { rank: 0 }],
  ['src/lifecycle/resources', { rank: 0 }],
  ['src/mcp/http/settings', { rank: 0 }],
  ['src/metadata', { rank: 0, external: { 'node:fs': 'value' } }],
  ['src/storage/failure', { rank: 0 }],
  ['src/storage/subscription-migrations', { rank: 0 }],
  ['src/storage/subscription-record', { rank: 1, local: { 'src/storage/failure': 'value' } }],
]);

function allowsEdge(edge: Edge | undefined, typeOnly: boolean): boolean {
  return edge === 'value' || (edge === 'type' && typeOnly);
}

const toolingAliases = new Map([
  ['@/', 'src'],
  ['@tests/', 'tests'],
  ['#scripts/', 'scripts'],
]);

function withoutFileExtension(path: string): string {
  return path.replace(/\.(?:js|ts)$/u, '');
}

function classifyTarget(importer: string, specifier: string): Target {
  if (specifier.startsWith('#src/')) {
    // The package mapping appends the file extension; a suffix in the capture is part of the basename.
    const capture = specifier.slice('#src/'.length);
    return { kind: 'local', path: posix.join('src', capture) };
  }
  for (const [prefix, directory] of toolingAliases) {
    if (specifier.startsWith(prefix)) {
      const capture = specifier.slice(prefix.length);
      const normalizedPath = posix.join(directory, capture);
      return { kind: 'tooling', path: withoutFileExtension(normalizedPath) };
    }
  }
  if (specifier.startsWith('./') || specifier.startsWith('../')) {
    const importerDirectory = posix.dirname(importer);
    const normalizedPath = posix.join(importerDirectory, specifier);
    return { kind: 'local', path: withoutFileExtension(normalizedPath) };
  }
  return { kind: 'external', path: specifier };
}

function allowsImport(importer: string, target: Target, typeOnly: boolean): boolean {
  if (target.kind === 'tooling') return false;
  const role = roles.get(importer);
  if (!role) return false;
  if (target.kind === 'external') return allowsEdge(role.external?.[target.path], typeOnly);
  const targetRole = roles.get(target.path);
  if (!targetRole || targetRole.rank >= role.rank) return false;
  return allowsEdge(role.local?.[target.path], typeOnly);
}

/** Enforce direct static imports. TypeScript owns resolution; this does not follow loaders, symlinks or dependencies and is not isolation. */
export const sourceBoundaries: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      forbidden: '{{importer}} has no directed dependency on {{specifier}} of this kind.',
      tooling: '{{importer}} may not use the tooling alias {{specifier}} for {{target}}.',
    },
  },
  create(context) {
    const relativeFilename = relative(context.cwd, context.physicalFilename);
    const normalizedFilename = relativeFilename.replaceAll('\\', '/');
    const importer = withoutFileExtension(normalizedFilename);

    function check(node: Rule.Node, source: unknown, typeOnly: boolean): void {
      if (typeof source !== 'object' || source === null || !('value' in source)) return;
      const specifier = source.value;
      if (typeof specifier !== 'string') return;
      const target = classifyTarget(importer, specifier);
      if (allowsImport(importer, target, typeOnly)) return;
      context.report({
        node,
        messageId: target.kind === 'tooling' ? 'tooling' : 'forbidden',
        data: { importer, specifier, target: target.path },
      });
    }

    return {
      ImportDeclaration(node) {
        // With verbatimModuleSyntax, inline type specifiers can leave a runtime module edge.
        check(node, node.source, 'importKind' in node && node.importKind === 'type');
      },
      ExportNamedDeclaration(node) {
        check(node, node.source, 'exportKind' in node && node.exportKind === 'type');
      },
      ExportAllDeclaration(node) {
        check(node, node.source, 'exportKind' in node && node.exportKind === 'type');
      },
      TSImportType(node: Rule.Node) {
        if ('source' in node) check(node, node.source, true);
      },
    };
  },
};
