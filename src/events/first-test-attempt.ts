import { type SignedTestEvent, signTestEvent } from '#src/delivery/sign-test-event';
import { readUnstartedTestEvent, type TestEventQueuePort } from '#src/events/record-test-event';
import type { SubscriptionService } from '#src/subscriptions/service';

type ClaimOutcome = 'claimed' | 'lost' | 'not_committed' | 'operational-failure' | 'unavailable' | 'unknown';

export interface FirstTestEventAttemptPort extends TestEventQueuePort {
  readonly claimUnstarted: (
    eventId: string,
    subscription: { readonly id: string; readonly generation: number },
  ) => ClaimOutcome;
}

interface AttemptOutcome {
  readonly kind:
    Exclude<ClaimOutcome, 'claimed'> | 'attempted' | 'cancelled' | 'empty' | 'ineligible' | 'receiver-failed';
}

type TestEventReceiver = (attempt: SignedTestEvent, signal: AbortSignal) => Promise<void>;

async function waitForReceiver(attempt: SignedTestEvent, receive: TestEventReceiver, signal: AbortSignal) {
  const cancelled = Promise.withResolvers<'cancelled'>();
  const onAbort = () => cancelled.resolve('cancelled');
  signal.addEventListener('abort', onAbort, { once: true });
  try {
    return await Promise.race([cancelled.promise, receive(attempt, signal).then(() => 'attempted' as const)]);
  } catch {
    return signal.aborted ? 'cancelled' : 'receiver-failed';
  } finally {
    signal.removeEventListener('abort', onAbort);
  }
}

/** Attempt just one saved Event. The only receiver is supplied by the isolated composition. */
export async function runFirstTestEventAttempt(
  queue: FirstTestEventAttemptPort,
  subscriptions: Pick<SubscriptionService, 'readCurrentSigningSecret'>,
  receive: TestEventReceiver,
  signal: AbortSignal,
): Promise<AttemptOutcome> {
  if (signal.aborted) return { kind: 'cancelled' };

  try {
    const saved = readUnstartedTestEvent(queue);
    if (saved.kind !== 'ok') return { kind: saved.kind };

    if (signal.aborted) return { kind: 'cancelled' };

    const { event, subscription } = saved.work;
    const claimed = queue.claimUnstarted(event.eventId, subscription);
    if (claimed !== 'claimed') return { kind: claimed };

    if (signal.aborted) return { kind: 'cancelled' };

    // Neither check grants permission to contact an address. The lookup is local and owner-scoped.
    const current = subscriptions.readCurrentSigningSecret(subscription.id, event.name);
    switch (current.kind) {
      case 'ok':
        break;
      case 'cancelled':
      case 'not_committed':
      case 'unavailable':
      case 'unknown':
        return { kind: current.kind };
      default:
        return { kind: 'operational-failure' };
    }

    if (signal.aborted) return { kind: 'cancelled' };

    const signing = current.value;
    if (signing?.generation !== subscription.generation) return { kind: 'ineligible' };

    const attempt = signTestEvent(event, subscription.id, signing);

    return { kind: await waitForReceiver(attempt, receive, signal) };
  } catch {
    return { kind: 'operational-failure' };
  }
}
