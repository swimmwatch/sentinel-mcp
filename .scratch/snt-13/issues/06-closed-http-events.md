# 06: Advertise `server.test` with real callbacks closed

**What to build:** An authorized modern HTTP client can discover the minimal event contract without creating any external connection; the SDK fixture independently verifies the supported challenge and unsubscribe behavior.

**Blocked by:** [04: Keep verified subscriptions across restart](04-durable-subscriptions.md) and [05: Revoke local access and end subscriptions atomically](05-local-revocation.md).

**Status:** ready-for-agent

## Inputs and ownership

- [Specification: public descriptor and closed callback boundary](../spec.md#L43-L46), [local evidence](../spec.md#testing-decisions), [SNT-65 handoff](../spec.md#snt-65-handoff-for-remaining-operations), [Prepare decisions](../task.md#L48-L52) and [ADR 0004](../../../docs/adr/0004-send-events-from-our-own-queue.md#L1-L14).
- [HTTP handler and error redaction](../../../src/mcp/http/dispatch.ts#L44-L78), [protected dispatch and construction](../../../src/mcp/http/dispatch.ts#L145-L223), [existing stdio registry](../../../src/mcp/stdio/events.ts#L4-L19) and [offline packaged HTTP](../../../tests/e2e/package.test.ts#L113-L175). Consume 04's persisted SDK adapter and 05's pre-body owner gate. Preserve the private stdio entry and registry behavior.
- Expected changes: the HTTP entry, dispatcher and its private Events compatibility/DTO adapter, any actual composition edge, `tests/e2e/package.test.ts` and `tests/integration/http-events.test.ts`. HTTP owns strict shape, presence and safe protocol mapping, while the actual service owns Forms and the cleaned-only typed port. Do not add a second store, bearer verifier, live sender, test configuration switch or dependency.

## Acceptance criteria

- [ ] A locally packaged, authorized modern HTTP client sees `capabilities.events` and only the approved `server.test` descriptor: webhook only, strict empty arguments, strict payload with `summary` only, no filters or replay. Default stdio gains no descriptor and product code does not call `emit` or `redeliver`.
- [ ] Requests without credentials, with unauthorized credentials or with pre-revocation synthetic credentials after revocation cannot reach any Events method; otherwise valid later issuance can discover the descriptor. Token-free metadata still works. The existing pre-body bearer gate remains the common owner access check for all protected MCP methods.
- [ ] After the common pre-body owner gate, decode the DTO without storage or network access. Reject malformed shape, unknown fields and invalid presence before invoking the subscription operation or SDK Events. An otherwise authorized synthetic destination still fails before SDK handling without a subscription or callback traffic. The closed production policy admits no externally usable fixture override; the adapter maps only safe outcomes and does not own application validation.
- [ ] In the isolated real SDK fixture using persisted SQLite, observe a valid synthetic verification echo and harmless repeat unsubscribe. Wrong echo, redirect and timeout never create an active subscription; the adapter returns `-32015` with a safe categorized reason. The fixture accepts only challenge traffic and no raw SDK error or callback value is exposed.
- [ ] Report packaged checks separately from SDK fixture checks. Neither proves live callback delivery or live provider behavior. No queue, application delivery, retry, `server_test` tool or deployment is included.
