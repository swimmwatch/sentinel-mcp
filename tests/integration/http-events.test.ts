import { join } from 'node:path';
import { createMcpHandler, McpServer, type McpServerOptions } from '@modelcontextprotocol/server';
import { EventsExtension, type WebhookSender } from '@modelcontextprotocol/server/ext/events';
import { expect, onTestFinished, test, vi } from 'vitest';
import * as z from 'zod/v4';
import { createHttpEvents, createHttpEventsProtocol } from '@/mcp/http/events.js';
import { createWebhookStore } from '@/mcp/http/webhook-store.js';
import { openSubscriptionDatabase } from '@/storage/subscription-database.js';
import { sqliteSubscriptions } from '@/storage/subscription-operations.js';
import { createSubscriptionService } from '@/subscriptions/service.js';
import { readJsonRpc } from '@tests/helpers/http-provider.js';
import { discoverRequest } from '@tests/helpers/protocol.js';
import { temporaryWorkspace } from '@tests/helpers/workspace.js';

const name = 'server.test';
const principal = 'synthetic-events-owner';
const token = 'synthetic-context-token';
const url = 'https://challenge.invalid/subscription';
const secret = `whsec_${btoa('b'.repeat(24))}`;
const marker = 'synthetic-challenge-detail';
const target = { name, arguments: {}, delivery: { url } };
const subscription = { ...target, delivery: { mode: 'webhook', url, secret } };
const protocol = discoverRequest.params._meta['io.modelcontextprotocol/protocolVersion'];

function connect(options: McpServerOptions) {
  const logger = {};
  const handler = createMcpHandler(
    () => new McpServer({ name: 'events-fixture', version: '1' }, { ...options, logger }),
    { legacy: 'reject', logger },
  );
  onTestFinished(() => handler.close());

  return async (method: string, params: object) => {
    const body = JSON.stringify({
      ...discoverRequest,
      method,
      params: { ...discoverRequest.params, ...params },
    });
    const response = await handler.fetch(
      new Request('https://sentinel.invalid/mcp', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
          'mcp-method': method,
          ...('name' in params && typeof params.name === 'string' && { 'mcp-name': params.name }),
          'mcp-protocol-version': protocol,
        },
        body,
      }),
      { authInfo: { token, clientId: 'owner', scopes: [] } },
    );
    const result = await response.text();
    expect([url, secret, token, marker].some((value) => result.includes(value))).toBe(false);

    return readJsonRpc(result);
  };
}

type Reply = 'echo' | 'wrong echo' | 'redirect' | 'timeout' | 'sender error';

function sdkFixture(reply: Reply) {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(new Date('2027-01-01T00:00:00Z'));
  onTestFinished(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });
  const database = openSubscriptionDatabase(join(temporaryWorkspace(), 'database.sqlite'));
  onTestFinished(database.close);
  const service = createSubscriptionService(
    sqliteSubscriptions(database),
    principal,
    new AbortController().signal,
  );
  const challengeShape = z.strictObject({ type: z.literal('verification'), challenge: z.string().min(1) });
  const observations: boolean[] = [];
  const sender: WebhookSender = (request) => {
    const attempt = observations.push(false) - 1;
    const challenge = challengeShape.safeParse(JSON.parse(request.body));
    const valid = challenge.success && request.url === url && !request.trusted;
    observations[attempt] = valid;
    if (!valid || reply === 'sender error') return Promise.reject(new Error(marker));
    if (reply === 'timeout') return Promise.resolve({ error: 'timeout' });

    const status = reply === 'redirect' ? 302 : 200;
    const echoed = reply === 'wrong echo' ? `${challenge.data.challenge}-wrong` : challenge.data.challenge;

    return Promise.resolve({ status, body: JSON.stringify({ challenge: echoed, synthetic: marker }) });
  };
  const registry = new EventsExtension({
    getPrincipal: ({ http }) => (http?.authInfo ? principal : null),
    webhookStore: createWebhookStore(service),
    webhookSender: sender,
    webhookTtlMs: 86_400_000,
    onerror: () => undefined,
  });
  registry.registerEvent(name, {
    emitOnly: true,
    replay: false,
    delivery: { poll: false, push: false },
    inputSchema: z.strictObject({}),
    payloadSchema: z.strictObject({ summary: z.string() }),
  });
  const setupProtocol = createHttpEventsProtocol();
  const call = connect({
    extensions: [
      {
        id: registry.id,
        setup(context) {
          setupProtocol(context);
          registry.setup(context);
        },
      },
    ],
  });
  const active = () => {
    const result = service.listActive(name);
    if (result.kind !== 'ok') throw new Error(result.kind);

    return result.value.map(({ id }) => id);
  };

  return { active, call, observations };
}

