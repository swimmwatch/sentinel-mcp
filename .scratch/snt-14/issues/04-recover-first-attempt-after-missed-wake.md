# 04: Find the same unstarted first attempt after a failed wake

**What to build:** If a locally committed test Event cannot wake the fixture consumer, an exclusive reopen finds the same unstarted work and Event bytes without recording twice. No wake or handoff becomes visible before the commit is confirmed and the write scope is released.

**Blocked by:** [02: Commit one admitted test Event and its first-attempt rows](02-record-test-event-and-rate-window.md).

**Status:** ready-for-agent

## Inputs and ownership

- [Commit and handoff rules](../spec.md#L44-L53), [recovery evidence](../spec.md#L59-L67), [queue ADR](../../../docs/adr/0004-send-events-from-our-own-queue.md#L1-L14), and [first Event ownership](../../../docs/engineering/imports.md#L92-L105).
- [Native commit classification](../../../src/storage/subscription-database.ts#L321-L350), [scope sealing and readiness](../../../src/storage/subscription-database.ts#L579-L644), and [native confirmation-loss fixture](../../../tests/integration/subscription-migrations.test.ts#L307-L377). Use the checked Event service and native adapter from 02 and its real recording seam; do not use a shadow queue or registry.
- Expected changes: extend 02's `src/events/record-test-event.ts` and `src/storage/test-event-operations.ts` in place and add `tests/integration/test-event-queue.test.ts`. Own the narrow post-commit wake and validated unstarted-work read used by the fixture. The 02 recording operation/result stays stable for 03. Edit no HTTP, Bootstrap, shared support helpers, build allowlist or directed-import rules in this parallel ticket. There is no production consumer scheduling, signature or sender here.

## Acceptance criteria

- [ ] An instrumented wake at the existing in-process service seam can see the exact saved Event/attempt pair only after confirmed commit and release of the native scope. The rollback and unknown cases produce no wake or handoff; the unknown case fences and does not repeat the write.
- [ ] A wake failure after confirmation does not change the recorded result or rate bound, allocate another ID or insert anything again. After exclusive close and reopen, authoritative local readback returns the identical ID, body and still-unstarted row without rewriting.
- [ ] No Event with zero selected generations yields delivery work. Completed, already attempted or indeterminate work is not returned as unstarted. There is no retry, reconnect, replay, network endpoint or delivery-readiness change.

## Required focused evidence

Run the native test-Event queue and recording fixtures and the relevant native outcome cases. Use a fail-before/fail-after observation at the existing local boundary, controlled time and disposable storage. Keep the verified startup/readback result distinct from a signed attempt or delivery. Apply the [common handoff and review gates](../ticket-map.md#mandatory-checks-and-review).
