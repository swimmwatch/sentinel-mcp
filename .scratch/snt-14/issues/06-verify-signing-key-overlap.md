# 06: Verify either allowed signing key during rotation

**What to build:** An isolated receiver can verify a first-attempt request with either allowed key while a synthetic subscription is rotating, and only with the current key once overlap ends. Rotation does not change the Event identity, body or subscription generation.

**Blocked by:** [05: Verify one signed first attempt in the isolated receiver](05-verify-one-signed-synthetic-attempt.md).

**Status:** resolved

## Inputs and ownership

- [Attempt-time rotation and signature](../spec.md#L50-L53) and [independent rotation evidence](../spec.md#L59-L67). Use the [SNT-13 observation and deadline rules](../../../src/subscriptions/service.ts#L278-L308), [persisted rotation cases](../../../tests/integration/subscription-store.test.ts#L224-L299), and the fixture and verifier integrated by 05. No new clock source, grace interval or storage for subscription keys.
- Expected changes: `src/events/first-test-attempt.ts`, `src/delivery/sign-test-event.ts` and `tests/integration/http-events.test.ts` as needed. This ticket owns only attempt-time overlap on the existing first-attempt path. The verifier belongs only to test tooling. Reuse 05's exact wire format and the current subscription owner's result rather than copying keys at recording time.

## Acceptance criteria

- [x] Record before a synthetic refresh on the same generation. During the existing overlap deadline, the byte-identical first-attempt request carries a signature for the current key and the still-allowed previous key. The independent receiver verifies the same request using each key separately. The saved ID, bytes and subscription generation are unchanged.
- [x] For an unstarted first attempt at or after the expiry of overlap, the receiver verifies with the current key and refuses the previous key. Verify non-overlap independently; do not extend the existing deadline or repeat the same attempted work to obtain this evidence. Production still has no callback or receiver path.

## Required focused evidence

Run the isolated HTTP Events and native subscription store integration suites. Use a controlled clock and a distinct unstarted Event per first-attempt case. Capture only sanitized verification outcomes. Apply the [common handoff and review gates](../ticket-map.md#mandatory-checks-and-review).

## Rule self-check

| Rule | Code | Test |
| --- | --- | --- |
| Take signing material, time and generation from the matching active owner/type lifetime after claiming the saved first attempt. Keep secrets out of the Event and queue; expose no address or deadline in the projection. | [Subscription signing projection](../../../src/subscriptions/service.ts#L372-L401) and [existing claim and generation check](../../../src/events/first-test-attempt.ts#L44-L76). No storage schema change. | [HTTP Events](../../../tests/integration/http-events.test.ts#L324-L391) records before refresh and compares the stored generation. The same suite refuses foreign, wrong-type, expired, cancelled, revoked, missing and replaced lifetimes. |
| Reuse persisted SNT-13 observation and its strict expiry. Include the previous key only before the existing deadline, without a new clock, grace period or storage. | [Existing durable observation](../../../src/subscriptions/service.ts#L289-L308) filters the row before the signing projection reads it. | [HTTP Events](../../../tests/integration/http-events.test.ts#L324-L391) checks the stored deadline and uses a fresh owned store and unstarted Event per case: 1 ms before, exactly at, and 1 ms after. Both keys work before; the previous key receives a bad-signature refusal at and after. The [native rotation witness](../../../tests/integration/subscription-store.test.ts#L224-L299) covers strict expiry, restart, refresh without extension and persistent scrubbing. |
| One attempt carries the same saved bytes and Event ID, with SDK-compatible headers and one `v1` HMAC-SHA256 value per allowed key. Verify each key independently against the same captured in-memory request. | [Existing first-attempt path](../../../src/events/first-test-attempt.ts) passes the saved Event unchanged to the [Node signer](../../../src/delivery/sign-test-event.ts#L12-L44). There is no new runtime dependency or verifier. | [HTTP Events](../../../tests/integration/http-events.test.ts#L324-L391) checks exact bytes, identity and signature count, and passes a clone of the same captured request to the locked SDK verifier with one key per call. The existing current-only and size witnesses still pass. |
| Do not replay a claimed attempt or bind a product receiver or sender. Keep the shipped callback boundary closed and retain only sanitized outcomes. | The [first-attempt path](../../../src/events/first-test-attempt.ts) still claims once. Only the fixture supplies the receiver; no HTTP, Bootstrap, policy or diagnostic change. | The [rotation witness](../../../tests/integration/http-events.test.ts#L324-L391) observes one receipt and an empty unstarted queue without reattempting; it compares safe booleans and counts. The separate [closed-path witness](../../../tests/integration/http-events.test.ts#L498-L533) refuses callbacks before store access. No live destination, connection or delivery is verified. |

## Focused receipt

- The targeted Vitest `--maxWorkers=1` baseline run failed only the before-deadline witness (exit 1). The independent verifier refused the previous key and the request had only one signature. The at-deadline and after-deadline witnesses passed on that baseline.
- Both named suites passed with `--maxWorkers=1` (41 tests, exit 0). Bounded local static checks and their exits, including the corrected format check, are in the separate sanitized ticket receipt. The Task integrator owns shared guides, the full gate and review.

## G5 gate and whole-Task review

Final checked head `5ca752cee1dc36d178809d8062c5c7f92b40531b` including main `9ae5d66ee813fae3b6d1fd0ab67240f9c19f9644`: offline `npm run check` exited 0 in 56.114 seconds with 636 unit/integration and 29 distribution cases; Git checks exited 0. Neither whole-Task reviewer found a G5 issue or a Critical/Major issue. Two earlier Minors, one shared by both axes, are [listed in the Task receipt](../task.md#whole-task-minors-outside-g5), not marked fixed. See the [G5 receipt](../task.md#g5-verify-the-existing-signing-key-overlap-in-process) for Dot's integrated-gate boundary and cleanup. The rotation witness is in-process only; real destination, connection-time checks and delivery remain deferred and unverified. No separate product check or PR was started.
