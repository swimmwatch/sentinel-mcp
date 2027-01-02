import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { EventsExtension, type WebhookSender } from '@modelcontextprotocol/server/ext/events';
import { join } from 'node:path';
import { DatabaseSync, type SQLInputValue, StatementSync } from 'node:sqlite';
import { expect, expectTypeOf, onTestFinished, test, vi } from 'vitest';
import * as z from 'zod/v4';
import { createWebhookStore } from '@/mcp/http/webhook-store.js';
import { serve } from '@/mcp/stdio/connection.js';
import { StorageWriteError } from '@/storage/failure.js';
import { openSubscriptionDatabase } from '@/storage/subscription-database.js';
import { sqliteSubscriptions } from '@/storage/subscription-operations.js';
import {
  type CleanedSave,
  createSubscriptionService,
  type SubscriptionInput,
} from '@/subscriptions/service.js';
import { temporaryWorkspace } from '@tests/helpers/workspace.js';

const name = 'server.test';
const owner = 'synthetic-owner';
const start = 1_800_000_000_000;
const day = 86_400_000;
const minute = 60_000;
const callback = 'https://challenge.invalid/subscription';
const secret = `whsec_${btoa('a'.repeat(24))}`;
const foreignOwner = 'other-synthetic-owner';
const faultMarker = 'synthetic native fault detail';

function clock() {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(start);
  onTestFinished(() => {
    vi.useRealTimers();
  });
}

function open(path: string, mode: 'startup' | 'existing' = 'startup') {
  const database = openSubscriptionDatabase(path, mode);
  onTestFinished(database.close);
  const service = createSubscriptionService(
    sqliteSubscriptions(database),
    owner,
    new AbortController().signal,
  );
  return { database, service, webhookStore: createWebhookStore(service) };
}

function generations(service: ReturnType<typeof createSubscriptionService>) {
  const active = service.listActive(name);
  if (active.kind !== 'ok') throw new Error(active.kind);

  return active.value.map(({ id, generation }) => ({ id, generation }));
}

function generationOf(service: ReturnType<typeof createSubscriptionService>, id: string) {
  const row = service.get(id);
  if (row.kind !== 'ok') throw new Error(row.kind);

  return row.value?.generation;
}

function verified(id: string): SubscriptionInput {
  return { id, name, arguments: {}, url: callback, secret, expiresAt: start + day, createdAt: start };
}

type ChallengeReply = 'echo' | 'wrong' | 'redirect' | 'timeout';

async function connect(webhookStore: ReturnType<typeof createWebhookStore>, reply: ChallengeReply = 'echo') {
  let challenges = 0;
  const challengeShape = z.strictObject({ type: z.literal('verification'), challenge: z.string() });
  const sender: WebhookSender = ({ body, trusted, url }) => {
    const request = challengeShape.safeParse(JSON.parse(body));
    const destination = new URL(url);
    if (!request.success || trusted || destination.hostname !== 'challenge.invalid') {
      return Promise.reject(new Error('Unexpected non-fixture webhook'));
    }
    challenges++;
    if (reply === 'timeout') return Promise.resolve({ error: 'timeout' });

    const status = reply === 'redirect' ? 302 : 200;
    const challenge = reply === 'wrong' ? 'wrong-challenge' : request.data.challenge;

    return Promise.resolve({ status, body: JSON.stringify({ challenge }) });
  };
  const events = new EventsExtension({
    getPrincipal: () => owner,
    webhookStore,
    webhookSender: sender,
    webhookTtlMs: day,
  });
  events.registerEvent(name, {
    emitOnly: true,
    inputSchema: z.strictObject({}),
    payloadSchema: z.strictObject({ summary: z.string() }),
  });
  const info = { name: 'subscription-fixture', version: '1.0.0' };
  const client = new Client(info, { versionNegotiation: { mode: 'auto' } });
  const [clientTransport, transport] = InMemoryTransport.createLinkedPair();
  const stop = new AbortController();
  const running = serve({ events, log: () => undefined, signal: stop.signal, transport });
  const close = async () => {
    stop.abort();
    await running;
    await client.close();
  };
  onTestFinished(close);
  await client.connect(clientTransport);

  return {
    challenges: () => challenges,
    subscribe: (ttlMs?: number, url = callback, deliverySecret = secret) =>
      client.request(
        {
          method: 'events/subscribe',
          params: { name, arguments: {}, ttlMs, delivery: { mode: 'webhook', url, secret: deliverySecret } },
        },
        z.object({ id: z.string(), refreshBefore: z.string() }),
      ),
    unsubscribe: (url: string) =>
      client.request(
        {
          method: 'events/unsubscribe',
          params: { name, arguments: {}, delivery: { mode: 'webhook', url } },
        },
        z.object({}),
      ),
    close,
  };
}

