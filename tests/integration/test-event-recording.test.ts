import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { expect, onTestFinished, test, vi } from 'vitest';
import { runFirstTestEventAttempt } from '@/events/first-test-attempt.js';
import {
  createTestEventRecorder,
  readUnstartedTestEvent,
  type RecordTestEventResult,
} from '@/events/record-test-event.js';
import { StorageWriteError } from '@/storage/failure.js';
import { openSubscriptionDatabase } from '@/storage/subscription-database.js';
import { sqliteSubscriptions } from '@/storage/subscription-operations.js';
import { sqliteTestEventQueue, sqliteTestEventRecording } from '@/storage/test-event-operations.js';
import { createSubscriptionService, type SubscriptionInput } from '@/subscriptions/service.js';
import { temporaryWorkspace } from '@tests/helpers/workspace.js';

const principal = 'synthetic-owner';
const start = 1_800_000_000_000;
const minute = 60_000;
const live = new AbortController().signal;

function open(path: string, mode: 'startup' | 'existing' = 'startup', wake?: () => undefined) {
  const database = openSubscriptionDatabase(path, mode);
  onTestFinished(database.close);
  let time = start;

  return {
    database,
    recorder: createTestEventRecorder(sqliteTestEventRecording(database), principal, () => time, wake),
    setTime: (at: number) => {
      time = at;
    },
  };
}

function subscription(id: string, expiresAt = start + minute): SubscriptionInput {
  return {
    id,
    name: 'server.test',
    arguments: {},
    url: 'https://receiver.invalid/synthetic',
    secret: `whsec_${btoa('x'.repeat(24))}`,
    createdAt: start - minute,
    expiresAt,
  };
}

function readback(database: ReturnType<typeof openSubscriptionDatabase>) {
  return database.write((access) => ({
    events: access.all('SELECT event_id, name, occurred_at_ms, CAST(body AS BLOB) AS bytes FROM events'),
    attempts: access.all(`SELECT event_id, subscription_id, subscription_generation, state
      FROM first_attempts ORDER BY subscription_generation`),
    state: access.all('SELECT installation_id, last_sequence, last_recorded_at_ms FROM event_state')[0],
  }));
}

function expectRefusal(result: RecordTestEventResult, reason: Exclude<RecordTestEventResult['kind'], 'ok'>) {
  expect(result.kind).toBe(reason);
  expect(Object.keys(result)).toEqual(['kind']);
}

test('a confirmed Event with no subscribers keeps its strict envelope and exact bytes after reopen', () => {
  const path = join(temporaryWorkspace(), 'database.sqlite');
  const store = open(path);
  const result = store.recorder.record(live);
  if (result.kind !== 'ok') throw new Error(result.kind);
  store.database.close();

  const persisted = readback(open(path, 'existing').database);
  expect(persisted.events).toHaveLength(1);
  const [event] = persisted.events;
  expect(event?.event_id === result.eventId).toBe(true);
  expect(event?.name).toBe('server.test');
  expect(event?.occurred_at_ms).toBe(start);
  const bytes = event?.bytes;
  if (!(bytes instanceof Uint8Array)) throw new Error('Expected persisted UTF-8 bytes');
  expect(Buffer.from(bytes).equals(Buffer.from(result.body, 'utf8'))).toBe(true);
  const expected = {
    eventId: result.eventId,
    name: 'server.test',
    timestamp: '2027-01-15T08:00:00.000Z',
    data: { summary: 'Test Event recorded.' },
    cursor: null,
  };
  expect(result.eventId.length).toBeGreaterThan(0);
  expect(result.body === JSON.stringify(expected)).toBe(true);
  expect(persisted.attempts.length).toBe(0);
  expect(persisted.state?.last_sequence).toBe(1);
  expect(persisted.state?.last_recorded_at_ms).toBe(start);
});

