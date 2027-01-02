import type { Log } from '#src/diagnostics/logger';
import { serveHttp } from '#src/mcp/http/run-http';
import type { HttpConfiguration } from '#src/mcp/http/settings';
import { runStdio, type StdioStreams } from '#src/mcp/stdio/run-stdio';

type Mode =
  | { readonly kind: 'stdio'; readonly streams: StdioStreams }
  | { readonly kind: 'http'; readonly configuration: HttpConfiguration };

export function run(mode: Mode, log: Log, signal: AbortSignal): Promise<void> {
  if (mode.kind === 'http') return serveHttp({ configuration: mode.configuration, log, signal });

  return runStdio(mode.streams, log, signal);
}
