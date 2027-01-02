# 04: Keep verified subscriptions across restart

**What to build:** In the isolated SDK verification fixture, a confirmed subscription can be reopened and renewed with the same generation. Ended subscriptions stay ended, and a persistence error cannot yield a success response.

**Blocked by:** [03: Migrate without losing stored state](03-safe-migrations.md).

**Status:** resolved

## Inputs and ownership

- [Specification: subscription state](../spec.md#L43-L46), [SNT-65 handoff](../spec.md#snt-65-handoff-for-remaining-operations), [native evidence](../../../docs/engineering/test-traceability.md#future-storage-and-delivery-evidence), [pinned SDK facts](../task.md#L27-L33) and [ADR 0004](../../../docs/adr/0004-send-events-from-our-own-queue.md#L1-L14).
- [In-memory SDK input and client fixture](../../../tests/integration/events.test.ts#L14-L40) and [HTTP readiness composition](../../../src/mcp/http/run-http.ts#L101-L137). Use the private schema, generation allocation and authoritative transaction contract from 02–03. Reuse the pinned SDK `WebhookSubscriptionStore` and `webhookSender` seams.
- Expected changes: the named subscription service and its service-owned Forms, the SDK store adapter with a strict boundary DTO where it accepts input, a narrow typed subscription persistence adapter and `tests/integration/subscription-store.test.ts`. Own only subscription operations and their native statements; 05 owns revocation. Do not edit the shared database opener, command, HTTP gate, shared helpers or another ticket's module. Coordinate exact graph entries with the integrator. 06 connects this to the shipped HTTP registry without enabling traffic.

## Acceptance criteria

- [x] With the real pinned SDK and an in-process synthetic challenge response, confirmation follows a known commit on disposable native SQLite. Read back committed state and reopen with active, cancelled and expired cases: only the active subscription remains active, and expiry ends it at its deadline.
- [x] A refresh retains the application generation and grants no more than 24 hours, honoring a shorter grant. A verified subscription after cancellation or expiry has a new durable generation even if the SDK returns the same protocol identity.
- [x] Rotating a secret retains the previous one for the SDK's five-minute window. Controlled time shows both are eligible inside the window and only the current one at and after its end. Reopening across the window preserves the existing deadline, not a renewed overlap.
- [x] Strict DTO rejection leaves storage untouched. The service runs its real Form for both direct and adapter calls; only a complete valid cleaned value passes through the narrow write port. Prove a stale or competing generation is refused and enforce native constraints in the same synchronous transaction as the dependent write, with only read access supplied to state checks.
- [x] Induce a deterministic local rollback and a controlled unknown outcome separately: no false SDK success, no partial write or other-owner effect, and no affected admission or repeat after uncertainty until verified recovery and reread. Liveness stays separate. Distinguish native SQLite observations from application mapping fakes and the SDK fixture. No external DNS, real destination, credential disclosure or packaged path to a synthetic fault.

## Focused evidence and self-check

Initial implementation `be34eac7ac7cf152e1055c52bb7fdf9f80582c05` on `e19cb247e2d70eec9d205c9b2327ac5fccd5c897`. Reported 13/13 ticket cases, 455/455 unit/integration excluding the not-yet-wired exact context test and 23/23 inherited distribution checks. Local type/lint checks used the exact temporary graph overlay. The initial local full run failed on the missing context entries; it is not the integrated gate.

| Rule | Code | Observing check or limit |
| --- | --- | --- |
| Strict SDK DTO then service-owned Forms, with a cleaned-only typed write port. | [SDK store adapter](../../../src/mcp/http/webhook-store.ts), [subscription service](../../../src/subscriptions/service.ts) and [native operations](../../../src/storage/subscription-operations.ts). | The [subscription suite](../../../tests/integration/subscription-store.test.ts) distinguishes DTO, direct Form and adapter refusals, branded cleaned values, native state checks and writes in the same scope, and invalid input without storage access. |
| Confirmed native persistence, renewal, expiry and exclusive generation. | The pinned adapter associates observed SDK records with durable generations; the service checks the lifetime and the native operation also constrains owner, ID and generation. | Real SDK in-process synthetic challenge; commit and reread, restart/renewal, shorter and maximum grants, expiry at the boundary, cancellation and new generation, stale transition and other-owner refusal. |
| Rotation persists the previous secret and its deadline, without extension on restart. | The service validates rotation and the native adapter translates the existing G2 rows. | Controlled real SDK fixture observes overlap, reopen, renewal and expiry without signing or delivering an application event. |
| Verified rollback and unknown outcome remain distinct; no success or retry on uncertainty. | G2 shared scoped transaction and native read/row checks; SDK maps only safe outcomes. | Native constraint followed by proved rollback; separately the fixture masks the response after an actual COMMIT, observes fencing and exclusivity, and recovers via reopen and authoritative reread without retry. No crash claim; liveness remains the inherited HTTP seam. |
| No shipped SDK wiring, callback or test override. | Only named service, storage and SDK contract edges, with exact build-context and native-test compatibility entries. | Directed fixtures and the exact filtered context at integration; all SDK challenges run in process with synthetic outcomes, not over a socket. |

## Review and final evidence

Correction `ba5307a415816005b032291787c4551c39994e39` passed 218/218 focused checks (20 subscription cases), with seven regression-first failures recorded. Native reads scope full rows to the owner before decoding; global collision detection returns existence only. Observed expiry and rotation end persist in the existing transaction, so reopening at a corrected earlier clock does not reopen those observed deadlines. No guarantee is made about an elapsed deadline the store did not observe. The pinned SDK rejects a stale generation without substituting a new one; a later authoritative observation can renew or cancel the current generation. The combined checked code `00d9e2fc5bc854d86685fb8976fc5416321ed5f3` passed the [G3 gate](../task.md#g3-durable-subscriptions-and-local-access-revocation), and both review axes closed. The SDK fixture is not shipped HTTP Events wiring.
