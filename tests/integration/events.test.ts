import { Client } from '@modelcontextprotocol/client';
import { EventsClientExtension } from '@modelcontextprotocol/client/ext/events';
import { InMemoryTransport, type JSONRPCMessage } from '@modelcontextprotocol/server';
import { expect, test } from 'vitest';
import * as z from 'zod/v4';
import type { Log } from '@/diagnostics/logger.js';
import { serve } from '@/mcp/stdio/connection.js';
import { createEvents } from '@/mcp/stdio/events.js';
import { discoverRequest, initializeRequest } from '@tests/helpers/protocol.js';

const watcherReference = z.strictObject({ watcherRef: z.string() });
const eventName = 'watcher.changed';

function startServer() {
  const logged: unknown[] = [];
  const log: Log = (level, component, event, fields) => logged.push({ level, component, event, ...fields });
  const events = createEvents(log);
  const watcher = events.registerEvent(eventName, {
    emitOnly: true,
    inputSchema: watcherReference,
    payloadSchema: watcherReference,
    match: (_context, event, filter) => event.data.watcherRef === filter.watcherRef,
    transform: (_context, event) => {
      if (event.data.watcherRef === 'broken') throw new TypeError('synthetic-secret');
      return event;
    },
  });
  const stop = new AbortController();
  const [clientTransport, transport] = InMemoryTransport.createLinkedPair();
  const running = serve({ events, log, signal: stop.signal, transport });
  return { clientTransport, logged, running, stop, watcher };
}

async function subscribe(server: ReturnType<typeof startServer>, watcherRef: string) {
  const extension = new EventsClientExtension();
  const info = { name: 'sentinel-test', version: '1.0.0' };
  const client = new Client(info, { versionNegotiation: { mode: 'auto' }, extensions: [extension] });
  await client.connect(server.clientTransport);
  const subscription = await extension.subscribe({ name: eventName, arguments: { watcherRef } });
  return { client, subscription, received: subscription[Symbol.asyncIterator]() };
}

async function answer(request: JSONRPCMessage) {
  const { clientTransport, running, stop } = startServer();
  const response = new Promise<JSONRPCMessage>((resolve) => {
    clientTransport.onmessage = resolve;
  });
  await clientTransport.start();
  await clientTransport.send(request);
  const message = await response;
  stop.abort();
  await running;
  return message;
}

test('announces Events in the place where Dot looks for it', async () => {
  expect(await answer(discoverRequest)).toMatchObject({
    result: { capabilities: { events: {}, extensions: { 'io.modelcontextprotocol/events': {} } } },
  });
});

test('does not offer Events to a protocol revision that cannot use it', async () => {
  expect(await answer(initializeRequest)).toMatchObject({ result: { capabilities: {} } });
  expect(JSON.stringify(await answer(initializeRequest))).not.toContain('events');
});

test('delivers only matching events and keeps their identity', async () => {
  const server = startServer();
  const { client, received } = await subscribe(server, 'watcher-a');

  await server.watcher.emit({ eventId: 'evt-other', data: { watcherRef: 'watcher-b' } });
  await server.watcher.emit({ eventId: 'evt-1', data: { watcherRef: 'watcher-a' } });

  expect((await received.next()).value).toMatchObject({
    eventId: 'evt-1',
    name: eventName,
    data: { watcherRef: 'watcher-a' },
  });
  await client.close();
  await server.running;
  expect(server.logged.at(-1)).toMatchObject({ event: 'server.stopped' });
});

test('stops while a subscription is open', async () => {
  const server = startServer();
  const { received } = await subscribe(server, 'watcher-a');
  const ended = received.next().catch((error: unknown) => error);

  server.stop.abort();

  await server.running;
  expect(await ended).toBeInstanceOf(Error);
  expect(server.logged.at(-1)).toMatchObject({ event: 'server.stopped' });
});

test('logs a failed event without its content', async () => {
  const server = startServer();
  const { client } = await subscribe(server, 'broken');

  await server.watcher.emit({ eventId: 'evt-broken', data: { watcherRef: 'broken' } });
  await client.close();
  await server.running;

  expect(server.logged).toContainEqual(expect.objectContaining({ level: 'warn', event: 'events.error' }));
  expect(JSON.stringify(server.logged)).not.toContain('synthetic-secret');
});
