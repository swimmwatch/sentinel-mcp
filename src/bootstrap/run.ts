import type { HttpConfiguration } from '#src/configuration';
import { serveHttp } from '#src/http';
import type { Log } from '#src/logger';
import { runStdio, type StdioStreams } from '#src/mcp/stdio/run-stdio';

type Mode =
  | { readonly kind: 'stdio'; readonly streams: StdioStreams }
  | { readonly kind: 'http'; readonly configuration: HttpConfiguration };

export function run(mode: Mode, log: Log, signal: AbortSignal): Promise<void> {
  if (mode.kind === 'http') return serveHttp({ configuration: mode.configuration, log, signal });
  return runStdio(mode.streams, log, signal);
}