test('a verified SDK subscription is committed and renewed after exclusive reopen', async () => {
  clock();
  const path = join(temporaryWorkspace(), 'database.sqlite');
  const first = open(path);
  const client = await connect(first.webhookStore);
  const confirmed = await client.subscribe(2 * minute);
  expect(client.challenges()).toBe(1);
  expect(Date.parse(confirmed.refreshBefore)).toBe(start + 2 * minute);
  expect(generationOf(first.service, confirmed.id)).toBe(1);
  await client.close();
  first.database.close();

  vi.setSystemTime(start + minute);
  const reopened = open(path, 'existing');
  const renewedClient = await connect(reopened.webhookStore);
  const renewed = await renewedClient.subscribe(2 * day);
  expect(renewedClient.challenges()).toBe(0);
  expect(renewed.id).toBe(confirmed.id);
  expect(Date.parse(renewed.refreshBefore)).toBe(start + minute + day);
  expect(generationOf(reopened.service, confirmed.id)).toBe(1);
});

test('ended subscriptions do not survive restart as active or reuse generations', async () => {
  clock();
  const path = join(temporaryWorkspace(), 'database.sqlite');
  const cancelledUrl = `${callback}/cancelled`;
  const expiredUrl = `${callback}/expired`;
  const first = open(path);
  const client = await connect(first.webhookStore);
  const active = await client.subscribe(2 * minute);
  const cancelled = await client.subscribe(2 * minute, cancelledUrl);
  const expires = await client.subscribe(minute, expiredUrl);
  await expect(client.unsubscribe(cancelledUrl)).resolves.toEqual({});
  await expect(client.unsubscribe(cancelledUrl)).rejects.toMatchObject({ code: -32023 });
  expect(generationOf(first.service, cancelled.id)).toBeUndefined();
  expect(generations(first.service)).toContainEqual({ id: expires.id, generation: 3 });
  await client.close();
  first.database.close();

  vi.setSystemTime(start + minute);
  const reopened = open(path, 'existing');
  expect(generations(reopened.service)).toEqual([{ id: active.id, generation: 1 }]);
  const later = await connect(reopened.webhookStore);
  await expect(later.subscribe(2 * minute, cancelledUrl)).resolves.toMatchObject({ id: cancelled.id });
  await expect(later.subscribe(2 * minute, expiredUrl)).resolves.toMatchObject({ id: expires.id });
  expect(later.challenges()).toBe(2);
  expect(generationOf(reopened.service, cancelled.id)).toBe(4);
  expect(generationOf(reopened.service, expires.id)).toBe(5);
});

test.each(['get', 'list', 'refresh', 'cancel'] as const)(
  'expiry observed by %s is permanent across a corrected clock',
  (operation) => {
    clock();
    const path = join(temporaryWorkspace(), 'database.sqlite');
    const first = open(path);
    const input = { ...verified('sub_observed_expiry'), expiresAt: start + minute };
    const other = { ...input, id: 'sub_unobserved_expiry' };
    const signal = new AbortController().signal;
    const foreign = createSubscriptionService(sqliteSubscriptions(first.database), foreignOwner, signal);
    expect(first.service.save(input)).toEqual({ kind: 'ok', value: 1 });
    expect(foreign.save(other)).toEqual({ kind: 'ok', value: 2 });

    vi.setSystemTime(start + minute);
    const observations = {
      get: () => generationOf(first.service, input.id),
      list: () => generations(first.service),
      refresh: () => first.service.save({ ...input, generation: 1, expiresAt: start + 2 * minute }),
      cancel: () => first.service.cancel({ id: input.id, generation: 1 }),
    };
    const expected = {
      get: undefined,
      list: [],
      refresh: { kind: 'conflict' },
      cancel: { kind: 'ok', value: false },
    };
    expect(observations[operation]()).toEqual(expected[operation]);
    first.database.close();

    vi.setSystemTime(start + 1);
    const corrected = open(path, 'existing');
    expect(generationOf(corrected.service, input.id)).toBeUndefined();
    expect(corrected.service.save(input)).toEqual({ kind: 'ok', value: 3 });
    const untouched = createSubscriptionService(
      sqliteSubscriptions(corrected.database),
      foreignOwner,
      signal,
    );
    expect(generationOf(untouched, other.id)).toBe(2);
  },
);

