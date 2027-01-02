import { revokeAccess } from '#src/access/revoke-access';
import type { Log } from '#src/diagnostics/logger';
import { withResources } from '#src/lifecycle/resources';
import { serveHttp } from '#src/mcp/http/run-http';
import type { HttpConfiguration } from '#src/mcp/http/settings';
import { runStdio, type StdioStreams } from '#src/mcp/stdio/run-stdio';
import { openSubscriptionDatabase } from '#src/storage/subscription-database';

type Mode =
  | { readonly kind: 'stdio'; readonly streams: StdioStreams }
  | { readonly kind: 'http'; readonly configuration: HttpConfiguration }
  | { readonly kind: 'revoke-access'; readonly databasePath: string };

const cleanupTimeoutMs = 5000;

function runRevocation(databasePath: string, signal: AbortSignal): Promise<void> {
  return withResources(signal, cleanupTimeoutMs, async ({ acquire }) => {
    let store: ReturnType<typeof openSubscriptionDatabase> | undefined;
    await acquire(() => {
      store = openSubscriptionDatabase(databasePath, 'existing');

      return store.close;
    });
    if (!store) throw new Error('Revocation store was not acquired');

    revokeAccess(store, signal);
  });
}

export function run(mode: Mode, log: Log, signal: AbortSignal): Promise<void> {
  if (mode.kind === 'revoke-access') return runRevocation(mode.databasePath, signal);

  if (mode.kind === 'http') {
    const { configuration } = mode;
    const openStorage = () => {
      const { close, isReady, readAccessCutoff } = openSubscriptionDatabase(configuration.databasePath);

      return { close, isReady, readAccessCutoff };
    };

    return serveHttp({ configuration, log, openStorage, signal });
  }

  return runStdio(mode.streams, log, signal);
}
