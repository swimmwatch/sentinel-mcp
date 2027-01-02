# 03: Expose the recording tool only on authorized modern HTTP

**What to build:** The owner can call the fieldless `server_test` through the installed HTTP package and receive the ID of the Event SQLite confirmed. Stdio and the closed production callback boundary do not change.

**Blocked by:** [02: Commit one admitted test Event and its first-attempt rows](02-record-test-event-and-rate-window.md).

**Status:** ready-for-agent

## Inputs and ownership

- [Tool contract](../spec.md#L34-L38), [recording outcomes](../spec.md#L45-L46), [closed boundary and package cases](../spec.md#L53-L67), and [existing MCP boundary rules](../../../docs/engineering/mcp-server.md#L28-L42).
- [Bootstrap](../../../src/bootstrap/run.ts#L48-L69), [HTTP storage and dispatch composition](../../../src/mcp/http/run-http.ts#L14-L25) and [HTTP lifetime](../../../src/mcp/http/run-http.ts#L111-L153), [MCP gate and factory](../../../src/mcp/http/dispatch.ts#L184-L252), [Events registration and refusal](../../../src/mcp/http/events.ts#L146-L185), and [stdio factory](../../../src/mcp/stdio/connection.ts#L18-L25). Use [installed HTTP fixture cases](../../../tests/e2e/package.test.ts#L272-L325), [pre-body and revocation cases](../../../tests/e2e/package.test.ts#L497-L565), and [installed stdio observation](../../../tests/e2e/package.test.ts#L729-L746).
- Expected changes: `src/bootstrap/run.ts`, `src/mcp/http/run-http.ts`, `src/mcp/http/dispatch.ts`, `src/mcp/http/events.ts` only as needed for shared definition wiring, `tests/e2e/package.test.ts`, and named import edges/witnesses if needed. The HTTP adapter owns strict request decoding and safe result mapping. Consume 02's real recording capability and Event definition; do not edit the recording or queue owners in parallel with 04. Bootstrap supplies no receiver or alternative gate. Keep the existing SDK factory/authorization path reusable by the isolated fixture without adding a route, mode, switch or bypass.

## Acceptance criteria

- [ ] An otherwise authorized modern HTTP client discovers `server_test` and can call it with strict empty arguments. The installed command gives only `{eventId: string}` as structured success after confirmed recording, matching the native record in the absence of subscribers. The description and result claim neither delivery nor a Notification.
- [ ] Unexpected fields or malformed shapes cannot reach the recording operation; a call refused by the existing owner or revocation gate does not read the body or record anything. Map a rate-window refusal and storage or cancellation outcomes safely, without raw request or storage details. Keep token-free metadata and normal stop behavior.
- [ ] Stdio does not acquire storage, expose this tool or gain an Event descriptor. HTTP reuses the single `server.test` registry declaration. Callback-bearing methods remain denied before the SDK subscription handlers/store, and the shipped sender remains a refusal without I/O. An installed local test demonstrates the denial, not an actual destination check.

## Required focused evidence

Run the existing offline installed-package suite and HTTP MCP/Events, revocation and directed source-policy integration cases affected by the change. Use only its owned synthetic MCP/identity stand; never stand up a delivery listener. Apply the [common handoff and review gates](../ticket-map.md#mandatory-checks-and-review).
