# 06: Advertise `server.test` with real callbacks closed

**What to build:** An authorized modern HTTP client can discover the minimal event contract without creating any external connection; the SDK fixture independently verifies the supported challenge and unsubscribe behavior.

**Blocked by:** [04: Keep verified subscriptions across restart](04-durable-subscriptions.md) and [05: Revoke local access and end subscriptions atomically](05-local-revocation.md).

**Status:** resolved

## Inputs and ownership

- [Specification: public descriptor and closed callback boundary](../spec.md#L43-L46), [local evidence](../spec.md#testing-decisions), [SNT-65 handoff](../spec.md#snt-65-handoff-for-remaining-operations), [Prepare decisions](../task.md#L48-L52) and [ADR 0004](../../../docs/adr/0004-send-events-from-our-own-queue.md#L1-L14).
- [HTTP handler and error redaction](../../../src/mcp/http/dispatch.ts#L44-L78), [protected dispatch and construction](../../../src/mcp/http/dispatch.ts#L145-L223), [existing stdio registry](../../../src/mcp/stdio/events.ts#L4-L19) and [offline packaged HTTP](../../../tests/e2e/package.test.ts#L113-L175). Consume 04's persisted SDK adapter and 05's pre-body owner gate. Preserve the private stdio entry and registry behavior.
- Expected changes: the HTTP entry, dispatcher and its private Events compatibility/DTO adapter, any actual composition edge, `tests/e2e/package.test.ts` and `tests/integration/http-events.test.ts`. HTTP owns strict shape, presence and safe protocol mapping, while the actual service owns Forms and the cleaned-only typed port. Do not add a second store, bearer verifier, live sender, test configuration switch or dependency.

## Acceptance criteria

- [x] A locally packaged, authorized modern HTTP client sees `capabilities.events` and only the approved `server.test` descriptor: webhook only, strict empty arguments, strict payload with `summary` only, no filters or replay. Default stdio gains no descriptor and product code does not call `emit` or `redeliver`.
- [x] Requests without credentials, with unauthorized credentials or with pre-revocation synthetic credentials after revocation cannot reach any Events method; otherwise valid later issuance can discover the descriptor. Token-free metadata still works. The existing pre-body bearer gate remains the common owner access check for all protected MCP methods.
- [x] After the common pre-body owner gate, decode the DTO without storage or network access. Reject malformed shape, unknown fields and invalid presence before invoking the subscription operation or SDK Events. An otherwise authorized synthetic destination still fails before SDK handling without a subscription or callback traffic. The closed production policy admits no externally usable fixture override; the adapter maps only safe outcomes and does not own application validation.
- [x] In the isolated real SDK fixture using persisted SQLite, observe a valid synthetic verification echo and harmless repeat unsubscribe. Wrong echo, redirect and timeout never create an active subscription; the adapter returns `-32015` with a safe categorized reason. The fixture accepts only challenge traffic and no raw SDK error or callback value is exposed.
- [x] Report packaged checks separately from SDK fixture checks. Neither proves live callback delivery or live provider behavior. No queue, application delivery, retry, `server_test` tool or deployment is included.

## Focused evidence and self-check

Initial implementation `da280e2465ac56e242c3fdcd5be44417c90c75c6` on `4f012260822996f3bfdb375b2c726a3ceec35846`. The implementer passed 224 focused tests, including six G4 SDK/boundary tests and 112 lint-policy checks; its offline gate passed 516 unit/integration and 27 distribution cases. The group gate and independent reviews are separate.

| Rule | Code | Observing check or limit |
| --- | --- | --- |
| Modern HTTP only; exact approved descriptor and no delivery. | [HTTP Events adapter](../../../src/mcp/http/events.ts) and [dispatch](../../../src/mcp/http/dispatch.ts). The shared registry receives the existing service and store through [bootstrap](../../../src/bootstrap/run.ts). | The [offline package suite](../../../tests/e2e/package.test.ts) checks discovery and exact descriptor, legacy refusal and unchanged stdio. No emitter, tool or queue. |
| Authenticate and check the cutoff before the body, while metadata stays token-free. | Existing HTTP dispatch and shared SQLite cutoff. | The installed command checks absence, foreign/expired credentials, wrong scope, old/equal issuance after stopped-core revocation, and later authorized discovery. Refusals precede body admission. |
| Strict DTO after the owner gate; close production callback paths before SDK operations. | HTTP Events schema and fixed refusal; no I/O sender or setting. | Packaged malformed or unexpected inputs get an invalid-parameters response; well-shaped callback requests are refused. The [in-process policy witness](../../../tests/integration/http-events.test.ts) observes no store operations. |
| Preserve only safe verification categories and make a repeated unsubscribe harmless in the isolated fixture. | Project compatibility adapter over the pinned SDK and existing Forms/native store. | Real SDK with in-process synthetic outcomes and disposable SQLite observes commit after echo, harmless repeat, and safe categorized errors without active subscriptions after wrong echo, redirect or timeout. This is not a real connection or callback. |

## Review and final evidence

At `bb83a784a7cbfc95a59b98097138c060faeb8000`, the strict DTO distinguishes an explicit null no-replay cursor from a replay request and bounds TTL to safe integers. Standard string transport metadata does not enable tracing or enter the application service. The installed package checks all four refused post-revocation issuance cases for list, subscribe and unsubscribe before reading the body. Whole-Task review also required canonical validation of every affected persisted row inside the existing local revocation transaction, before changing either cutoff or subscriptions. Focused native regressions confirm refusal without modification of the selected store. Both independent review axes rechecked the corrections with no remaining findings. See the [G4 and whole-Task evidence](../task.md#g4-closed-http-events-and-whole-task-review).
