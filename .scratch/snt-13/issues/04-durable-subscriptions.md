# 04: Keep verified subscriptions across restart

**What to build:** In the isolated SDK verification fixture, a confirmed subscription can be reopened and renewed with the same generation. Ended subscriptions stay ended, and a persistence error cannot yield a success response.

**Blocked by:** [03: Migrate without losing stored state](03-safe-migrations.md).

**Status:** ready-for-agent

## Inputs and ownership

- [Specification: subscription state](../spec.md#L43-L46), [SNT-65 handoff](../spec.md#snt-65-handoff-for-remaining-operations), [native evidence](../../../docs/engineering/test-traceability.md#future-storage-and-delivery-evidence), [pinned SDK facts](../task.md#L27-L33) and [ADR 0004](../../../docs/adr/0004-send-events-from-our-own-queue.md#L1-L14).
- [In-memory SDK input and client fixture](../../../tests/integration/events.test.ts#L14-L40) and [HTTP readiness composition](../../../src/mcp/http/run-http.ts#L101-L137). Use the private schema, generation allocation and authoritative transaction contract from 02–03. Reuse the pinned SDK `WebhookSubscriptionStore` and `webhookSender` seams.
- Expected changes: the named subscription service and its service-owned Forms, the SDK store adapter with a strict boundary DTO where it accepts input, a narrow typed subscription persistence adapter and `tests/integration/subscription-store.test.ts`. Own only subscription operations and their native statements; 05 owns revocation. Do not edit the shared database opener, command, HTTP gate, shared helpers or another ticket's module. Coordinate exact graph entries with the integrator. 06 connects this to the shipped HTTP registry without enabling traffic.

## Acceptance criteria

- [ ] With the real pinned SDK and an in-process synthetic challenge response, confirmation follows a known commit on disposable native SQLite. Read back committed state and reopen with active, cancelled and expired cases: only the active subscription remains active, and expiry ends it at its deadline.
- [ ] A refresh retains the application generation and grants no more than 24 hours, honoring a shorter grant. A verified subscription after cancellation or expiry has a new durable generation even if the SDK returns the same protocol identity.
- [ ] Rotating a secret retains the previous one for the SDK's five-minute window. Controlled time shows both are eligible inside the window and only the current one at and after its end. Reopening across the window preserves the existing deadline, not a renewed overlap.
- [ ] Strict DTO rejection leaves storage untouched. The service runs its real Form for both direct and adapter calls; only a complete valid cleaned value passes through the narrow write port. Prove a stale or competing generation is refused and enforce native constraints in the same synchronous transaction as the dependent write, with only read access supplied to state checks.
- [ ] Induce a deterministic local rollback and a controlled unknown outcome separately: no false SDK success, no partial write or other-owner effect, and no affected admission or repeat after uncertainty until verified recovery and reread. Liveness stays separate. Distinguish native SQLite observations from application mapping fakes and the SDK fixture. No external DNS, real destination, credential disclosure or packaged path to a synthetic fault.
