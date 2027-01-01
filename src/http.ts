import { once } from 'node:events';
import { createServer, type RequestListener, type Server } from 'node:http';
import type { HttpConfiguration } from '#src/configuration';
import { createHttpBoundary } from '#src/http-boundary';
import type { Log } from '#src/logger';
import { CleanupError, type Release, withResources } from '#src/resources';

const component = 'http';
const loopback = '127.0.0.1';
const cleanupTimeoutMs = 5000;

interface HttpOptions {
  readonly configuration: HttpConfiguration;
  readonly log: Log;
  readonly signal: AbortSignal;
}

function close(server: Server, deadline: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const expire = () => {
      server.closeAllConnections();
      const reason: unknown = deadline.reason;
      reject(reason instanceof Error ? reason : new Error('HTTP listener cleanup deadline expired'));
    };
    server.close((error) => {
      deadline.removeEventListener('abort', expire);
      if (error) reject(error);
      else resolve();
    });
    if (deadline.aborted) expire();
    else deadline.addEventListener('abort', expire, { once: true });
  });
}

function closePendingBind(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    // close() cancels the pending listen even if no socket has been acquired yet.
    server.close((error) => {
      const notRunning = error && 'code' in error && error.code === 'ERR_SERVER_NOT_RUNNING';
      if (error && !notRunning) reject(error);
      else resolve();
    });
    server.closeAllConnections();
  });
}

async function bind(
  port: number,
  handle: RequestListener,
  signal: AbortSignal,
  handleContinue?: RequestListener,
): Promise<Release> {
  signal.throwIfAborted();
  const server = createServer(handle);
  // Node otherwise sends 100 Continue before calling the request listener.
  if (handleContinue) server.on('checkContinue', handleContinue);
  let rollback: Promise<void> | undefined;
  const cancel = () => {
    rollback = closePendingBind(server);
  };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    await once(server.listen(port, loopback), 'listening', { signal });
    signal.throwIfAborted();
  } catch (error) {
    if (rollback) {
      try {
        await rollback;
      } catch (cleanupError) {
        throw new CleanupError([error, cleanupError]);
      }
    }
    // Node's event wait wraps the stop reason in an AbortError.
    if (signal.aborted && error instanceof Error && error.cause === signal.reason) signal.throwIfAborted();
    throw error;
  } finally {
    signal.removeEventListener('abort', cancel);
  }
  return (deadline) => close(server, deadline);
}

const notFound: RequestListener = (_request, response) => {
  response.writeHead(404).end();
};

const health: RequestListener = (request, response) => {
  if (request.method === 'GET') {
    if (request.url === '/healthz') {
      response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }).end('ok\n');
      return;
    }
    if (request.url === '/readyz') {
      // shortcut: no request is admitted until the protected MCP route is added.
      response.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' }).end('not ready\n');
      return;
    }
  }
  notFound(request, response);
};

/** Host both loopback listeners in a single resource scope. */
export async function serveHttp({ configuration, log, signal }: HttpOptions): Promise<void> {
  const startedAt = performance.now();
  const stop = Promise.withResolvers<void>();
  const onStop = () => stop.resolve();
  signal.addEventListener('abort', onStop, { once: true });

  try {
    await withResources(signal, cleanupTimeoutMs, async ({ acquire }) => {
      await acquire((startup) => {
        const boundary = createHttpBoundary(configuration);
        return bind(configuration.mcpPort, boundary, startup, boundary);
      });
      await acquire((startup) => bind(configuration.healthPort, health, startup));
      signal.throwIfAborted();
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
