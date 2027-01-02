import type { FirstTestEventAttemptPort } from '#src/events/first-test-attempt';
import type { TestEventAllocation, TestEventRecordingPort } from '#src/events/record-test-event';
import { StorageError, StorageWriteError } from '#src/storage/failure';
import type { openSubscriptionDatabase } from '#src/storage/subscription-database';
import { activeSubscriptionGenerations } from '#src/storage/subscription-operations';
import { validSubscriptionId } from '#src/subscriptions/service';

type Database = ReturnType<typeof openSubscriptionDatabase>;
type Access = Parameters<Parameters<Database['write']>[0]>[0];

const maxSavedBodyBytes = 262_144;
const savedBodyDecoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const unstartedQuery = `SELECT attempt.event_id, attempt.subscription_id, attempt.subscription_generation,
    event.name, event.occurred_at_ms,
    CASE WHEN octet_length(event.body) BETWEEN 1 AND ? THEN CAST(event.body AS BLOB) END AS bytes
  FROM first_attempts AS attempt LEFT JOIN events AS event ON event.event_id = attempt.event_id
  WHERE attempt.state = ? ORDER BY attempt.event_id, attempt.subscription_generation LIMIT 1`;

function isNonnegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function allocation(access: Access): TestEventAllocation {
  const rows = access.all(
    'SELECT singleton, installation_id, last_sequence, last_recorded_at_ms FROM event_state',
  );
  const [row] = rows;
  if (rows.length !== 1 || row?.singleton !== 1) throw new StorageError('storage_unusable');

  const { installation_id: installationId, last_sequence: lastSequence, last_recorded_at_ms: at } = row;
  if (typeof installationId !== 'string' || !isNonnegativeInteger(lastSequence)) {
    throw new StorageError('storage_unusable');
  }

  if (at !== null && !isNonnegativeInteger(at)) throw new StorageError('storage_unusable');

  if ((lastSequence === 0) !== (at === null)) throw new StorageError('storage_unusable');

  return { installationId, lastSequence, lastRecordedAt: at };
}

/** Translate only Event state and effects; the database owner confirms and releases the write. */
export function sqliteTestEventRecording(database: Database): TestEventRecordingPort {
  return {
    record(decide) {
      if (!database.isReady()) return { kind: 'unavailable' };

      try {
        return database.write((access) => {
          const decision = decide({
            ...allocation(access),
            selectActive: (principal, name, at) => activeSubscriptionGenerations(access, principal, name, at),
          });
          if (decision.kind !== 'record') return decision;

          const { sequence, event, attempts } = decision;
          const { eventId, name, occurredAt, body } = event;
          const state = access.run(
            'UPDATE event_state SET last_sequence = ?, last_recorded_at_ms = ? WHERE singleton = 1',
            sequence,
            occurredAt,
          );
          const [saved] = access.all(
            'INSERT INTO events (event_id, name, occurred_at_ms, body) VALUES (?, ?, ?, ?) RETURNING event_id, body',
            eventId,
            name,
            occurredAt,
            body,
          );
          if (state.changes !== 1 || saved?.event_id !== eventId || saved.body !== body) {
            throw new StorageError('storage_write_failed');
          }

          for (const { id, generation } of attempts) {
            access.run(
              'INSERT INTO first_attempts (event_id, subscription_id, subscription_generation, state) VALUES (?, ?, ?, ?)',
              eventId,
              id,
              generation,
              'unstarted',
            );
          }

          return { kind: 'ok', eventId: saved.event_id, body: saved.body };
        });
      } catch (error) {
        return { kind: error instanceof StorageWriteError ? error.outcome : 'operational-failure' };
      }
    },
  };
}

/** Read and conditionally claim a first attempt on the same exclusive native owner. */
export function sqliteTestEventQueue(database: Database): FirstTestEventAttemptPort {
  return {
    readUnstarted(validate) {
      if (!database.isReady()) return { kind: 'unavailable' };

      try {
        const [row] = database.write((access) => access.all(unstartedQuery, maxSavedBodyBytes, 'unstarted'));
        if (!row) return { kind: 'empty' };

        const { event_id: eventId, name, occurred_at_ms: occurredAt, bytes } = row;
        const { subscription_id: id, subscription_generation: generation } = row;
        if (
          typeof eventId !== 'string' ||
          typeof name !== 'string' ||
          !isNonnegativeInteger(occurredAt) ||
          !(bytes instanceof Uint8Array) ||
          !validSubscriptionId(id) ||
          !isNonnegativeInteger(generation) ||
          generation === 0
        ) {
          return { kind: 'operational-failure' };
        }

        const event = { eventId, name, occurredAt, body: savedBodyDecoder.decode(bytes) };
        if (!validate(event)) return { kind: 'operational-failure' };

        return { kind: 'ok', work: { event, subscription: { id, generation } } };
      } catch {
        return { kind: 'operational-failure' };
      }
    },
    claimUnstarted(eventId, { id, generation }) {
      if (!database.isReady()) return 'unavailable';

      try {
        return database.write((access) => {
          // A claim may outlive this process. No subsequent path treats it as unstarted.
          const claim = access.run(
            `UPDATE first_attempts SET state = ?
            WHERE event_id = ? AND subscription_id = ? AND subscription_generation = ? AND state = ?`,
            'indeterminate',
            eventId,
            id,
            generation,
            'unstarted',
          );

          return claim.changes === 1 ? 'claimed' : 'lost';
        });
      } catch (error) {
        return error instanceof StorageWriteError ? error.outcome : 'operational-failure';
      }
    },
  };
}