test('contending calls share a durable rolling window and its exact boundary', async () => {
  const path = join(temporaryWorkspace(), 'database.sqlite');
  const store = open(path);
  const competingRecorder = createTestEventRecorder(
    sqliteTestEventRecording(store.database),
    principal,
    () => start,
  );
  const [first, second] = await Promise.all([
    Promise.resolve().then(() => store.recorder.record(live)),
    Promise.resolve().then(() => competingRecorder.record(live)),
  ]);
  if (first.kind !== 'ok') throw new Error(first.kind);
  expect(second.kind).toBe('rate-limited');
  store.database.close();

  const recovered = open(path, 'existing');
  recovered.setTime(start - 1);
  expect(recovered.recorder.record(live).kind).toBe('rate-limited');
  recovered.setTime(start + minute - 1);
  expect(recovered.recorder.record(live).kind).toBe('rate-limited');
  const inside = readback(recovered.database);
  expect(inside.events).toHaveLength(1);
  expect(inside.attempts.length).toBe(0);
  expect(inside.state?.last_sequence).toBe(1);
  expect(inside.state?.last_recorded_at_ms).toBe(start);

  recovered.setTime(start + minute);
  const admitted = recovered.recorder.record(live);
  if (admitted.kind !== 'ok') throw new Error(admitted.kind);
  expect(admitted.eventId === first.eventId).toBe(false);
  const boundary = readback(recovered.database);
  expect(boundary.events).toHaveLength(2);
  expect(boundary.state?.last_sequence).toBe(2);
  expect(boundary.state?.last_recorded_at_ms).toBe(start + minute);
  expect(boundary.state?.installation_id === inside.state?.installation_id).toBe(true);
});

const referenceInstallation = '10'.repeat(16);
const referenceId = '53721cac1469fd75ba62c53603ae82c022dd17f75008d848774a19e624957d4e';

// Fixed sha256sum reference results for the internal server.test namespace, not a public ID format.
test.each([
  ['reference', referenceInstallation, 42, start, referenceId],
  ['same allocation, later occurrence', referenceInstallation, 42, start + minute, referenceId],
  [
    'different installation',
    '20'.repeat(16),
    42,
    start,
    '13ff2323ed091495a0eb3f4fb8b73b9f85bb9e4d2f5da49eff11e2d7818c5b5f',
  ],
  [
    'advanced durable sequence',
    referenceInstallation,
    43,
    start,
    'aa7c8208b278dd78f5fb9472062aca326907020a9e69d00f430d5f98e6a0cb0e',
  ],
] as const)('uses the opaque ID reference for %s', (_case, installation, sequence, at, expectedId) => {
  const path = join(temporaryWorkspace(), 'database.sqlite');
  const { database } = open(path);
  database.write((access) =>
    access.run(
      'UPDATE event_state SET installation_id = ?, last_sequence = ?, last_recorded_at_ms = ?',
      installation,
      sequence - 1,
      start - minute,
    ),
  );
  database.close();

  const store = open(path, 'existing');
  store.setTime(at);
  const result = store.recorder.record(live);
  if (result.kind !== 'ok') throw new Error(result.kind);
  expect(result.eventId === expectedId).toBe(true);
  const persisted = readback(store.database);
  expect(persisted.events).toHaveLength(1);
  expect(persisted.events[0]?.event_id === expectedId).toBe(true);
  expect(persisted.state?.installation_id === installation).toBe(true);
  expect(persisted.state?.last_sequence).toBe(sequence);
});

test('an invalid generated occurrence leaves no publishable Event or admission effect', () => {
  const store = open(join(temporaryWorkspace(), 'database.sqlite'));
  store.setTime(Number.NaN);
  expectRefusal(store.recorder.record(live), 'operational-failure');
  const persisted = readback(store.database);
  expect(persisted.events.length).toBe(0);
  expect(persisted.attempts.length).toBe(0);
  expect(persisted.state?.last_sequence).toBe(0);
  expect(persisted.state?.last_recorded_at_ms).toBeNull();
  store.setTime(start);
  expect(store.recorder.record(live).kind).toBe('ok');
});

