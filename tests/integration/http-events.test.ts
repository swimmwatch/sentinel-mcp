import { join } from 'node:path';
import { verifyWebhookRequest } from '@modelcontextprotocol/client/ext/events';
import { createMcpHandler, McpServer, type McpServerOptions } from '@modelcontextprotocol/server';
import { EventsExtension, type WebhookSender } from '@modelcontextprotocol/server/ext/events';
import { expect, onTestFinished, test, vi } from 'vitest';
import * as z from 'zod/v4';
import { runFirstTestEventAttempt } from '@/events/first-test-attempt.js';
import { createTestEventRecorder, readUnstartedTestEvent } from '@/events/record-test-event.js';
import { prepareTestEventTool } from '@/mcp/http/dispatch.js';
import { createHttpEvents, createHttpEventsProtocol } from '@/mcp/http/events.js';
import { createWebhookStore } from '@/mcp/http/webhook-store.js';
import { openSubscriptionDatabase } from '@/storage/subscription-database.js';
import { sqliteSubscriptions } from '@/storage/subscription-operations.js';
import { sqliteTestEventQueue, sqliteTestEventRecording } from '@/storage/test-event-operations.js';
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
const start = new Date('2027-01-01T00:00:00Z');
const maxEnvelopeBytes = 262_144;
const shortTtl = 60_000;
const live = new AbortController().signal;