test('one synthetic SDK echo commits a subscription and repeat unsubscribe leaves it ended', async () => {
  const { active, call, observations } = sdkFixture('echo');
  const verified = await call('events/subscribe', subscription);
  const response = z.object({
    result: z.object({ id: z.string(), cursor: z.null(), truncated: z.literal(false) }),
  });
  const { id } = response.parse(verified).result;
  expect(active()).toEqual([id]);

  const ended = {
    jsonrpc: '2.0',
    id: 0,
    result: {
      _meta: { 'io.modelcontextprotocol/serverInfo': { name: 'events-fixture', version: '1' } },
      resultType: 'complete',
    },
  };
  expect(await call('events/unsubscribe', target)).toEqual(ended);
  expect(active()).toEqual([]);
  expect(await call('events/unsubscribe', target)).toEqual(ended);
  expect(active()).toEqual([]);
  const foreignType = await call('events/unsubscribe', { ...target, name: 'synthetic-unknown-type' });
  expect(foreignType).toMatchObject({ error: { code: -32023, data: { kind: 'event' } } });
  expect(observations).toEqual([true]);
});

test.each([
  { reply: 'wrong echo', reason: 'challenge_failed' },
  { reply: 'redirect', reason: 'challenge_failed' },
  { reply: 'timeout', reason: 'timeout' },
  { reply: 'sender error', reason: 'connection_refused' },
] as const)(
  'reports a safe verification category for $reply without an active subscription',
  async ({ reply, reason }) => {
    const { active, call, observations } = sdkFixture(reply);
    expect(await call('events/subscribe', subscription)).toEqual({
      jsonrpc: '2.0',
      id: 0,
      error: { code: -32015, message: 'Webhook endpoint verification failed', data: { reason } },
    });
    expect(active()).toEqual([]);
    expect(observations).toEqual([true]);
  },
);

test('the shipped closed policy cannot read or change subscription state', async () => {
  const storeOperation = vi.fn(() => {
    throw new Error('Closed callbacks must not reach the webhook store');
  });
  const options = createHttpEvents(
    { get: storeOperation, put: storeOperation, delete: storeOperation, listByName: storeOperation },
    principal,
  );
  const call = connect(options);
  const refused = { error: { code: -32024 } };
  const list = await call('events/list', {});
  expect(list).toEqual({
    jsonrpc: '2.0',
    id: 0,
    result: {
      _meta: { 'io.modelcontextprotocol/serverInfo': { name: 'events-fixture', version: '1' } },
      resultType: 'complete',
      events: [
        {
          name: 'server.test',
          delivery: ['webhook'],
          inputSchema: { type: 'object', additionalProperties: false, properties: {} },
          payloadSchema: {
            type: 'object',
            additionalProperties: false,
            properties: { summary: { type: 'string' } },
            required: ['summary'],
          },
        },
      ],
    },
  });
  expect(await call('events/subscribe', subscription)).toMatchObject(refused);
  expect(await call('events/unsubscribe', target)).toMatchObject(refused);
  expect(storeOperation).not.toHaveBeenCalled();
});