test.each([
  ['non-UTC representation of the occurrence', '2027-01-15T09:00:00.000+01:00'],
  ['UTC representation of a different occurrence', '2027-01-15T08:00:00.001Z'],
])('rejects a generated envelope with a %s before recording', (_case, timestamp) => {
  const store = open(join(temporaryWorkspace(), 'database.sqlite'));
  const format = vi.spyOn(Date.prototype, 'toISOString').mockReturnValueOnce(timestamp);
  let result: RecordTestEventResult;
  try {
    result = store.recorder.record(live);
  } finally {
    format.mockRestore();
  }

  expect(result.kind).toBe('operational-failure');
  const persisted = readback(store.database);
  expect(persisted.events).toHaveLength(0);
  expect(persisted.attempts).toHaveLength(0);
  expect(persisted.state?.last_sequence).toBe(0);
  expect(persisted.state?.last_recorded_at_ms).toBeNull();
  expect(store.recorder.record(live).kind).toBe('ok');
});

test('only current matching owner generations receive first-attempt rows without protected values', () => {
  const store = open(join(temporaryWorkspace(), 'database.sqlite'));
  const repository = sqliteSubscriptions(store.database);
  const service = createSubscriptionService(repository, principal, live, () => start - 1);
  const foreign = createSubscriptionService(repository, 'other-synthetic-owner', live, () => start - 1);
  expect(service.save(subscription('revoked'))).toEqual({ kind: 'ok', value: 1 });
  const cutoff = start / 1000 - 1;
  store.database.revokeAccess(cutoff);
  expect(service.save(subscription('refreshed'))).toEqual({ kind: 'ok', value: 2 });
  expect(service.save({ ...subscription('refreshed', start + 2 * minute), generation: 2 })).toEqual({
    kind: 'ok',
    value: 2,
  });
  expect(service.save(subscription('replaced'))).toEqual({ kind: 'ok', value: 3 });
  expect(service.cancel({ id: 'replaced', generation: 3 })).toEqual({ kind: 'ok', value: true });
  expect(service.save(subscription('replaced'))).toEqual({ kind: 'ok', value: 4 });
  expect(service.save(subscription('cancelled'))).toEqual({ kind: 'ok', value: 5 });
  expect(service.cancel({ id: 'cancelled', generation: 5 })).toEqual({ kind: 'ok', value: true });
  expect(service.save(subscription('expired', start))).toEqual({ kind: 'ok', value: 6 });
  expect(service.save({ ...subscription('different'), name: 'other.event' })).toEqual({
    kind: 'ok',
    value: 7,
  });
  expect(foreign.save(subscription('foreign'))).toEqual({ kind: 'ok', value: 8 });
  store.database.write((access) =>
    access.run('UPDATE subscriptions SET arguments_json = ? WHERE id = ?', '{"legacy":true}', 'foreign'),
  );

  const recorded = store.recorder.record(live);
  if (recorded.kind !== 'ok') throw new Error(recorded.kind);
  const persisted = readback(store.database);
  expect(persisted.events).toHaveLength(1);
  expect(persisted.attempts.map(({ subscription_generation }) => subscription_generation)).toEqual([2, 4]);
  expect(persisted.attempts.map(({ subscription_id }) => subscription_id)).toEqual(['refreshed', 'replaced']);
  expect(
    persisted.attempts.every(({ event_id, state }) => event_id === recorded.eventId && state === 'unstarted'),
  ).toBe(true);
  const { url, secret } = subscription('refreshed');
  const effects = JSON.stringify({ event: recorded.body, attempts: persisted.attempts });
  expect(effects.includes(url) || effects.includes(secret)).toBe(false);
  expect(store.database.readAccessCutoff()).toBe(cutoff);
  store.setTime(start + minute - 1);
  expectRefusal(store.recorder.record(live), 'rate-limited');
  expect(readback(store.database).attempts).toHaveLength(2);
});

