import {
  createTestEvent,
  testEventName,
  type TestEventRecord,
  validTestEventEnvelope,
  validTestEventTime,
} from '#src/events/test-event';

const recordingWindowMs = 60_000;

export interface TestEventAllocation {
  readonly installationId: string;
  readonly lastSequence: number;
  readonly lastRecordedAt: number | null;
}

interface SelectedGeneration {
  readonly id: string;
  readonly generation: number;
}

interface RecordingRead extends TestEventAllocation {
  readonly selectActive: (
    principal: string,
    name: TestEventRecord['name'],
    at: number,
  ) => readonly SelectedGeneration[];
}

interface Refusal {
  readonly kind: 'cancelled' | 'operational-failure' | 'rate-limited';
}

type Decision =
  | Refusal
  | {
      readonly kind: 'record';
      readonly sequence: number;
      readonly event: TestEventRecord;
      readonly attempts: readonly SelectedGeneration[];
    };

export type RecordTestEventResult =
  | { readonly kind: 'ok'; readonly eventId: string; readonly body: string }
  | Refusal
  | { readonly kind: 'not_committed' | 'unknown' | 'unavailable' };

export interface TestEventRecordingPort {
  readonly record: (decide: (read: RecordingRead) => Decision) => RecordTestEventResult;
}

interface SavedEvent extends Omit<TestEventRecord, 'name'> {
  readonly name: string;
}

type ReadUnstartedResult =
  | {
      readonly kind: 'ok';
      readonly work: { readonly event: TestEventRecord; readonly subscription: SelectedGeneration };
    }
  | { readonly kind: 'empty' | 'operational-failure' | 'unavailable' };

export interface TestEventQueuePort {
  readonly readUnstarted: (validate: (event: SavedEvent) => event is TestEventRecord) => ReadUnstartedResult;
}

function validSavedEvent(event: SavedEvent): event is TestEventRecord {
  if (event.name !== testEventName) return false;

  try {
    const envelope: unknown = JSON.parse(event.body);

    return (
      typeof envelope === 'object' &&
      envelope !== null &&
      'eventId' in envelope &&
      envelope.eventId === event.eventId &&
      validTestEventEnvelope(envelope, event.occurredAt)
    );
  } catch {
    return false;
  }
}

/** Find one saved candidate without changing its state or authorizing a delivery. */
export function readUnstartedTestEvent(store: TestEventQueuePort): ReadUnstartedResult {
  return store.readUnstarted(validSavedEvent);
}

/** Record a server-generated Event; the trusted context stays separate from the fieldless operation. */
export function createTestEventRecorder(
  store: TestEventRecordingPort,
  principal: string,
  now = Date.now,
  fixtureWake?: () => undefined,
) {
  return {
    record(signal: AbortSignal): RecordTestEventResult {
      if (signal.aborted) return { kind: 'cancelled' };

      let hasAttempts = false;
      const result = store.record(({ installationId, lastSequence, lastRecordedAt, selectActive }) => {
        const at = now();
        if (signal.aborted) return { kind: 'cancelled' };

        if (principal === '' || !validTestEventTime(at)) return { kind: 'operational-failure' };

        // The owned installation has one configured principal. A backwards clock does not reopen its window.
        if (lastRecordedAt !== null && at - lastRecordedAt < recordingWindowMs)
          return { kind: 'rate-limited' };

        const sequence = lastSequence + 1;
        const event = createTestEvent(installationId, sequence, at);
        if (!event) return { kind: 'operational-failure' };

        const attempts = selectActive(principal, event.name, at);
        if (signal.aborted) return { kind: 'cancelled' };

        hasAttempts = attempts.length > 0;

        return { kind: 'record', sequence, event, attempts };
      });
      if (result.kind === 'ok' && hasAttempts) {
        try {
          fixtureWake?.();
        } catch {
          // A missed hint leaves the confirmed recording and durable queue unchanged.
        }
      }

      return result;
    },
  };
}

export type TestEventRecorder = ReturnType<typeof createTestEventRecorder>;
