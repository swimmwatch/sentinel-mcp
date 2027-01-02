# 02: Commit one admitted test Event and its first-attempt rows

**What to build:** A trusted local recording call produces one recoverable `server.test` Event and exactly its selected first-attempt rows, even while other calls contend for the same owner's rolling minute. The recording operation can be checked end to end through its typed service port and real SQLite before it is exposed over MCP.

**Blocked by:** [01: Preserve the owned store when enabling test Event records](01-preserve-store-on-event-upgrade.md).

**Status:** ready-for-agent

## Inputs and ownership

- [Event contract and admission](../spec.md#L34-L46), [transaction evidence](../spec.md#L55-L67), [SNT-65 service and native parts](../../../docs/engineering/imports.md#L72-L105), and the [existing registered descriptor](../../../src/mcp/http/events.ts#L146-L167).
- [Sealed native write and readiness](../../../src/storage/subscription-database.ts#L566-L644), [subscription-native selection and adapter scope](../../../src/storage/subscription-operations.ts#L20-L45) and [repository translation](../../../src/storage/subscription-operations.ts#L122-L163), [subscription deadline semantics](../../../src/subscriptions/service.ts#L278-L308) and [current service entry points](../../../src/subscriptions/service.ts#L360-L411). Use the existing [native fault and partition fixtures](../../../tests/integration/subscription-store.test.ts#L409-L500) and [outcome fixtures](../../../tests/integration/subscription-store.test.ts#L556-L652).
- Expected owners and paths: `src/events/test-event.ts` (shared technical Event definition), `src/events/record-test-event.ts` (fieldless service and typed port), `src/storage/test-event-operations.ts` (Event/attempt statements and bound row translation), and narrow existing selection edges in `src/storage/subscription-operations.ts` or `src/subscriptions/service.ts` where required. `tests/integration/test-event-recording.test.ts` owns this native witness. Use 01's native owner and schema; neither an Event adapter reading subscription tables directly nor a detached call to `listActive` satisfies the transaction. Do not invent a Form. Preserve a narrow record operation and outcome for 03 and 04 to consume without changing its signature. Apply [named source edges and exact build inputs](../ticket-map.md#mandatory-checks-and-review) to new paths.

## Acceptance criteria

- [ ] A real scoped recording stores the valid strict `server.test` envelope with fixed summary, UTC occurrence time and no Watcher, caller data or replay cursor other than `null`. The opaque ID comes from the persisted installation identity, test-Event namespace and durable allocation, and the confirmed result matches the saved ID and exact UTF-8 bytes after reopen. Invalid generated data cannot become a publishable Event.
- [ ] One synchronous native scope checks rate and matching owner/type/active generations with the dependent write and constraints. The Event, allocation and rate state and exactly one first-attempt row per selected generation commit together; zero eligible subscriptions still yields one Event, and no secret or destination is copied. A known rollback leaves no partial effect.
- [ ] Under a controlled clock, a confirmed record consumes the owner's 60-second window, concurrent calls cannot commit twice in it, restart does not reset it, at the boundary the window no longer blocks admission, and rollback does not consume it. A rate refusal creates no Event or delivery row.
- [ ] Controlled commit-confirmation loss returns no success and fences further affected access until the owned store is recovered and reread; there is no blind repeat. Cancellation does not roll back a confirmed effect. Nothing signs, wakes or dispatches inside the write scope.

## Required focused evidence

Run the native test-Event recording, subscription store, directed source-policy and exact build-input integration suites. Assert stored effects and safe outcome categories, not only SQL calls or a fake result. This ticket does not expose a tool or wire a sender. Apply the [common handoff and review gates](../ticket-map.md#mandatory-checks-and-review).
