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
  readonly kind: Exclude<ClaimOutcome, 'claimed'> | 'attempted' | 'empty' | 'ineligible' | 'receiver-failed';
}

/** Attempt just one saved Event. The only receiver is supplied by the isolated composition. */
export async function runFirstTestEventAttempt(
  queue: FirstTestEventAttemptPort,
  subscriptions: Pick<SubscriptionService, 'readCurrentSigningSecret'>,
  receive: (attempt: SignedTestEvent) => Promise<void>,
): Promise<AttemptOutcome> {
  try {
    const saved = readUnstartedTestEvent(queue);
    if (saved.kind !== 'ok') return { kind: saved.kind };

    const { event, subscription } = saved.work;
    const claimed = queue.claimUnstarted(event.eventId, subscription);
    if (claimed !== 'claimed') return { kind: claimed };

    // Neither check grants permission to contact an address. The lookup is local and owner-scoped.
    const current = subscriptions.readCurrentSigningSecret(subscription.id, event.name);
    if (current.kind !== 'ok') return { kind: 'operational-failure' };

    const signing = current.value;
    if (signing?.generation !== subscription.generation) return { kind: 'ineligible' };

    const attempt = signTestEvent(event, subscription.id, signing);
    try {
      await receive(attempt);
    } catch {
      return { kind: 'receiver-failed' };
    }

    return { kind: 'attempted' };
  } catch {
    return { kind: 'operational-failure' };
  }
}