test('secret rotation retains the SDK deadline across restart and ends exactly at it', async () => {
  clock();
  const path = join(temporaryWorkspace(), 'database.sqlite');
  const nextSecret = `whsec_${btoa('b'.repeat(24))}`;
  const first = open(path);
  const client = await connect(first.webhookStore);
  const { id } = await client.subscribe();
  const rotatedAt = start + minute;
  const deadline = rotatedAt + 5 * minute;
  vi.setSystemTime(rotatedAt);
  await expect(client.subscribe(undefined, callback, nextSecret)).resolves.toMatchObject({ id });
  expect(client.challenges()).toBe(1);
  await client.close();
  first.database.close();

  vi.setSystemTime(deadline - 1);
  const reopened = open(path, 'existing');
  const record = await reopened.webhookStore.get(id);
  expect(record?.secret === nextSecret).toBe(true);
  expect(record?.previousSecret?.secret === secret).toBe(true);
  expect(record?.previousSecret?.expiresAt).toBe(deadline);
  const renewed = await connect(reopened.webhookStore);
  await expect(renewed.subscribe(undefined, callback, nextSecret)).resolves.toMatchObject({ id });
  expect((await reopened.webhookStore.get(id))?.previousSecret?.expiresAt).toBe(deadline);

  for (const time of [deadline, deadline + 1]) {
    vi.setSystemTime(time);
    const current = await reopened.webhookStore.get(id);
    expect(current?.secret === nextSecret).toBe(true);
    expect(current?.previousSecret === undefined).toBe(true);
    const listed: boolean[] = [];
    for await (const entry of reopened.webhookStore.listByName(name))
      listed.push(entry.previousSecret === undefined);
    expect(listed).toEqual([true]);
  }
  await renewed.close();
  reopened.database.close();
  vi.setSystemTime(deadline - 1);
  const afterWindow = open(path, 'existing');
  const current = await afterWindow.webhookStore.get(id);
  expect(current?.secret === nextSecret).toBe(true);
  expect(current?.previousSecret === undefined).toBe(true);
});

test('a list observes the rotation deadline durably without extending or replacing the lifetime', () => {
  clock();
  const path = join(temporaryWorkspace(), 'database.sqlite');
  const first = open(path);
  const input = verified('sub_list_rotation');
  const nextSecret = `whsec_${btoa('b'.repeat(24))}`;
  expect(first.service.save(input)).toEqual({ kind: 'ok', value: 1 });
  vi.setSystemTime(start + minute);
  const deadline = start + 6 * minute;
  const previousSecret = { secret, expiresAt: deadline };
  expect(first.service.save({ ...input, generation: 1, secret: nextSecret, previousSecret })).toEqual({
    kind: 'ok',
    value: 1,
  });

  vi.setSystemTime(deadline);
  const listed = first.service.listActive(name);
  const overlap = listed.kind === 'ok' && listed.value.some((entry) => entry.previousSecret !== undefined);
  expect(overlap).toBe(false);
  first.database.close();

  vi.setSystemTime(deadline - 1);
  const corrected = open(path, 'existing');
  const row = corrected.service.get(input.id);
  expect(row.kind === 'ok' && row.value?.secret === nextSecret).toBe(true);
  expect(row.kind === 'ok' && row.value?.previousSecret === undefined).toBe(true);
  expect(generationOf(corrected.service, input.id)).toBe(1);
  expect(corrected.service.save({ ...input, generation: 1, secret: nextSecret, previousSecret })).toEqual({
    kind: 'invalid',
  });
});

