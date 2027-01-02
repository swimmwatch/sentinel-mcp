import { revokeAccess } from '#src/access/revoke-access';
import type { Log } from '#src/diagnostics/logger';
import { createTestEventRecorder } from '#src/events/record-test-event';
import { CleanupError, withResources } from '#src/lifecycle/resources';
import { serveHttp } from '#src/mcp/http/run-http';
import type { HttpConfiguration } from '#src/mcp/http/settings';
import { createWebhookStore } from '#src/mcp/http/webhook-store';
import { runStdio, type StdioStreams } from '#src/mcp/stdio/run-stdio';
import { openSubscriptionDatabase } from '#src/storage/subscription-database';
import { sqliteSubscriptions } from '#src/storage/subscription-operations';
import { sqliteTestEventRecording } from '#src/storage/test-event-operations';
import { createSubscriptionService } from '#src/subscriptions/service';

type Mode =
  | { readonly kind: 'stdio'; readonly streams: StdioStreams }
  | { readonly kind: 'http'; readonly configuration: HttpConfiguration }
  | { readonly kind: 'revoke-access'; readonly databasePath: string };

const cleanupTimeoutMs = 5000;

/** A confirmed revocation whose resource cleanup failed. */
export class CommittedRevocationCleanupError extends Error {
  constructor(cleanup: CleanupError) {
    super('Resource cleanup failed after revocation commit', { cause: cleanup });
  }
}

async function runRevocation(databasePath: string, signal: AbortSignal): Promise<void> {
  let committed = false;
  try {
    await withResources(signal, cleanupTimeoutMs, async ({ acquire }) => {
      let store: ReturnType<typeof openSubscriptionDatabase> | undefined;
      await acquire(() => {
        store = openSubscriptionDatabase(databasePath, 'existing');

        return store.close;
      });
      if (!store) throw new Error('Revocation store was not acquired');

      revokeAccess(store, signal);
      committed = true;
    });
  } catch (error) {
    if (committed && error instanceof CleanupError) throw new CommittedRevocationCleanupError(error);

    throw error;
  }
}

export function run(mode: Mode, log: Log, signal: AbortSignal): Promise<void> {
  if (mode.kind === 'revoke-access') return runRevocation(mode.databasePath, signal);

  if (mode.kind === 'http') {
    const { configuration } = mode;
    const openStorage = () => {
      const store = openSubscriptionDatabase(configuration.databasePath);
      const { close, isReady, readAccessCutoff } = store;
      const subscriptions = createSubscriptionService(
        sqliteSubscriptions(store),
        configuration.ownerSubject,
        signal,
      );
      const recorder = createTestEventRecorder(sqliteTestEventRecording(store), configuration.ownerSubject);

      return { close, isReady, readAccessCutoff, recorder, webhookStore: createWebhookStore(subscriptions) };
    };

    return serveHttp({ configuration, log, openStorage, signal });
  }

  return runStdio(mode.streams, log, signal);
}
