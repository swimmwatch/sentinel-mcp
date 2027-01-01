import { once } from 'node:events';
import { createServer, type RequestListener, type Server } from 'node:http';
import type { HttpConfiguration } from '#src/configuration';
import type { Log } from '#src/logger';
import { type Release, withResources } from '#src/resources';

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

async function bind(port: number, handle: RequestListener): Promise<Release> {
  const server = createServer(handle);
  await once(server.listen(port, loopback), 'listening');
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
      await acquire(() => bind(configuration.mcpPort, notFound));
      await acquire(() => bind(configuration.healthPort, health));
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
