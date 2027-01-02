import { join } from 'node:path';
import { expect, onTestFinished, test, vi } from 'vitest';
import { createTestEventRecorder, readUnstartedTestEvent } from '@/events/record-test-event.js';
import type { TestEventRecord } from '@/events/test-event.js';
import { openSubscriptionDatabase } from '@/storage/subscription-database.js';
import { sqliteSubscriptions } from '@/storage/subscription-operations.js';
import { sqliteTestEventQueue, sqliteTestEventRecording } from '@/storage/test-event-operations.js';
import { createSubscriptionService } from '@/subscriptions/service.js';
import { temporaryWorkspace } from '@tests/helpers/workspace.js';

const principal = 'synthetic-owner';
const start = 1_800_000_000_000;
const live = new AbortController().signal;

function open(path: string, mode: 'startup' | 'existing' = 'startup') {
  const database = openSubscriptionDatabase(path, mode);
  onTestFinished(database.close);

  return database;
}

function selectSubscription(database: ReturnType<typeof open>, id: string) {
  const service = createSubscriptionService(sqliteSubscriptions(database), principal, live, () => start);

  return service.save({
    id,
    name: 'server.test',
    arguments: {},
    url: 'https://receiver.invalid/synthetic',
    secret: `whsec_${btoa('x'.repeat(24))}`,
    createdAt: start - 1,
    expiresAt: start + 60_000,
  });
}

function savedEffects(database: ReturnType<typeof open>) {
  const [row] = database.write((access) =>
    access.all(`SELECT total_changes() AS changes, last_sequence AS sequence, last_recorded_at_ms AS recordedAt,
      (SELECT count(*) FROM events) AS events, (SELECT count(*) FROM first_attempts) AS attempts
      FROM event_state`),
  );

  return row;
}

function recordSelected(database: ReturnType<typeof open>) {
  expect(selectSubscription(database, 'selected')).toEqual({ kind: 'ok', value: 1 });
  const recorder = createTestEventRecorder(sqliteTestEventRecording(database), principal, () => start);
  const recorded = recorder.record(live);
  if (recorded.kind !== 'ok') throw new Error(recorded.kind);

  return recorded;
}

function readWithValidationCount(database: ReturnType<typeof open>) {
  const queue = sqliteTestEventQueue(database);
  let validatorCalls = 0;
  const result = readUnstartedTestEvent({
    readUnstarted(validate) {
      return queue.readUnstarted((event): event is TestEventRecord => {
        validatorCalls += 1;
        return validate(event);
      });
    },
  });

  return { result, validatorCalls };
}

test('a failed post-commit wake preserves the original Event, unstarted work and rate window', () => {
  const path = join(temporaryWorkspace(), 'database.sqlite');
  const database = open(path);
  expect(selectSubscription(database, 'selected')).toEqual({ kind: 'ok', value: 1 });
  const observations: ReturnType<typeof readUnstartedTestEvent>[] = [];
  const wake = vi.fn(() => {
    observations.push(readUnstartedTestEvent(sqliteTestEventQueue(database)));
    throw new Error('Synthetic wake failure');
  });
  const recorder = createTestEventRecorder(sqliteTestEventRecording(database), principal, () => start, wake);

  const recorded = recorder.record(live);
  if (recorded.kind !== 'ok') throw new Error(recorded.kind);
  expect(wake).toHaveBeenCalledExactlyOnceWith();
  const [woken] = observations;
  if (woken?.kind !== 'ok') throw new Error('Expected the committed work in the wake');
  expect(woken.work.event.eventId === recorded.eventId).toBe(true);
  expect(Buffer.from(woken.work.event.body).equals(Buffer.from(recorded.body))).toBe(true);
  expect(woken.work.subscription).toEqual({ id: 'selected', generation: 1 });
  expect(recorder.record(live)).toEqual({ kind: 'rate-limited' });
  expect(wake).toHaveBeenCalledTimes(1);
  expect(savedEffects(database)).toMatchObject({ sequence: 1, recordedAt: start, events: 1, attempts: 1 });
  database.close();

  const recovered = open(path, 'existing');
  const beforeRead = savedEffects(recovered);
  const { result: work, validatorCalls } = readWithValidationCount(recovered);
  if (work.kind !== 'ok') throw new Error(work.kind);
  expect(validatorCalls).toBe(1);
  expect(work.work.event.eventId === recorded.eventId).toBe(true);
  expect(Buffer.from(work.work.event.body).equals(Buffer.from(recorded.body))).toBe(true);
  expect(work.work.event.body.includes('"summary":"Test Event recorded."')).toBe(true);
  expect(work.work.subscription).toEqual(woken.work.subscription);
  const [saved] = recovered.write((access) =>
    access.all(
      `SELECT CAST(body AS BLOB) AS bytes, state FROM events
      JOIN first_attempts USING (event_id) WHERE event_id = ?`,
      recorded.eventId,
    ),
  );
  const bytes = saved?.bytes;
  if (!(bytes instanceof Uint8Array)) throw new Error('Expected the saved Event bytes');
  expect(Buffer.from(bytes).equals(Buffer.from(work.work.event.body))).toBe(true);
  expect(saved?.state).toBe('unstarted');
  expect(savedEffects(recovered)).toEqual(beforeRead);

  const next = createTestEventRecorder(sqliteTestEventRecording(recovered), principal, () => start + 59_999);
  expect(next.record(live)).toEqual({ kind: 'rate-limited' });
  expect(savedEffects(recovered)).toEqual(beforeRead);
});

