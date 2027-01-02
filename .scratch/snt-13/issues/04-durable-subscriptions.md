# 04: Keep verified subscriptions across restart

**What to build:** In the isolated SDK verification fixture, a confirmed subscription can be reopened and renewed with the same generation. Ended subscriptions stay ended, and a persistence error cannot yield a success response.

**Blocked by:** [03: Migrate without losing stored state](03-safe-migrations.md).

**Status:** ready-for-agent

## Inputs and ownership

- [Specification: subscription state and failed writes](../spec.md#L43-L46), [acceptance evidence](../spec.md#L50-L59), [pinned SDK facts](../task.md#L27-L33) and [ADR 0004](../../../docs/adr/0004-send-events-from-our-own-queue.md#L1-L14).
- [Existing registry constructor](../../../src/events.ts#L4-L15), [in-memory SDK input and client fixture](../../../tests/integration/events.test.ts#L14-L40) and [HTTP readiness composition](../../../src/http.ts#L95-L118). Use the integrated private schema, generation allocation and write/transaction interface from 02–03.
- Expected changes: new `src/subscription-store.ts` and new `tests/integration/subscription-store.test.ts`. Consume the SDK's `WebhookSubscriptionStore` and existing `webhookSender` seam. Do not edit the shared database opener, command, HTTP gate, shared helpers or 05's revocation code. Ticket 06 connects the adapter to the shipped HTTP registry without enabling traffic.

## Acceptance criteria

- [ ] With the real pinned SDK and an in-process synthetic challenge response, confirmation follows a committed record in real disposable SQLite. Reopen with active, cancelled and expired cases: only the active subscription remains active, and expiry ends the subscription at its deadline.
- [ ] A refresh retains the application generation and grants no more than 24 hours, honoring a shorter grant. A verified subscription after cancellation or expiry has a new durable generation even if the SDK returns the same protocol identity.
- [ ] Rotating a secret retains the previous one for the SDK's five-minute window. Controlled time shows both are eligible inside the window and only the current one at and after its end. Reopening across the window preserves the existing deadline, not a renewed overlap.
- [ ] Induce a deterministic local write failure without filling a disk: no SDK success for an uncommitted mutation and prior committed state remains. At the existing HTTP health/admission boundary that state means not ready and no new MCP admission while liveness can still report a running process. Report which observations came from the SDK fixture; do not make a packaged callback path to reach this fault.
- [ ] No credential or callback value is printed by the fixture or adapter. Verification uses only in-process outcomes, with no external DNS, real destination, event send or production override.
