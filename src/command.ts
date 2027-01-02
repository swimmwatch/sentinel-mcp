import type { Writable } from 'node:stream';
import { parseArgs } from 'node:util';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import {
  ConfigurationError,
  httpVariables,
  logLevelVariable,
  readConfiguration,
  readHttpConfiguration,
} from '#src/configuration';
import { createEvents } from '#src/events';
import { serveHttp } from '#src/http';
import { createLogger, logLevels } from '#src/logger';
import { metadata } from '#src/metadata';
import { CleanupError } from '#src/resources';
import { serve } from '#src/server';
import { StorageError } from '#src/subscription-database';

export interface CommandContext {
  readonly args: readonly string[];
  readonly env: NodeJS.ProcessEnv;
  readonly signal: AbortSignal;
  readonly stdin: NodeJS.ReadStream;
  readonly stdout: Writable;
  readonly stderr: Writable;
}

const component = 'cli';

const usage = `Usage: ${metadata.name} [--help] [--version] [--http]

Serve MCP over stdio until the client disconnects.

Options:
  -h, --help     Show this help.
  -v, --version  Show the version.
      --http     Start the local HTTP and health listeners instead of stdio.

Environment:
  ${logLevelVariable}  ${logLevels.join(', ')}. Default: info. Diagnostics go to stderr.

Required with --http:
  ${httpVariables.mcpPort} and ${httpVariables.healthPort}: distinct loopback ports.
  ${httpVariables.allowedHosts} and ${httpVariables.allowedOrigins}: comma-separated allowlists.
  ${httpVariables.resource}: the resource URL ending in /mcp.
  ${httpVariables.issuer} and ${httpVariables.jwksUrl}: trusted issuer and signing-key URLs.
  ${httpVariables.scope} and ${httpVariables.ownerSubject}: required scope and exact owner subject.
  ${httpVariables.databasePath}: absolute path to a SQLite file in a private local directory.
`;

function parseAction(args: readonly string[]): 'help' | 'http' | 'invalid' | 'stdio' | 'version' {
  const options = {
    help: { type: 'boolean', short: 'h' },
    http: { type: 'boolean' },
    version: { type: 'boolean', short: 'v' },
  } as const;
  try {
    const { values } = parseArgs({ args: [...args], options });
    if (values.help) return 'help';
    if (values.version) return 'version';
    return values.http ? 'http' : 'stdio';
  } catch {
    return 'invalid';
  }
}

function failureReason(error: unknown): string {
  return error instanceof CleanupError || error instanceof StorageError ? error.code : 'internal_error';
}

/** Run the command line and return the process exit code. */
export async function runCommand(context: CommandContext): Promise<number> {
  const { args, env, signal, stdin, stdout, stderr } = context;
  const write = (line: string) => stderr.write(line);
  let log = createLogger('info', write);

  const action = parseAction(args);
  if (action === 'invalid') {
    log('error', component, 'cli.arguments.rejected', { hint: `Run ${metadata.name} --help` });
    return 2;
  }
  if (action === 'help' || action === 'version') {
    stdout.write(action === 'help' ? usage : `${metadata.version}\n`);
    return 0;
  }

  try {
    log = createLogger(readConfiguration(env).logLevel, write);
    if (action === 'http') {
      await serveHttp({ configuration: readHttpConfiguration(env), log, signal });
      return 0;
    }
    const transport = new StdioServerTransport(stdin, stdout);
    await serve({ events: createEvents(log), log, signal, transport });
    return 0;
  } catch (error) {
    if (signal.aborted && error === signal.reason) return 0;
    if (error instanceof ConfigurationError) {
      log('error', component, 'cli.configuration.rejected', { field: error.field, code: error.code });
    } else {
      log('error', component, 'cli.failed', { reason: failureReason(error) });
    }
    return 1;
  }
}