test('invalid DTOs do not open a transaction; direct calls run the service Form', async () => {
  clock();
  const { database, service, webhookStore } = open(join(temporaryWorkspace(), 'database.sqlite'));
  const write = vi.spyOn(database, 'write');
  const record = { ...verified('sub_structural'), principal: owner };
  const { id, ...missingId } = record;
  const readGetter = vi.fn(() => 'unused');
  const malformed = [
    { ...record, unexpected: true },
    { ...record, arguments: { filter: 'unused' } },
    { ...record, arguments: null },
    { ...record, expiresAt: 'late' },
    { ...record, expiresAt: Number.POSITIVE_INFINITY },
    { ...record, previousSecret: null },
    { ...record, previousSecret: undefined },
    { ...record, previousSecret: { secret } },
    { ...record, previousSecret: { secret, expiresAt: Number.NaN } },
    { ...record, previousSecret: { secret, expiresAt: start + minute, unexpected: null } },
    {
      ...record,
      get expiresAt() {
        return readGetter();
      },
    },
    missingId,
    Object.assign(Object.create({ id }) as object, missingId),
  ];
  for (const candidate of malformed) {
    // Exercise JavaScript callers of the declared SDK signature at the actual boundary.
    await expect(webhookStore.put(candidate as typeof record)).rejects.toMatchObject({ code: 'invalid_dto' });
  }
  await expect(webhookStore.put({ ...record, principal: foreignOwner })).rejects.toMatchObject({
    code: 'conflict',
  });
  expect(readGetter).not.toHaveBeenCalled();
  expect(write).not.toHaveBeenCalled();

  await expect(webhookStore.put({ ...record, expiresAt: start + day + 1 })).rejects.toMatchObject({
    code: 'invalid',
  });
  expect(service.save({ ...verified('sub_direct'), arguments: { filter: 'unused' } })).toEqual({
    kind: 'invalid',
  });
  expect(service.save({ ...verified('sub_direct'), expiresAt: start })).toEqual({ kind: 'invalid' });
  expect(service.save({ ...verified('sub_direct'), expiresAt: start + day + 1 })).toEqual({
    kind: 'invalid',
  });
  expect(service.save({ ...verified('sub_direct'), secret: `whsec_${'K'.repeat(32)}` })).toEqual({
    kind: 'invalid',
  });
  expect(generations(service)).toEqual([]);
  await expect(webhookStore.put(record)).resolves.toBeUndefined();
  expect(generationOf(service, record.id)).toBe(1);
  expectTypeOf<SubscriptionInput>().not.toMatchTypeOf<CleanedSave>();
  expectTypeOf<Partial<CleanedSave>>().not.toMatchTypeOf<CleanedSave>();
});

test('competing generations and other-owner records cannot be replaced or deleted', async () => {
  clock();
  const { database, service, webhookStore } = open(join(temporaryWorkspace(), 'database.sqlite'));
  const repository = sqliteSubscriptions(database);
  const signal = new AbortController().signal;
  const foreign = createSubscriptionService(repository, foreignOwner, signal);
  const competing = createWebhookStore(service);
  const input = verified('sub_shared_identity');
  expect(service.save(input)).toEqual({ kind: 'ok', value: 1 });
  const stale = await webhookStore.get(input.id);
  if (!stale) throw new Error('SDK store did not read the verified subscription');

  expect(foreign.save(input)).toEqual({ kind: 'conflict' });
  expect(foreign.cancel({ id: input.id, generation: 1 })).toEqual({ kind: 'ok', value: false });
  expect(foreign.get(input.id)).toEqual({ kind: 'ok', value: undefined });
  expect(foreign.save(verified('sub_other_owner'))).toEqual({ kind: 'ok', value: 2 });
  await competing.get(input.id);
  await expect(competing.delete(input.id)).resolves.toBe(true);
  expect(service.save(input)).toEqual({ kind: 'ok', value: 3 });
  expect(service.save({ ...input, generation: 1 })).toEqual({ kind: 'conflict' });
  await expect(webhookStore.put(stale)).rejects.toMatchObject({ code: 'conflict' });
  await expect(webhookStore.delete(input.id)).rejects.toMatchObject({ code: 'conflict' });
  await expect(webhookStore.delete(input.id)).rejects.toMatchObject({ code: 'conflict' });
  expect((await webhookStore.get(input.id))?.id).toBe(input.id);
  await expect(webhookStore.put(stale)).rejects.toMatchObject({ code: 'conflict' });
  expect(generations(service)).toEqual([{ id: input.id, generation: 3 }]);
  expect(generations(foreign)).toEqual([{ id: 'sub_other_owner', generation: 2 }]);
  expect(database.isReady()).toBe(true);
});