test('a subscriberless confirmed Event yields no wake or work after reopen', () => {
  const path = join(temporaryWorkspace(), 'database.sqlite');
  const database = open(path);
  const wake = vi.fn(() => undefined);
  const recorder = createTestEventRecorder(sqliteTestEventRecording(database), principal, () => start, wake);
  expect(recorder.record(live).kind).toBe('ok');
  expect(wake).not.toHaveBeenCalled();
  database.close();

  const recovered = open(path, 'existing');
  expect(readUnstartedTestEvent(sqliteTestEventQueue(recovered))).toEqual({ kind: 'empty' });
  expect(savedEffects(recovered)).toMatchObject({ sequence: 1, events: 1, attempts: 0 });
});

test.each(['completed', 'indeterminate'])(
  'an already attempted %s row is not recovered as unstarted',
  (state) => {
    const path = join(temporaryWorkspace(), 'database.sqlite');
    const database = open(path);
    const recorded = recordSelected(database);
    database.write((access) =>
      access.run('UPDATE first_attempts SET state = ? WHERE event_id = ?', state, recorded.eventId),
    );
    database.close();

    const recovered = open(path, 'existing');
    const queue = sqliteTestEventQueue(recovered);
    const beforeRead = savedEffects(recovered);
    expect(readUnstartedTestEvent(queue)).toEqual({ kind: 'empty' });
    expect(savedEffects(recovered)).toEqual(beforeRead);
  },
);

test('an otherwise valid body must name its own saved Event', () => {
  const path = join(temporaryWorkspace(), 'database.sqlite');
  const database = open(path);
  const recorded = recordSelected(database);
  const otherId = `${recorded.eventId.startsWith('a') ? 'b' : 'a'}${recorded.eventId.slice(1)}`;
  database.write((access) =>
    access.run(
      'UPDATE events SET body = json_set(body, ?, ?) WHERE event_id = ?',
      '$.eventId',
      otherId,
      recorded.eventId,
    ),
  );
  database.close();

  const recovered = open(path, 'existing');
  expect(readUnstartedTestEvent(sqliteTestEventQueue(recovered))).toEqual({ kind: 'operational-failure' });
  expect(recovered.isReady()).toBe(true);
});

test('a saved Event refuses a summary other than the fixed server-generated text', () => {
  const path = join(temporaryWorkspace(), 'database.sqlite');
  const database = open(path);
  const recorded = recordSelected(database);
  database.write((access) =>
    access.run(
      'UPDATE events SET body = json_set(body, ?, ?) WHERE event_id = ?',
      '$.data.summary',
      'Different synthetic summary.',
      recorded.eventId,
    ),
  );
  database.close();

  const recovered = open(path, 'existing');
  const beforeRead = savedEffects(recovered);
  const { result, validatorCalls } = readWithValidationCount(recovered);
  expect(result.kind).toBe('operational-failure');
  expect(validatorCalls).toBe(1);
  expect(savedEffects(recovered)).toEqual(beforeRead);
});

test.each([
  ['empty', ''],
  ['outside the ID alphabet', 'synthetic.reference'],
  ['overlong', 's'.repeat(129)],
])('a saved subscription reference that is %s is not handed off', (_case, id) => {
  const path = join(temporaryWorkspace(), 'database.sqlite');
  const database = open(path);
  const recorded = recordSelected(database);
  database.write((access) =>
    access.run('UPDATE first_attempts SET subscription_id = ? WHERE event_id = ?', id, recorded.eventId),
  );
  database.close();

  const recovered = open(path, 'existing');
  const beforeRead = savedEffects(recovered);
  expect(readUnstartedTestEvent(sqliteTestEventQueue(recovered)).kind).toBe('operational-failure');
  expect(savedEffects(recovered)).toEqual(beforeRead);
});

function replaceSavedBody(database: ReturnType<typeof open>, eventId: string, data: Uint8Array) {
  // Use only the disposable owned store to represent bytes that ordinary recording cannot create.
  database.write((access) => {
    access.run('PRAGMA ignore_check_constraints = ON');
    access.run('UPDATE events SET body = CAST(? AS TEXT) WHERE event_id = ?', data, eventId);
    access.run('PRAGMA ignore_check_constraints = OFF');
  });
}

test('invalid saved UTF-8 is not replaced before the body is handed off', () => {
  const database = open(join(temporaryWorkspace(), 'database.sqlite'));
  const recorded = recordSelected(database);
  const data = Buffer.from(recorded.body);
  const summary = data.indexOf('Test Event recorded.');
  expect(summary).toBeGreaterThan(0);
  data[summary] = 0xff;
  replaceSavedBody(database, recorded.eventId, data);

  const { result, validatorCalls } = readWithValidationCount(database);
  expect(result.kind).toBe('operational-failure');
  expect(validatorCalls).toBe(0);
});

test('readback refuses excess UTF-8 bytes even when the saved body fits by character count', () => {
  const database = open(join(temporaryWorkspace(), 'database.sqlite'));
  const recorded = recordSelected(database);
  const body = recorded.body.replace('Test Event recorded.', 'é'.repeat(131_072));
  const data = Buffer.from(body);
  expect(body.length).toBeLessThan(262_144);
  expect(data.byteLength).toBeGreaterThan(262_144);
  replaceSavedBody(database, recorded.eventId, data);

  const { result, validatorCalls } = readWithValidationCount(database);
  expect(result.kind).toBe('operational-failure');
  expect(validatorCalls).toBe(0);
});