test('a malformed matching subscription does not appear absent or leave an Event', () => {
  const path = join(temporaryWorkspace(), 'database.sqlite');
  const { database, recorder } = open(path);
  const service = createSubscriptionService(sqliteSubscriptions(database), principal, live, () => start);
  expect(service.save(subscription('damaged'))).toEqual({ kind: 'ok', value: 1 });
  database.write((access) =>
    access.run('UPDATE subscriptions SET arguments_json = ? WHERE id = ?', '{"legacy":true}', 'damaged'),
  );

  expectRefusal(recorder.record(live), 'not_committed');
  expect(database.isReady()).toBe(false);
  database.close();
  const persisted = readback(open(path, 'existing').database);
  expect(persisted.events.length).toBe(0);
  expect(persisted.attempts.length).toBe(0);
  expect(persisted.state?.last_sequence).toBe(0);
});

function rejectSecondNativeAttempt(database: ReturnType<typeof openSubscriptionDatabase>) {
  // The connection-local trigger sees the actual pending effects without altering the durable schema.
  database.write((access) => {
    access.run(`CREATE TEMP TABLE recording_rollback_fixture (
      permitted INTEGER CONSTRAINT synthetic_second_attempt CHECK (permitted = 1)
    ) STRICT`);
    access.run(`CREATE TEMP TRIGGER recording_rollback_before_attempt
      BEFORE INSERT ON main.first_attempts
      WHEN EXISTS (
        SELECT 1 FROM main.first_attempts AS previous
        JOIN main.events AS event ON event.event_id = previous.event_id
        JOIN main.event_state AS allocation ON allocation.last_recorded_at_ms = event.occurred_at_ms
        WHERE previous.event_id = NEW.event_id AND previous.state = 'unstarted' AND allocation.last_sequence = 1
      )
      BEGIN
        INSERT INTO recording_rollback_fixture VALUES (0);
      END`);
  });
}

test('the native rollback fixture does not fail recording with only one eligible attempt', () => {
  const { database, recorder } = open(join(temporaryWorkspace(), 'database.sqlite'));
  const service = createSubscriptionService(sqliteSubscriptions(database), principal, live, () => start - 1);
  expect(service.save(subscription('selected'))).toEqual({ kind: 'ok', value: 1 });
  expect(service.save(subscription('expired', start))).toEqual({ kind: 'ok', value: 2 });
  rejectSecondNativeAttempt(database);

  expect(recorder.record(live).kind).toBe('ok');
  expect(database.isReady()).toBe(true);
  expect(readback(database).attempts.map(({ subscription_generation }) => subscription_generation)).toEqual([
    1,
  ]);
});

function expectNativeFixtureConstraint(failure: unknown) {
  if (!(failure instanceof StorageWriteError)) throw new Error('Expected a native owner write failure');
  const cause: unknown = failure.cause;
  if (!(cause instanceof Error)) throw new Error('Expected the native constraint as cause');
  expect('errcode' in cause && cause.errcode === 275).toBe(true); // SQLITE_CONSTRAINT_CHECK
  expect(cause.message.includes('synthetic_second_attempt')).toBe(true);
}