test('the real SDK can re-observe a same-tick replacement without deleting it on a stale receipt', async () => {
  clock();
  const { database, service, webhookStore } = open(join(temporaryWorkspace(), 'database.sqlite'));
  const client = await connect(webhookStore);
  const { id } = await client.subscribe();
  const current = verified(id);
  expect(service.cancel({ id, generation: 1 })).toEqual({ kind: 'ok', value: true });
  expect(service.save(current)).toEqual({ kind: 'ok', value: 2 });

  await expect(client.unsubscribe(callback)).rejects.toMatchObject({ code: -32603, message: 'conflict' });
  await expect(webhookStore.delete(id)).rejects.toMatchObject({ code: 'conflict' });
  expect(generationOf(service, id)).toBe(2);

  await expect(client.subscribe(2 * minute)).resolves.toMatchObject({ id });
  expect(client.challenges()).toBe(1);
  expect(generationOf(service, id)).toBe(2);
  await expect(client.unsubscribe(callback)).resolves.toEqual({});
  await expect(client.unsubscribe(callback)).rejects.toMatchObject({ code: -32023 });
  expect(generationOf(service, id)).toBeUndefined();
  expect(database.isReady()).toBe(true);
});

test('a malformed foreign partition is never decoded or changed by this owner', () => {
  clock();
  const { database, service } = open(join(temporaryWorkspace(), 'database.sqlite'));
  const foreign = createSubscriptionService(
    sqliteSubscriptions(database),
    foreignOwner,
    new AbortController().signal,
  );
  const own = verified('sub_owned_partition');
  const collision = verified('sub_foreign_partition');
  const another = verified('sub_foreign_other');
  expect(service.save(own)).toEqual({ kind: 'ok', value: 1 });
  expect(foreign.save(collision)).toEqual({ kind: 'ok', value: 2 });
  expect(foreign.save(another)).toEqual({ kind: 'ok', value: 3 });
  const malformed = '{"legacy":true}';
  database.write((access) =>
    access.run('UPDATE subscriptions SET arguments_json = ? WHERE id = ?', malformed, collision.id),
  );

  expect(service.get(collision.id)).toEqual({ kind: 'ok', value: undefined });
  expect(service.save(collision)).toEqual({ kind: 'conflict' });
  expect(service.save({ ...collision, generation: 2 })).toEqual({ kind: 'conflict' });
  expect(service.cancel({ id: collision.id, generation: 2 })).toEqual({ kind: 'ok', value: false });
  expect(service.save({ ...own, generation: 1, expiresAt: start + minute })).toEqual({
    kind: 'ok',
    value: 1,
  });
  expect(generations(service)).toEqual([{ id: own.id, generation: 1 }]);
  const unchanged = database.write((access) =>
    access.all(
      'SELECT generation, arguments_json FROM subscriptions WHERE principal = ? ORDER BY generation',
      foreignOwner,
    ),
  );
  expect(unchanged).toEqual([
    { generation: 2, arguments_json: malformed },
    { generation: 3, arguments_json: '{}' },
  ]);
  expect(database.isReady()).toBe(true);
});

test('an unreadable persisted argument shape fences the dependent write instead of appearing absent', () => {
  clock();
  const path = join(temporaryWorkspace(), 'database.sqlite');
  const { database, service } = open(path);
  const input = verified('sub_damaged');
  expect(service.save(input)).toEqual({ kind: 'ok', value: 1 });
  database.write((access) =>
    access.run('UPDATE subscriptions SET arguments_json = ? WHERE id = ?', '{"legacy":true}', input.id),
  );
  expect(service.save({ ...input, generation: 1 })).toEqual({ kind: 'not_committed' });
  expect(database.isReady()).toBe(false);
  expect(service.cancel({ id: input.id, generation: 1 })).toEqual({ kind: 'unavailable' });
  database.close();
  const recovered = open(path, 'existing');
  const unchanged = recovered.database.write((scope) =>
    scope.all('SELECT generation, expires_at FROM subscriptions WHERE id = ?', input.id),
  );
  expect(unchanged).toEqual([{ generation: 1, expires_at: start + day }]);
  expect(recovered.service.get(input.id)).toEqual({ kind: 'not_committed' });
});

