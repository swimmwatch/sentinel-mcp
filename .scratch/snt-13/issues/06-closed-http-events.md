# 06: Advertise `server.test` with real callbacks closed

**What to build:** An authorized modern HTTP client can discover the minimal event contract without creating any external connection; the SDK fixture independently verifies the supported challenge and unsubscribe behavior.

**Blocked by:** [04: Keep verified subscriptions across restart](04-durable-subscriptions.md) and [05: Revoke local access and end subscriptions atomically](05-local-revocation.md).

**Status:** ready-for-agent

## Inputs and ownership

- [Specification: public descriptor and closed callback boundary](../spec.md#L43-L46), [local evidence and non-goals](../spec.md#L48-L67), [Prepare decisions](../task.md#L48-L52), [Events rules](../../../docs/engineering/events.md#L21-L38) and [ADR 0004](../../../docs/adr/0004-send-events-from-our-own-queue.md#L1-L14).
- [Current HTTP handler and error redaction](../../../src/http-mcp.ts#L44-L74), [protected dispatch and server construction](../../../src/http-mcp.ts#L145-L223), [registry](../../../src/events.ts#L4-L15), [HTTP command coverage](../../../tests/integration/http-mcp.test.ts#L60-L137), and [offline packaged HTTP](../../../tests/e2e/package.test.ts#L113-L175). Consume 04's one persisted SDK adapter and 05's pre-body owner gate.
- Expected changes: `src/events.ts`, `src/http.ts`, `src/http-mcp.ts`, new `src/http-events.ts` if needed for the single compatibility adapter, `tests/e2e/package.test.ts`, and new `tests/integration/http-events.test.ts` for adapter/SDK fixture coverage. Do not add a second store, bearer verifier, live sender, test configuration switch or dependency.

## Acceptance criteria

- [ ] A locally packaged, authorized modern HTTP client sees `capabilities.events` and only the approved `server.test` descriptor: webhook only, strict empty arguments, strict payload with `summary` only, no filters or replay. Default stdio gains no descriptor and product code does not call `emit` or `redeliver`.
- [ ] Requests without credentials, with unauthorized credentials or with pre-revocation synthetic credentials after revocation cannot reach any Events method; otherwise valid later issuance can discover the descriptor. Token-free metadata still works. The existing pre-body bearer gate remains the common owner access check for all protected MCP methods.
- [ ] An otherwise authorized request with a synthetic destination fails before SDK handling in the packaged path, without a subscription or callback network I/O. Until an authoritative exact rule exists the production policy remains closed, with no externally usable fixture override.
- [ ] In the isolated real SDK fixture using persisted SQLite, observe a valid synthetic verification echo and harmless repeat unsubscribe. Wrong echo, redirect and timeout never create an active subscription; the adapter returns `-32015` with a safe categorized reason. The fixture accepts only challenge traffic and no raw SDK error or callback value is exposed.
- [ ] Report packaged checks separately from SDK fixture checks. Neither proves live callback delivery or live provider behavior. No queue, application delivery, retry, `server_test` tool or deployment is included.
