# 06: Verify either allowed signing key during rotation

**What to build:** An isolated receiver can verify a first-attempt request with either allowed key while a synthetic subscription is rotating, and only with the current key once overlap ends. Rotation does not change the Event identity, body or subscription generation.

**Blocked by:** [05: Verify one signed first attempt in the isolated receiver](05-verify-one-signed-synthetic-attempt.md).

**Status:** ready-for-agent

## Inputs and ownership

- [Attempt-time rotation and signature](../spec.md#L50-L53) and [independent rotation evidence](../spec.md#L59-L67). Use the [SNT-13 observation and deadline rules](../../../src/subscriptions/service.ts#L278-L308), [persisted rotation cases](../../../tests/integration/subscription-store.test.ts#L224-L299), and the fixture and verifier integrated by 05. No new clock source, grace interval or storage for subscription keys.
- Expected changes: `src/events/first-test-attempt.ts`, `src/delivery/sign-test-event.ts` and `tests/integration/http-events.test.ts` as needed. This ticket owns only attempt-time overlap on the existing first-attempt path. The verifier belongs only to test tooling. Reuse 05's exact wire format and the current subscription owner's result rather than copying keys at recording time.

## Acceptance criteria

- [ ] Record before a synthetic refresh on the same generation. During the existing overlap deadline, the byte-identical first-attempt request carries a signature for the current key and the still-allowed previous key. The independent receiver verifies the same request using each key separately. The saved ID, bytes and subscription generation are unchanged.
- [ ] For an unstarted first attempt at or after the expiry of overlap, the receiver verifies with the current key and refuses the previous key. Verify non-overlap independently; do not extend the existing deadline or repeat the same attempted work to obtain this evidence. Production still has no callback or receiver path.

## Required focused evidence

Run the isolated HTTP Events and native subscription store integration suites. Use a controlled clock and a distinct unstarted Event per first-attempt case. Capture only sanitized verification outcomes. Apply the [common handoff and review gates](../ticket-map.md#mandatory-checks-and-review).
