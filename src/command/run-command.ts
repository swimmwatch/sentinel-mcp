import type { Writable } from 'node:stream';
import { parseArgs } from 'node:util';
import { CommittedRevocationCleanupError, run } from '#src/bootstrap/run';
import {
  ConfigurationError,
  httpVariables,
  logLevelVariable,
  readConfiguration,
  readDatabasePath,
  readHttpConfiguration,
} from '#src/configuration/read';
import { createLogger, logLevels } from '#src/diagnostics/logger';
import { CleanupError } from '#src/lifecycle/resources';
import { metadata } from '#src/metadata';
import { StorageError, StorageWriteError } from '#src/storage/failure';

interface CommandContext {
  readonly args: readonly string[];
  readonly env: NodeJS.ProcessEnv;
  readonly signal: AbortSignal;
  readonly stdin: NodeJS.ReadStream;
  readonly stdout: Writable;
  readonly stderr: Writable;
}

const component = 'cli';

const revokeCommand = 'revoke-access';

const usage = `Usage: ${metadata.name} [--help] [--version] [--http]
       ${metadata.name} ${revokeCommand}

Serve MCP over stdio until the client disconnects.

Options:
  -h, --help     Show this help.
  -v, --version  Show the version.
      --http     Start the local HTTP and health listeners instead of stdio.

Commands:
  ${revokeCommand}  With HTTP core stopped, revoke access using its existing database.

Environment:
  ${logLevelVariable}  ${logLevels.join(', ')}. Default: info. Diagnostics go to stderr.

Required with --http:
  ${httpVariables.mcpPort} and ${httpVariables.healthPort}: distinct loopback ports.
  ${httpVariables.allowedHosts} and ${httpVariables.allowedOrigins}: comma-separated allowlists.
  ${httpVariables.resource}: the resource URL ending in /mcp.
  ${httpVariables.issuer} and ${httpVariables.jwksUrl}: trusted issuer and signing-key URLs.
  ${httpVariables.scope} and ${httpVariables.ownerSubject}: required scope and exact owner subject.

Required with --http or ${revokeCommand}:
  ${httpVariables.databasePath}: absolute path to a SQLite file in a private local directory.
`;

function parseAction(args: readonly string[]) {
  if (args.length === 1 && args[0] === revokeCommand) return revokeCommand;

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

function primaryStorageFailure(error: unknown): StorageError | undefined {
  let primary = error;
  while (primary instanceof CleanupError) {
    primary = primary.errors[0];
  }

  return primary instanceof StorageError ? primary : undefined;
}

function failureFields(error: unknown, revocation: boolean) {
  const cleanup = error instanceof CleanupError;
  const baseReason = cleanup || error instanceof StorageError ? error.code : 'internal_error';
  if (!revocation) return { reason: baseReason };

  if (error instanceof CommittedRevocationCleanupError) {
    return { reason: 'cleanup_failed', outcome: 'committed' };
  }

  const primary = primaryStorageFailure(error);
  const reason = primary?.code ?? baseReason;
  const outcome = primary instanceof StorageWriteError ? primary.outcome : undefined;

  return { reason, ...(cleanup && primary && { cleanup_failed: true }), ...(outcome && { outcome }) };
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
    if (action === revokeCommand) {
      await run({ kind: revokeCommand, databasePath: readDatabasePath(env) }, log, signal);
      log('info', component, 'cli.revocation.committed');

      return 0;
    }

    const mode =
      action === 'http'
        ? { kind: 'http' as const, configuration: readHttpConfiguration(env) }
        : { kind: 'stdio' as const, streams: { stdin, stdout } };
    await run(mode, log, signal);

    return 0;
  } catch (error) {
    if (signal.aborted && error === signal.reason) {
      if (action !== revokeCommand) return 0;

      log('info', component, 'cli.revocation.cancelled');

      return 1;
    }

    if (error instanceof ConfigurationError) {
      log('error', component, 'cli.configuration.rejected', { field: error.field, code: error.code });
    } else {
      log('error', component, 'cli.failed', failureFields(error, action === revokeCommand));
    }

    return 1;
  }
}