test('the Form state read and dependent refresh use the same open native transaction', () => {
  clock();
  const { database, service } = open(join(temporaryWorkspace(), 'database.sqlite'));
  const input = verified('sub_transaction');
  expect(service.save(input)).toEqual({ kind: 'ok', value: 1 });

  const prepare: unknown = Reflect.get(DatabaseSync.prototype, 'prepare');
  if (typeof prepare !== 'function') throw new Error('Expected native SQLite prepare');

  const connections = new Set<DatabaseSync>();
  const observations: { step: string; inTransaction: boolean }[] = [];
  const transactions = vi.spyOn(database, 'write');
  const spy = vi.spyOn(DatabaseSync.prototype, 'prepare').mockImplementation(function (
    this: DatabaseSync,
    sql,
  ) {
    const subscriptionLookup =
      sql.startsWith('SELECT') && sql.includes('FROM subscriptions WHERE principal = ? AND id = ?');
    const subscriptionRefresh = sql.startsWith('UPDATE subscriptions SET expires_at = ?');
    if (subscriptionLookup || subscriptionRefresh) {
      observations.push({ step: subscriptionLookup ? 'read' : 'refresh', inTransaction: this.isTransaction });
      connections.add(this);
    }
    return Reflect.apply(prepare, this, [sql]) as StatementSync;
  });
  try {
    expect(service.save({ ...input, expiresAt: start + 2 * minute, generation: 1 })).toEqual({
      kind: 'ok',
      value: 1,
    });
  } finally {
    spy.mockRestore();
  }
  expect(connections.size).toBe(1);
  expect(transactions).toHaveBeenCalledTimes(1);
  expect(observations).toEqual([
    { step: 'read', inTransaction: true },
    { step: 'refresh', inTransaction: true },
  ]);
  const saved = service.get(input.id);
  expect(saved.kind === 'ok' ? saved.value?.expiresAt : undefined).toBe(start + 2 * minute);
});

test.each([
  ['wrong', 'challenge_failed'],
  ['redirect', 'challenge_failed'],
  ['timeout', 'timeout'],
] as const)('a synthetic %s challenge response never creates a subscription', async (reply, reason) => {
  clock();
  const { database, service, webhookStore } = open(join(temporaryWorkspace(), 'database.sqlite'));
  const client = await connect(webhookStore, reply);
  await expect(client.subscribe()).rejects.toMatchObject({ code: -32027, data: { reason } });
  expect(client.challenges()).toBe(1);
  expect(generations(service)).toEqual([]);
  expect(database.isReady()).toBe(true);
});

function breakDependentInsert() {
  const run: unknown = Reflect.get(StatementSync.prototype, 'run');
  if (typeof run !== 'function') throw new Error('Expected native SQLite run');

  let constraints = 0;
  const spy = vi.spyOn(StatementSync.prototype, 'run').mockImplementation(function (
    this: StatementSync,
    first: Record<string, SQLInputValue>,
    ...tail: SQLInputValue[]
  ) {
    if (!this.sourceSQL.startsWith('INSERT INTO subscriptions (')) {
      return Reflect.apply(run, this, [first, ...tail]) as ReturnType<StatementSync['run']>;
    }

    // Let SQLite reject the actual INSERT after the allocation UPDATE ran on this connection.
    const expiresAtAfterId = 7;
    const invalid = tail.toSpliced(expiresAtAfterId, 1, -1);
    try {
      return Reflect.apply(run, this, [first, ...invalid]) as ReturnType<StatementSync['run']>;
    } catch (error) {
      // A native CHECK violation, not just a synthetic exception thrown before the statement.
      if (error instanceof Error && 'errcode' in error && error.errcode === 275) constraints++;
      throw error;
    }
  });
  return { hits: () => constraints, restore: () => spy.mockRestore() };
}