test('a native constraint rolls back allocation, rate, Event and the earlier attempt in one scope', () => {
  const path = join(temporaryWorkspace(), 'database.sqlite');
  const wake = vi.fn(() => undefined);
  const { database, recorder } = open(path, 'startup', wake);
  const service = createSubscriptionService(sqliteSubscriptions(database), principal, live, () => start);
  expect(service.save(subscription('first'))).toEqual({ kind: 'ok', value: 1 });
  expect(service.save(subscription('second'))).toEqual({ kind: 'ok', value: 2 });

  rejectSecondNativeAttempt(database);
  const write = vi.spyOn(database, 'write');
  expectRefusal(recorder.record(live), 'not_committed');
  expect(database.isReady()).toBe(false);
  expectRefusal(recorder.record(live), 'unavailable');
  expect(readUnstartedTestEvent(sqliteTestEventQueue(database))).toEqual({ kind: 'unavailable' });
  expect(wake).not.toHaveBeenCalled();
  expect(write).toHaveBeenCalledTimes(1);
  const [scope] = write.mock.results;
  expect(scope?.type).toBe('throw');
  expectNativeFixtureConstraint(scope?.value);
  database.close();

  const recovered = open(path, 'existing');
  expect(readUnstartedTestEvent(sqliteTestEventQueue(recovered.database))).toEqual({ kind: 'empty' });
  const afterRollback = readback(recovered.database);
  expect(afterRollback.events.length).toBe(0);
  expect(afterRollback.attempts.length).toBe(0);
  expect(afterRollback.state?.last_sequence).toBe(0);
  expect(afterRollback.state?.last_recorded_at_ms).toBeNull();
  expect(recovered.recorder.record(live).kind).toBe('ok');
  const afterCommit = readback(recovered.database);
  expect(afterCommit.events).toHaveLength(1);
  expect(afterCommit.events[0]?.occurred_at_ms).toBe(start);
  expect(afterCommit.attempts).toHaveLength(2);
  expect(afterCommit.state?.last_sequence).toBe(1);
  expect(afterCommit.state?.last_recorded_at_ms).toBe(start);
});

function afterNativeCommit(path: string, effect: (database: DatabaseSync) => boolean, notice: () => void) {
  const exec: unknown = Reflect.get(DatabaseSync.prototype, 'exec');
  if (typeof exec !== 'function') throw new Error('Expected native SQLite exec');
  let commits = 0;
  const spy = vi.spyOn(DatabaseSync.prototype, 'exec').mockImplementation(function (this: DatabaseSync, sql) {
    const ownedScope = this.isTransaction && this.location() === path;
    Reflect.apply(exec, this, [sql]);
    if (!ownedScope || this.isTransaction || !effect(this)) return;

    commits++;
    notice();
  });

  return { hits: () => commits, restore: () => spy.mockRestore() };
}

function afterNativeEventCommit(path: string, notice: () => void) {
  return afterNativeCommit(
    path,
    (db) => db.prepare('SELECT last_sequence FROM event_state').get()?.last_sequence === 1,
    notice,
  );
}

function selectedFirstAttempt(path: string) {
  const { database, recorder } = open(path);
  const service = createSubscriptionService(sqliteSubscriptions(database), principal, live, () => start);
  expect(service.save(subscription('selected'))).toEqual({ kind: 'ok', value: 1 });
  expect(recorder.record(live).kind).toBe('ok');
  let received = 0;

  return {
    database,
    service,
    queue: sqliteTestEventQueue(database),
    receipts: () => received,
    receive: () => {
      received += 1;

      return Promise.resolve();
    },
  };
}

test('a candidate whose native first-attempt claim was lost reaches no receiver', async () => {
  const { queue, service, receive, receipts } = selectedFirstAttempt(
    join(temporaryWorkspace(), 'database.sqlite'),
  );
  let competingClaim: ReturnType<typeof queue.claimUnstarted> | undefined;
  const laterConsumer: typeof queue = {
    ...queue,
    readUnstarted(validate) {
      const read = queue.readUnstarted(validate);
      if (read.kind === 'ok') {
        const { event, subscription: selected } = read.work;
        competingClaim = queue.claimUnstarted(event.eventId, selected);
      }

      return read;
    },
  };

  expect((await runFirstTestEventAttempt(laterConsumer, service, receive, live)).kind).toBe('lost');
  expect(competingClaim).toBe('claimed');
  expect(receipts()).toBe(0);
  expect(readUnstartedTestEvent(queue).kind).toBe('empty');
});

test('revocation after native claim confirmation still refuses the isolated attempt', async () => {
  const { database, queue, service, receive, receipts } = selectedFirstAttempt(
    join(temporaryWorkspace(), 'database.sqlite'),
  );
  const observedClaim: typeof queue = {
    ...queue,
    claimUnstarted(eventId, selected) {
      const result = queue.claimUnstarted(eventId, selected);
      if (result === 'claimed') database.revokeAccess(Math.floor(start / 1_000));

      return result;
    },
  };

  expect((await runFirstTestEventAttempt(observedClaim, service, receive, live)).kind).toBe('ineligible');
  expect(receipts()).toBe(0);
});

