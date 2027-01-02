import { McpServer, type ServerCapabilities, type Transport } from '@modelcontextprotocol/server';
import type { EventsExtension } from '@modelcontextprotocol/server/ext/events';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import type { Log } from '#src/logger';
import { metadata } from '#src/metadata';
import { withResources } from '#src/resources';

const component = 'server';
const cleanupTimeoutMs = 5000;

interface ServerOptions {
  readonly events: EventsExtension;
  readonly log: Log;
  readonly signal: AbortSignal;
  readonly transport: Transport;
}

/** Tools and event types are added when the watcher specification defines them. */
function createServer(events: EventsExtension, era: 'legacy' | 'modern'): McpServer {
  const identity = { name: metadata.name, title: 'Sentinel MCP', version: metadata.version };
  // Dot looks for `capabilities.events`, which the SDK does not set. Older revisions must not
  // see it, because the SDK refuses event requests on them.
  const capabilities: ServerCapabilities & { events?: object } = era === 'modern' ? { events: {} } : {};
  return new McpServer(identity, { capabilities, extensions: [events] });
}

/** Serve one stdio client until it disconnects or the signal aborts, then release everything. */
export async function serve({ events, log, signal, transport }: ServerOptions): Promise<void> {
  const startedAt = performance.now();
  const stop = Promise.withResolvers<'client_disconnected' | 'stop_requested'>();

  // Listen before starting, otherwise a stop that arrives during the start is lost.
  signal.addEventListener('abort', () => {
    stop.resolve('stop_requested');
  });

  await withResources(signal, cleanupTimeoutMs, async ({ acquire }) => {
    await acquire(() => {
      const connection = serveStdio(({ era }) => createServer(events, era), {
        transport,
        // Messages from the SDK can quote client input, so only the error type is logged.
        onerror: (error) => {
          log('warn', component, 'server.connection.error', { type: error.name });
        },
      });
      const closeConnection = transport.onclose;
      transport.onclose = () => {
        closeConnection?.();
        stop.resolve('client_disconnected');
      };
      return () => connection.close();
    });
    log('info', component, 'server.started');
    log('info', component, 'server.stopping', { reason: await stop.promise });
  });

  const durationMs = Math.round(performance.now() - startedAt);
  log('info', component, 'server.stopped', { duration_ms: durationMs });
}
