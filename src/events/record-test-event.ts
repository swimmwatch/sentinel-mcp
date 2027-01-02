import { createTestEvent, type TestEventRecord, validTestEventTime } from '#src/events/test-event';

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

/** Record a server-generated Event; the trusted context stays separate from the fieldless operation. */
export function createTestEventRecorder(store: TestEventRecordingPort, principal: string, now = Date.now) {
  return {
    record(signal: AbortSignal): RecordTestEventResult {
      if (signal.aborted) return { kind: 'cancelled' };

      return store.record(({ installationId, lastSequence, lastRecordedAt, selectActive }) => {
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

        return { kind: 'record', sequence, event, attempts };
      });
    },
  };
}

export type TestEventRecorder = ReturnType<typeof createTestEventRecorder>;