function interceptNativeCommit(path: string, generation: number, confirmed: () => void) {
  const exec: unknown = Reflect.get(DatabaseSync.prototype, 'exec');
  if (typeof exec !== 'function') throw new Error('Expected native SQLite exec');

  let hits = 0;
  const spy = vi.spyOn(DatabaseSync.prototype, 'exec').mockImplementation(function (this: DatabaseSync, sql) {
    const commit = sql === 'COMMIT' && this.location() === path;
    const last = commit
      ? this.prepare('SELECT last_generation FROM subscription_state').get()?.last_generation
      : undefined;
    Reflect.apply(exec, this, [sql]);
    if (last === generation) {
      hits++;
      // SQLite actually committed. Only the return of that confirmation is controlled.
      confirmed();
    }
  });
  return { hits: () => hits, restore: () => spy.mockRestore() };
}

test.each(['not_committed', 'unknown'] as const)(
  'the SDK sees no success for native %s; only recovery can read again',
  async (outcome) => {
    clock();
    const path = join(temporaryWorkspace(), 'database.sqlite');
    const { database, service, webhookStore } = open(path);
    const foreign = createSubscriptionService(
      sqliteSubscriptions(database),
      foreignOwner,
      new AbortController().signal,
    );
    expect(foreign.save(verified('sub_foreign_untouched'))).toEqual({ kind: 'ok', value: 1 });
    const client = await connect(webhookStore);
    const write = vi.spyOn(database, 'write');
    const fault =
      outcome === 'not_committed'
        ? breakDependentInsert()
        : interceptNativeCommit(path, 2, () => {
            throw new Error(faultMarker);
          });
    try {
      await expect(client.subscribe()).rejects.toMatchObject({ code: -32603, message: outcome });
    } finally {
      fault.restore();
    }
    expect(fault.hits()).toBe(1);
    expect(
      write.mock.results.some(
        ({ type, value }) =>
          type === 'throw' && value instanceof StorageWriteError && value.outcome === outcome,
      ),
    ).toBe(true);
    expect(client.challenges()).toBe(1);
    expect(database.isReady()).toBe(false);
    expect(() => openSubscriptionDatabase(path, 'existing')).toThrow('storage_busy');
    const calls = write.mock.calls.length;
    await expect(client.subscribe()).rejects.toMatchObject({ code: -32603, message: 'unavailable' });
    expect(client.challenges()).toBe(1);
    expect(service.get('sub_fenced')).toEqual({ kind: 'unavailable' });
    expect(service.cancel({ id: 'sub_fenced' })).toEqual({ kind: 'unavailable' });
    expect(write.mock.calls).toHaveLength(calls);
    await client.close();
    database.close();

    const recovered = open(path, 'existing');
    const reread = generations(recovered.service).map(({ generation }) => generation);
    expect(reread).toEqual(outcome === 'unknown' ? [2] : []);
    const other = createSubscriptionService(
      sqliteSubscriptions(recovered.database),
      foreignOwner,
      new AbortController().signal,
    );
    expect(generations(other)).toEqual([{ id: 'sub_foreign_untouched', generation: 1 }]);
    const after = await connect(recovered.webhookStore);
    await after.subscribe(undefined, `${callback}/independent`);
    expect(after.challenges()).toBe(1);
    const generationsAfter = generations(recovered.service).map(({ generation }) => generation);
    expect(generationsAfter.sort((a, b) => a - b)).toEqual(outcome === 'unknown' ? [2, 3] : [2]);
  },
);

test('cancellation after native confirmation does not turn a committed effect into failure', () => {
  clock();
  const path = join(temporaryWorkspace(), 'database.sqlite');
  const { database, service } = open(path);
  const stop = new AbortController();
  const stopped = createSubscriptionService(sqliteSubscriptions(database), owner, stop.signal);
  const fault = interceptNativeCommit(path, 1, () => stop.abort());
  const input = verified('sub_committed_before_stop');
  try {
    expect(stopped.save(input)).toEqual({ kind: 'ok', value: 1 });
  } finally {
    fault.restore();
  }
  expect(fault.hits()).toBe(1);
  expect(stopped.save(verified('sub_after_stop'))).toEqual({ kind: 'cancelled' });
  expect(generations(service)).toEqual([{ id: input.id, generation: 1 }]);
  expect(database.isReady()).toBe(true);
});
