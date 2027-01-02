import { once } from 'node:events';
import { createServer, type RequestListener, type Server } from 'node:http';
import type { WebhookSubscriptionStore } from '@modelcontextprotocol/server/ext/events';
import type { Log } from '#src/diagnostics/logger';
import type { TestEventRecorder } from '#src/events/record-test-event';
import { type Release, type ResourceScope, withResources } from '#src/lifecycle/resources';
import { createHttpBoundary, type HttpMcpDispatch } from '#src/mcp/http/admission';
import { createHttpMcp } from '#src/mcp/http/dispatch';
import type { HttpConfiguration } from '#src/mcp/http/settings';

const component = 'http';
const loopback = '127.0.0.1';
const cleanupTimeoutMs = 5000;

interface HttpStorage {
  readonly isReady: () => boolean;
  readonly close: Release;
  readonly readAccessCutoff: () => number | null;
  readonly recorder: TestEventRecorder;
  readonly webhookStore: WebhookSubscriptionStore;
}

interface HttpOptions {
  readonly configuration: HttpConfiguration;
  readonly log: Log;
  readonly openStorage: () => HttpStorage;
  readonly signal: AbortSignal;
}

function close(server: Server, deadline: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const wasListening = server.listening;
    const expire = () => {
      server.closeAllConnections();
      const reason: unknown = deadline.reason;
      reject(reason instanceof Error ? reason : new Error('HTTP listener cleanup deadline expired'));
    };
    server.close((error) => {
      deadline.removeEventListener('abort', expire);
      // close() also cancels a pending listen even if no socket was acquired.
      const notRunning = error && 'code' in error && error.code === 'ERR_SERVER_NOT_RUNNING';
      if (error && (wasListening || !notRunning)) reject(error);
      else resolve();
    });
    if (deadline.aborted) expire();
    else deadline.addEventListener('abort', expire, { once: true });
  });
}

async function bind(
  { acquire }: ResourceScope,
  port: number,
  handle: RequestListener,
  signal: AbortSignal,
  handleContinue?: RequestListener,
): Promise<void> {
  const server = createServer();
  const closeWhenIdle: RequestListener = (_request, response) => {
    response.once('finish', () => {
      // close() handles sockets that are idle already, not ones that become idle during the drain.
      if (!server.listening) server.closeIdleConnections();
    });
  };
  server.on('request', closeWhenIdle);
  server.on('request', handle);
  // Node otherwise sends 100 Continue before calling the request listener.
  if (handleContinue) {
    server.on('checkContinue', closeWhenIdle);
    server.on('checkContinue', handleContinue);
  }

  // Own the listener before starting the bind so cancellation uses the same deadline as every release.
  await acquire(() => (deadline) => close(server, deadline));
  signal.throwIfAborted();
  try {
    await once(server.listen(port, loopback), 'listening', { signal });
    signal.throwIfAborted();
  } catch (error) {
    // Node's event wait wraps the stop reason in an AbortError.
    if (signal.aborted && error instanceof Error && error.cause === signal.reason) signal.throwIfAborted();

    throw error;
  }
}

const notFound: RequestListener = (_request, response) => {
  response.writeHead(404).end();
};

function createHealth(isReady: () => boolean): RequestListener {
  return (request, response) => {
    if (request.method === 'GET') {
      if (request.url === '/healthz') {
        response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }).end('ok\n');

        return;
      }

      if (request.url === '/readyz') {
        const ready = isReady();
        response.writeHead(ready ? 200 : 503, { 'content-type': 'text/plain; charset=utf-8' });
        response.end(ready ? 'ready\n' : 'not ready\n');

        return;
      }
    }

    notFound(request, response);
  };
}

/** Host both loopback listeners and the private store in a single resource scope. */
export async function serveHttp({ configuration, log, openStorage, signal }: HttpOptions): Promise<void> {
  const startedAt = performance.now();
  const stop = Promise.withResolvers<void>();
  const onStop = () => stop.resolve();
  let bound = false;
  let store: HttpStorage | undefined;
  const isReady = () => {
    const storageReady = store?.isReady() ?? false;

    return bound && !signal.aborted && storageReady;
  };
  signal.addEventListener('abort', onStop, { once: true });

  try {
    await withResources(signal, cleanupTimeoutMs, async (scope) => {
      // Acquire first so the store outlives the listeners and MCP handler during the drain.
      await scope.acquire(() => {
        store = openStorage();

        return store.close;
      });
      let dispatch: HttpMcpDispatch | undefined;
      await scope.acquire(() => {
        if (!store) throw new Error('HTTP store was not acquired');

        const mcp = createHttpMcp(
          configuration,
          log,
          store.readAccessCutoff,
          store.webhookStore,
          store.recorder,
        );
        dispatch = mcp.dispatch;

        return mcp.close;
      });
      if (!dispatch) throw new Error('HTTP dispatcher was not acquired');

      const boundary = createHttpBoundary(configuration, dispatch, isReady);
      // Keep liveness observable while the MCP listener drains after readiness falls.
      await bind(scope, configuration.healthPort, createHealth(isReady), signal);
      await bind(scope, configuration.mcpPort, boundary, signal, boundary);
      signal.throwIfAborted();
      bound = true;
      log('info', component, 'server.started');
      await stop.promise;
      log('info', component, 'server.stopping', { reason: 'stop_requested' });
    });
  } finally {
    signal.removeEventListener('abort', onStop);
  }

  const durationMs = Math.round(performance.now() - startedAt);
  log('info', component, 'server.stopped', { duration_ms: durationMs });
}