test.each(['not_committed', 'unknown'] as const)(
  'a post-claim native expiry transition preserves its %s outcome without replay',
  async (outcome) => {
    const path = join(temporaryWorkspace(), 'database.sqlite');
    const { database, queue, receive, receipts } = selectedFirstAttempt(path);
    const expired = createSubscriptionService(
      sqliteSubscriptions(database),
      principal,
      live,
      () => start + minute,
    );
    if (outcome === 'not_committed') {
      database.write((access) =>
        access.run(`CREATE TEMP TRIGGER refuse_expiry BEFORE DELETE ON main.subscriptions
          WHEN EXISTS (SELECT 1 FROM main.first_attempts WHERE state = 'indeterminate')
          BEGIN SELECT RAISE(ABORT, 'Synthetic expiry rollback'); END`),
      );
    }
    const fault =
      outcome === 'unknown'
        ? afterNativeCommit(
            path,
            (db) => !db.prepare('SELECT 1 FROM subscriptions').get(),
            () => {
              throw new Error('Synthetic loss of expiry confirmation');
            },
          )
        : undefined;

    try {
      expect((await runFirstTestEventAttempt(queue, expired, receive, live)).kind).toBe(outcome);
    } finally {
      fault?.restore();
    }
    expect(fault?.hits() ?? 0).toBe(outcome === 'unknown' ? 1 : 0);
    expect(database.isReady()).toBe(false);
    expect(receipts()).toBe(0);
    database.close();

    const recovered = open(path, 'existing').database;
    const subscriptionRemains = recovered.write(
      (access) => access.all('SELECT 1 FROM subscriptions').length === 1,
    );
    expect(subscriptionRemains).toBe(outcome === 'not_committed');
    expect(readback(recovered).attempts[0]?.state).toBe('indeterminate');
    expect(readUnstartedTestEvent(sqliteTestEventQueue(recovered)).kind).toBe('empty');
  },
);

test.each(['unavailable', 'cancelled'] as const)(
  'a post-claim subscription lookup returns %s without releasing the claim',
  async (outcome) => {
    const path = join(temporaryWorkspace(), 'database.sqlite');
    const { database, queue, receive, receipts } = selectedFirstAttempt(path);
    const ownerStop = new AbortController();
    const service = createSubscriptionService(
      sqliteSubscriptions(database),
      principal,
      ownerStop.signal,
      () => start,
    );
    const observedClaim: typeof queue = {
      ...queue,
      claimUnstarted(eventId, selected) {
        const result = queue.claimUnstarted(eventId, selected);
        if (result === 'claimed') {
          if (outcome === 'unavailable') database.close();
          else ownerStop.abort();
        }

        return result;
      },
    };

    expect((await runFirstTestEventAttempt(observedClaim, service, receive, live)).kind).toBe(outcome);
    expect(receipts()).toBe(0);
    database.close();
    const recovered = open(path, 'existing').database;
    expect(readback(recovered).attempts[0]?.state).toBe('indeterminate');
    expect(readUnstartedTestEvent(sqliteTestEventQueue(recovered)).kind).toBe('empty');
  },
);

test('an already cancelled caller does not read or claim saved work', async () => {
  const { database, queue, service, receive, receipts } = selectedFirstAttempt(
    join(temporaryWorkspace(), 'database.sqlite'),
  );
  const write = vi.spyOn(database, 'write');

  expect((await runFirstTestEventAttempt(queue, service, receive, AbortSignal.abort())).kind).toBe(
    'cancelled',
  );
  expect(write.mock.calls.length).toBe(0);
  expect(receipts()).toBe(0);
  expect(readUnstartedTestEvent(queue).kind).toBe('ok');
});