function connect(options: McpServerOptions, register?: (server: McpServer) => void) {
  const logger = {};
  const handler = createMcpHandler(
    () => {
      const server = new McpServer({ name: 'events-fixture', version: '1' }, { ...options, logger });
      register?.(server);

      return server;
    },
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
  vi.setSystemTime(start);
  onTestFinished(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });
  const database = openSubscriptionDatabase(join(temporaryWorkspace(), 'database.sqlite'));
  onTestFinished(database.close);
  const queue = sqliteTestEventQueue(database);
  const wakes: string[] = [];
  const recorder = createTestEventRecorder(sqliteTestEventRecording(database), principal, Date.now, () => {
    const saved = readUnstartedTestEvent(queue);
    wakes.push(saved.kind);

    return undefined;
  });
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
  const call = connect(
    {
      extensions: [
        {
          id: registry.id,
          setup(context) {
            setupProtocol(context);
            registry.setup(context);
          },
        },
      ],
    },
    prepareTestEventTool(recorder, () => undefined),
  );
  const active = () => {
    const result = service.listActive(name);
    if (result.kind !== 'ok') throw new Error(result.kind);

    return result.value.map(({ id }) => id);
  };

  return { active, call, database, observations, queue, service, wakes };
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

const subscriptionResult = z.object({ result: z.object({ id: z.string() }) });
const toolResult = z.object({
  result: z.object({ structuredContent: z.strictObject({ eventId: z.string() }) }),
});

type Fixture = ReturnType<typeof sdkFixture>;

async function recordForSubscription(
  { call }: Fixture,
  params: typeof subscription & { ttlMs?: number } = subscription,
) {
  const { id } = subscriptionResult.parse(await call('events/subscribe', params)).result;
  const result = await call('tools/call', { name: 'server_test', arguments: {} });
  const { eventId } = toolResult.parse(result).result.structuredContent;

  return { id, eventId };
}

function savedEnvelope(database: Fixture['database'], eventId: string) {
  const [persisted] = database.write((access) =>
    access.all(
      'SELECT event_id, CAST(body AS BLOB) AS bytes, occurred_at_ms FROM events WHERE event_id = ?',
      eventId,
    ),
  );
  if (!(persisted?.bytes instanceof Uint8Array)) throw new Error('Expected the saved Event bytes');

  return {
    savedId: persisted.event_id,
    bytes: Buffer.from(persisted.bytes),
    occurredAt: persisted.occurred_at_ms,
  };
}

function padEnvelope(database: Fixture['database'], eventId: string, byteLength: number) {
  const { bytes } = savedEnvelope(database, eventId);
  const padded = bytes.toString().padEnd(byteLength, ' ');
  const isOversizedFixture = byteLength > maxEnvelopeBytes;
  database.write((access) => {
    // The oversized candidate represents a readback fault on this disposable owner only.
    if (isOversizedFixture) access.run('PRAGMA ignore_check_constraints = ON');
    access.run('UPDATE events SET body = ? WHERE event_id = ?', padded, eventId);
    if (isOversizedFixture) access.run('PRAGMA ignore_check_constraints = OFF');
  });
  expect(savedEnvelope(database, eventId).bytes.byteLength).toBe(byteLength);
}

function countReceipts(reply = () => Promise.resolve()) {
  let count = 0;

  return {
    count: () => count,
    receive: () => {
      count += 1;

      return reply();
    },
  };
}

test('the real fieldless tool wakes only after its verified subscription work is saved', async () => {
  const fixture = sdkFixture('echo');
  const { queue, wakes } = fixture;
  const { id, eventId } = await recordForSubscription(fixture);
  const saved = readUnstartedTestEvent(queue);
  if (saved.kind !== 'ok') throw new Error(saved.kind);

  expect(saved.work.event.eventId === eventId).toBe(true);
  expect(saved.work.subscription.id === id).toBe(true);
  expect(wakes).toEqual(['ok']);
});

test.each(['recorded', 'exact-size'] as const)(
  'the independent receiver verifies the %s saved first attempt after native claim release',
  async (size) => {
    const fixture = sdkFixture('echo');
    const { call, database, queue, service } = fixture;
    const { id, eventId } = await recordForSubscription(fixture, { ...subscription, ttlMs: shortTtl });
    if (size === 'exact-size') padEnvelope(database, eventId, maxEnvelopeBytes);

    // Refresh the same lifetime before its original expiry, then attempt after that deadline.
    vi.setSystemTime(start.getTime() + 30_000);
    const refreshed = subscriptionResult.parse(await call('events/subscribe', subscription));
    expect(refreshed.result.id === id).toBe(true);
    const { savedId, bytes, occurredAt } = savedEnvelope(database, eventId);

    vi.setSystemTime(start.getTime() + 61_234);
    const observed: Readonly<Record<string, boolean>>[] = [];
    const receive: Parameters<typeof runFirstTestEventAttempt>[2] = async (attempt) => {
      // Entering another native scope is possible only after the claim has released the owner.
      const [claimed] = database.write((access) =>
        access.all('SELECT state FROM first_attempts WHERE event_id = ?', eventId),
      );
      const { headers, body } = attempt;
      const request = new Request('https://receiver.invalid/', { method: 'POST', headers, body });
      const actual = Buffer.from(await request.clone().arrayBuffer());
      const received = z
        .object({ eventId: z.string(), timestamp: z.string() })
        .safeParse(JSON.parse(actual.toString('utf8')));
      const requestMatches = {
        claimConfirmed: claimed?.state === 'indeterminate',
        bodyAndHeadersOnly: Object.keys(attempt).toSorted().join(',') === 'body,headers',
        bytesEqual: actual.equals(bytes),
        jsonContentType: request.headers.get('content-type') === 'application/json',
        currentKeyOnly: request.headers.get('webhook-signature')?.split(' ').length === 1,
        signedAt: request.headers.get('webhook-timestamp') === '1798761661',
        expectedLifetime: request.headers.get('x-mcp-subscription-id') === id,
        savedIdMatches: savedId === eventId,
        headerIdMatches: request.headers.get('webhook-id') === eventId,
        bodyIdMatches: received.success && received.data.eventId === eventId,
        occurrenceMatches:
          received.success &&
          received.data.timestamp === '2027-01-01T00:00:00.000Z' &&
          occurredAt === start.getTime(),
      };
      const verified = await verifyWebhookRequest(request, {
        forSubscription: (seenId) => (seenId === id ? [secret] : undefined),
        pending: () => [],
      });

      observed.push({ ...requestMatches, accepted: verified.kind === 'event' });
    };

    expect((await runFirstTestEventAttempt(queue, service, receive, live)).kind).toBe('attempted');
    expect(observed).toEqual([
      {
        claimConfirmed: true,
        bodyAndHeadersOnly: true,
        bytesEqual: true,
        jsonContentType: true,
        currentKeyOnly: true,
        signedAt: true,
        accepted: true,
        expectedLifetime: true,
        savedIdMatches: true,
        headerIdMatches: true,
        bodyIdMatches: true,
        occurrenceMatches: true,
      },
    ]);
    expect((await runFirstTestEventAttempt(queue, service, receive, live)).kind).toBe('empty');
    expect(observed).toHaveLength(1);
    expect(fixture.observations).toEqual([true]);
  },
);

test.each([
  { offset: -1, previousAccepted: true, signatureCount: 2 },
  { offset: 0, previousAccepted: false, signatureCount: 1 },
  { offset: 1, previousAccepted: false, signatureCount: 1 },
])('the isolated receiver verifies saved first work at overlap deadline $offset ms', async (scenario) => {
  const fixture = sdkFixture('echo');
  const { call, database, queue, service } = fixture;
  const { id, eventId } = await recordForSubscription(fixture);
  const saved = savedEnvelope(database, eventId);
  const pending = readUnstartedTestEvent(queue);
  if (pending.kind !== 'ok') throw new Error(pending.kind);

  const rotatedAt = start.getTime() + 30_000;
  const deadline = rotatedAt + 5 * 60_000;
  const nextSecret = `whsec_${btoa('c'.repeat(24))}`;
  vi.setSystemTime(rotatedAt);
  const rotated = await call('events/subscribe', {
    ...subscription,
    delivery: { ...subscription.delivery, secret: nextSecret },
  });
  expect(subscriptionResult.parse(rotated).result.id === id).toBe(true);
  const sameLifetime = service.get(id);
  if (sameLifetime.kind !== 'ok') throw new Error(sameLifetime.kind);
  expect(sameLifetime.value?.generation === pending.work.subscription.generation).toBe(true);
  expect(sameLifetime.value?.previousSecret?.expiresAt).toBe(deadline);

  const observed: Readonly<Record<string, boolean | number>>[] = [];
  vi.setSystemTime(deadline + scenario.offset);
  const receive: Parameters<typeof runFirstTestEventAttempt>[2] = async ({ body, headers }) => {
    const request = new Request('https://receiver.invalid/', { method: 'POST', headers, body });
    const actual = Buffer.from(await request.clone().arrayBuffer());
    const verifyWith = (candidate: string) =>
      verifyWebhookRequest(request.clone(), {
        forSubscription: (seenId) => (seenId === id ? [candidate] : undefined),
        pending: () => [],
      });
    const current = await verifyWith(nextSecret);
    const previous = await verifyWith(secret);

    observed.push({
      currentAccepted: current.kind === 'event',
      previousAccepted: previous.kind === 'event',
      previousRejectedForSignature: previous.kind === 'rejected' && previous.response.status === 401,
      signatureCount: request.headers.get('webhook-signature')?.split(' ').length ?? 0,
      bytesEqual: actual.equals(saved.bytes),
      idMatches:
        current.kind === 'event' && current.webhookId === eventId && current.event.eventId === eventId,
    });
  };

  expect((await runFirstTestEventAttempt(queue, service, receive, live)).kind).toBe('attempted');
  expect(observed).toEqual([
    {
      currentAccepted: true,
      previousAccepted: scenario.previousAccepted,
      previousRejectedForSignature: !scenario.previousAccepted,
      signatureCount: scenario.signatureCount,
      bytesEqual: true,
      idMatches: true,
    },
  ]);
  const after = savedEnvelope(database, eventId);
  expect(saved.savedId === eventId && after.savedId === eventId && after.bytes.equals(saved.bytes)).toBe(
    true,
  );
  expect(readUnstartedTestEvent(queue).kind).toBe('empty');
  expect(fixture.observations).toEqual([true]);
});

test('one excess encoded byte in the saved envelope never reaches the isolated receiver', async () => {
  const fixture = sdkFixture('echo');
  const { database, queue, service } = fixture;
  const { eventId } = await recordForSubscription(fixture);
  padEnvelope(database, eventId, maxEnvelopeBytes + 1);
  const receiver = countReceipts();

  expect((await runFirstTestEventAttempt(queue, service, receiver.receive, live)).kind).toBe(
    'operational-failure',
  );
  expect(receiver.count()).toBe(0);
  const [candidate] = database.write((access) =>
    access.all('SELECT state FROM first_attempts WHERE event_id = ?', eventId),
  );
  expect(candidate?.state).toBe('unstarted');
});

test.each(['foreign owner', 'other type', 'expiry', 'cancellation', 'revocation', 'missing'] as const)(
  'current state refuses saved work for %s before the isolated receiver',
  async (scenario) => {
    const fixture = sdkFixture('echo');
    const { call, database, queue, service } = fixture;
    const { id, eventId } = await recordForSubscription(fixture, { ...subscription, ttlMs: shortTtl });
    const receiver = countReceipts();
    let owner = service;

    switch (scenario) {
      case 'foreign owner':
        owner = createSubscriptionService(
          sqliteSubscriptions(database),
          'other-owner',
          new AbortController().signal,
        );
        break;
      case 'other type':
        database.write((access) =>
          access.run('UPDATE subscriptions SET name = ? WHERE id = ?', 'other.event', id),
        );
        break;
      case 'expiry':
        vi.setSystemTime(start.getTime() + shortTtl);
        break;
      case 'cancellation':
        await call('events/unsubscribe', target);
        break;
      case 'revocation':
        database.revokeAccess(Math.floor(start.getTime() / 1_000));
        break;
      case 'missing':
        database.write((access) =>
          access.run('UPDATE first_attempts SET subscription_id = ? WHERE event_id = ?', 'missing', eventId),
        );
        break;
    }

    expect((await runFirstTestEventAttempt(queue, owner, receiver.receive, live)).kind).toBe('ineligible');
    expect(receiver.count()).toBe(0);
  },
);

test('a replacement with the same subscription ID cannot receive the former lifetime’s work', async () => {
  const fixture = sdkFixture('echo');
  const { call, queue, service } = fixture;
  const { id } = await recordForSubscription(fixture);
  await call('events/unsubscribe', target);
  const replacement = subscriptionResult.parse(await call('events/subscribe', subscription));
  const receiver = countReceipts();

  expect(replacement.result.id === id).toBe(true);
  expect((await runFirstTestEventAttempt(queue, service, receiver.receive, live)).kind).toBe('ineligible');
  expect(receiver.count()).toBe(0);
});

test('a refused in-memory receiver leaves attempted work ineligible for replay', async () => {
  const fixture = sdkFixture('echo');
  const { queue, service } = fixture;
  await recordForSubscription(fixture);
  const receiver = countReceipts(() => Promise.reject(new Error(marker)));

  expect((await runFirstTestEventAttempt(queue, service, receiver.receive, live)).kind).toBe(
    'receiver-failed',
  );
  expect((await runFirstTestEventAttempt(queue, service, receiver.receive, live)).kind).toBe('empty');
  expect(receiver.count()).toBe(1);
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