test.each(['queue read', 'claim confirmation', 'subscription read'] as const)(
  'caller cancellation at %s prevents receipt without undoing a confirmed claim',
  async (stage) => {
    const { database, queue, receive, receipts } = selectedFirstAttempt(
      join(temporaryWorkspace(), 'database.sqlite'),
    );
    const stop = new AbortController();
    const service = createSubscriptionService(sqliteSubscriptions(database), principal, live, () => {
      if (stage === 'subscription read') stop.abort();

      return start;
    });
    const observedQueue: typeof queue = {
      ...queue,
      readUnstarted(validate) {
        const result = queue.readUnstarted(validate);
        if (result.kind === 'ok' && stage === 'queue read') stop.abort();

        return result;
      },
      claimUnstarted(eventId, selected) {
        const result = queue.claimUnstarted(eventId, selected);
        if (result === 'claimed' && stage === 'claim confirmation') stop.abort();

        return result;
      },
    };

    expect((await runFirstTestEventAttempt(observedQueue, service, receive, stop.signal)).kind).toBe(
      'cancelled',
    );
    expect(receipts()).toBe(0);
    expect(readUnstartedTestEvent(queue).kind).toBe(stage === 'queue read' ? 'ok' : 'empty');
  },
);

test('caller cancellation bounds the isolated receiver wait without replay', async () => {
  const { queue, service, receipts, receive } = selectedFirstAttempt(
    join(temporaryWorkspace(), 'database.sqlite'),
  );
  const stop = new AbortController();
  const reply = Promise.withResolvers<void>();
  let received = 0;
  let receivedSignal: AbortSignal | undefined;
  const pending = runFirstTestEventAttempt(
    queue,
    service,
    (_attempt, signal) => {
      received++;
      receivedSignal = signal;

      return reply.promise;
    },
    stop.signal,
  );

  try {
    expect(receivedSignal === stop.signal).toBe(true);
    stop.abort();
    expect(receivedSignal?.aborted).toBe(true);
    // The operation must settle even while the receiver's promise is still pending.
    expect((await pending).kind).toBe('cancelled');
    expect((await runFirstTestEventAttempt(queue, service, receive, live)).kind).toBe('empty');
    expect(received).toBe(1);
    expect(receipts()).toBe(0);
  } finally {
    reply.resolve();
  }
});

test('loss of native first-attempt claim confirmation fences and never dispatches or replays', async () => {
  const path = join(temporaryWorkspace(), 'database.sqlite');
  const { database, queue, service, receive, receipts } = selectedFirstAttempt(path);
  const fault = afterNativeCommit(
    path,
    (db) => db.prepare('SELECT state FROM first_attempts').get()?.state === 'indeterminate',
    () => {
      throw new Error('Synthetic loss of first-attempt confirmation');
    },
  );
  try {
    expect((await runFirstTestEventAttempt(queue, service, receive, live)).kind).toBe('unknown');
  } finally {
    fault.restore();
  }
  expect(fault.hits()).toBe(1);
  expect(database.isReady()).toBe(false);
  expect((await runFirstTestEventAttempt(queue, service, receive, live)).kind).toBe('unavailable');
  database.close();

  const recovered = open(path, 'existing').database;
  const recoveredService = createSubscriptionService(
    sqliteSubscriptions(recovered),
    principal,
    live,
    () => start,
  );
  expect(readback(recovered).attempts[0]?.state).toBe('indeterminate');
  expect(
    (await runFirstTestEventAttempt(sqliteTestEventQueue(recovered), recoveredService, receive, live)).kind,
  ).toBe('empty');
  expect(receipts()).toBe(0);
});

test('fixture wake follows native commit confirmation and scope release', () => {
  const path = join(temporaryWorkspace(), 'database.sqlite');
  const { database } = open(path);
  const service = createSubscriptionService(sqliteSubscriptions(database), principal, live, () => start);
  expect(service.save(subscription('selected'))).toEqual({ kind: 'ok', value: 1 });
  const order: string[] = [];
  const stop = new AbortController();
  const wake = vi.fn((): undefined => {
    database.readAccessCutoff();
    order.push('released');
  });
  const recorder = createTestEventRecorder(sqliteTestEventRecording(database), principal, () => start, wake);
  const nativeCommit = afterNativeEventCommit(path, () => {
    order.push('commit');
    stop.abort();
  });
  try {
    expect(recorder.record(stop.signal).kind).toBe('ok');
  } finally {
    nativeCommit.restore();
  }
  expect(stop.signal.aborted).toBe(true);
  expect(order).toEqual(['commit', 'released']);
  expect(wake).toHaveBeenCalledExactlyOnceWith();
});

test('lost native confirmation fences access until exclusive reopen and readback without repeating', () => {
  const path = join(temporaryWorkspace(), 'database.sqlite');
  const wake = vi.fn(() => undefined);
  const { database, recorder } = open(path, 'startup', wake);
  const service = createSubscriptionService(sqliteSubscriptions(database), principal, live, () => start);
  expect(service.save(subscription('selected'))).toEqual({ kind: 'ok', value: 1 });
  const write = vi.spyOn(database, 'write');
  const stop = new AbortController();
  const fault = afterNativeEventCommit(path, () => {
    stop.abort();
    throw new Error('Synthetic loss of commit confirmation');
  });
  try {
    expectRefusal(recorder.record(stop.signal), 'unknown');
  } finally {
    fault.restore();
  }
  expect(stop.signal.aborted).toBe(true);
  expect(fault.hits()).toBe(1);
  expect(database.isReady()).toBe(false);
  expectRefusal(recorder.record(live), 'unavailable');
  expect(readUnstartedTestEvent(sqliteTestEventQueue(database))).toEqual({ kind: 'unavailable' });
  expect(wake).not.toHaveBeenCalled();
  expect(service.cancel({ id: 'selected', generation: 1 })).toEqual({ kind: 'unavailable' });
  expect(() => database.readAccessCutoff()).toThrow('storage_unusable');
  expect(() => openSubscriptionDatabase(path, 'existing')).toThrow('storage_busy');
  expect(write).toHaveBeenCalledTimes(1);
  database.close();

  const recovered = open(path, 'existing');
  const saved = readback(recovered.database);
  expect(saved.events).toHaveLength(1);
  expect(saved.attempts).toHaveLength(1);
  expect(saved.events[0]?.event_id === saved.attempts[0]?.event_id).toBe(true);
  expect(saved.attempts[0]?.state).toBe('unstarted');
  expect(saved.state?.last_recorded_at_ms).toBe(start);
  const recoveredWork = readUnstartedTestEvent(sqliteTestEventQueue(recovered.database));
  if (recoveredWork.kind !== 'ok') throw new Error(recoveredWork.kind);
  expect(recoveredWork.work.event.eventId === saved.events[0]?.event_id).toBe(true);
  expect(recoveredWork.work.subscription).toEqual({ id: 'selected', generation: 1 });
  expectRefusal(recovered.recorder.record(live), 'rate-limited');
  expect(readback(recovered.database).events).toHaveLength(1);
});

test('pre-write cancellation does not start a scope, but cancellation after COMMIT cannot undo it', () => {
  const path = join(temporaryWorkspace(), 'database.sqlite');
  const { database, recorder } = open(path);
  const write = vi.spyOn(database, 'write');
  expectRefusal(recorder.record(AbortSignal.abort()), 'cancelled');
  expect(write).not.toHaveBeenCalled();

  const stop = new AbortController();
  const nativeCommit = afterNativeEventCommit(path, () => stop.abort());
  try {
    expect(recorder.record(stop.signal).kind).toBe('ok');
  } finally {
    nativeCommit.restore();
  }
  expect(stop.signal.aborted).toBe(true);
  expect(nativeCommit.hits()).toBe(1);
  expectRefusal(recorder.record(stop.signal), 'cancelled');
  expect(write).toHaveBeenCalledTimes(1);
  expect(readback(database).events).toHaveLength(1);
  expect(database.isReady()).toBe(true);
});
