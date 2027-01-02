# 03: Expose the recording tool only on authorized modern HTTP

**What to build:** The owner can call the fieldless `server_test` through the installed HTTP package and receive the ID of the Event SQLite confirmed. Stdio and the closed production callback boundary do not change.

**Blocked by:** [02: Commit one admitted test Event and its first-attempt rows](02-record-test-event-and-rate-window.md).

**Status:** resolved

## Inputs and ownership

- [Tool contract](../spec.md#L34-L38), [recording outcomes](../spec.md#L45-L46), [closed boundary and package cases](../spec.md#L53-L67), and [existing MCP boundary rules](../../../docs/engineering/mcp-server.md#L28-L42).
- [Bootstrap](../../../src/bootstrap/run.ts), [HTTP storage, dispatch composition and lifetime](../../../src/mcp/http/run-http.ts), [MCP gate and factory](../../../src/mcp/http/dispatch.ts), [Events registration and refusal](../../../src/mcp/http/events.ts#L146-L182), and [stdio factory](../../../src/mcp/stdio/connection.ts#L18-L25). Use [installed HTTP fixture cases](../../../tests/e2e/package.test.ts), including pre-body and revocation cases and installed stdio observation.
- Expected changes: `src/bootstrap/run.ts`, `src/mcp/http/run-http.ts`, `src/mcp/http/dispatch.ts`, `src/mcp/http/events.ts` only as needed for shared definition wiring, `tests/e2e/package.test.ts`, and named import edges/witnesses if needed. The HTTP adapter owns strict request decoding and safe result mapping. Consume 02's real recording capability and Event definition; do not edit the recording or queue owners in parallel with 04. Bootstrap supplies no receiver or alternative gate. Keep the existing SDK factory/authorization path reusable by the isolated fixture without adding a route, mode, switch or bypass.

## Acceptance criteria

- [x] An otherwise authorized modern HTTP client discovers `server_test` and can call it with strict empty arguments. The installed command gives only `{eventId: string}` as structured success after confirmed recording, matching the native record in the absence of subscribers. The description and result claim neither delivery nor a Notification.
- [x] Unexpected fields or malformed shapes cannot reach the recording operation; a call refused by the existing owner or revocation gate does not read the body or record anything. Map a rate-window refusal and storage or cancellation outcomes safely, without raw request or storage details. Keep token-free metadata and normal stop behavior.
- [x] Stdio does not acquire storage, expose this tool or gain an Event descriptor. HTTP reuses the single `server.test` registry declaration. Callback-bearing methods remain denied before the SDK subscription handlers/store, and the shipped sender remains a refusal without I/O. An installed local test demonstrates the denial, not an actual destination check.

## Required focused evidence

Run the existing offline installed-package suite and HTTP MCP/Events, revocation and directed source-policy integration cases affected by the change. Use only its owned synthetic MCP/identity stand; never stand up a delivery listener. Apply the [common handoff and review gates](../ticket-map.md#mandatory-checks-and-review).

## Ticket self-check

| Rule | Code | Test |
| ---- | ---- | ---- |
| Only authorized modern HTTP exposes `server_test`; reject legacy without recording. | [HTTP factory and modern-only handler](../../../src/mcp/http/dispatch.ts); no tool registration in the [stdio factory](../../../src/mcp/stdio/connection.ts). | [Installed recording case](../../../tests/e2e/package.test.ts): discovers the tool and strict schemas and rejects the legacy call before the first record. [Installed stdio case](../../../tests/e2e/package.test.ts): no tools or Events; default command still opens neither storage nor HTTP. |
| Validate fieldless arguments and refuse unexpected fields or malformed shapes before recording; protocol metadata is separate. | [Strict HTTP call middleware and tool schema](../../../src/mcp/http/dispatch.ts); only a request signal reaches the recorder. | [Installed recording case](../../../tests/e2e/package.test.ts): unexpected argument and operation fields, prototype field, null, array, boolean and request state are refused; the next valid call records exactly one Event. [Outcome case](../../../tests/integration/http-mcp.test.ts): an omitted arguments member is valid for this fieldless tool. |
| Preserve the common owner and revocation checks before body access and before recording. | [HTTP authorization and body ordering](../../../src/mcp/http/dispatch.ts) remain unchanged. | [Installed owner and revocation cases](../../../tests/e2e/package.test.ts): withheld body receives final refusal without `100 Continue`; zero Events for refused credentials, exactly one Event for proven later issuance. |
| Return only `eventId` as structured success after confirmed recording, even without subscribers; make no delivery or Notification claim. | [Bootstrap](../../../src/bootstrap/run.ts) supplies the real [G2 recorder](../../../src/events/record-test-event.ts) with its [native adapter](../../../src/storage/test-event-operations.ts); the [tool mapping](../../../src/mcp/http/dispatch.ts) omits the body. | [Installed recording case](../../../tests/e2e/package.test.ts): after stop a read-only query independently finds the matching Event, with zero first-attempt rows. |
| Distinguish rate refusal, cancellation, known non-commit, unknown and unavailable or other failures using fixed messages; no raw request or storage content and no automatic repeat. | [Tool mapping](../../../src/mcp/http/dispatch.ts) supplies the SDK request signal, classifies the existing outcomes, and contains unexpected exceptions before the SDK can echo them. | [Selected recorder outcome case](../../../tests/integration/http-mcp.test.ts) checks safe results and one call per valid request; [installed recording case](../../../tests/e2e/package.test.ts) checks diagnostic redaction. Native rate, rollback and lost confirmation are G2 evidence, not simulated transaction evidence here. |
| Reuse one HTTP `server.test` descriptor; remain closed before the SDK subscription handlers/store, with a refusal-only sender. | Unchanged [HTTP registry and callback middleware](../../../src/mcp/http/events.ts); no listener/sending path in tool or bootstrap. | [Installed closed callback case](../../../tests/e2e/package.test.ts) and [shipped policy case with a guarded store](../../../tests/integration/http-events.test.ts). No destination, outbound connection or delivery is exercised. |
| HTTP stays opt-in on loopback with separate health; token-free metadata and header checks precede body handling. | Unchanged [HTTP lifetime](../../../src/mcp/http/run-http.ts), [admission](../../../src/mcp/http/admission.ts) and [dispatch](../../../src/mcp/http/dispatch.ts). | [Installed default mode and metadata cases](../../../tests/e2e/package.test.ts), [HTTP health](../../../tests/integration/http-health.test.ts), [Host/Origin checks](../../../tests/integration/http-mcp.test.ts). |
| Keep the 1 MiB body limits, admission capacity and release ordering; refuse new work on stop and drain for at most five seconds with the store still owned. | Unchanged [body handling](../../../src/mcp/http/dispatch.ts), [admission](../../../src/mcp/http/admission.ts) and [resource scope](../../../src/mcp/http/run-http.ts). | [HTTP MCP](../../../tests/integration/http-mcp.test.ts), [HTTP capacity](../../../tests/integration/http-capacity.test.ts), [HTTP lifecycle](../../../tests/integration/http-lifecycle.test.ts) and [installed repeated stop and private store cases](../../../tests/e2e/package.test.ts). |
| Compose the native adapter only in bootstrap; HTTP consumes a type, not a SQLite or application construction edge; the build input list stays exact. | [Named source rules](../../../scripts/lint/source-boundaries.ts); no new runtime source file or build input. | [Directed and guard-off policy witnesses](../../../tests/integration/lint-policy.test.ts) and [exact build inputs](../../../tests/integration/container-build-inputs.test.ts). |

Focused local checks passed: 22 offline installed-package cases, 90 HTTP MCP, Events, health, lifecycle and revocation cases, and 147 capacity, directed policy and build input cases. Type checking and lint of the changed code passed. The Task integrator owns the full group gate. This ticket establishes no live destination policy, signing, dispatch, delivery, receipt or Notification.

### G3 review correction

| Rule | Code | Test |
| ---- | ---- | ---- |
| A recorder exception produces a fixed internal diagnostic and leaks no error text to either output. | The existing [tool exception mapping](../../../src/mcp/http/dispatch.ts#L220-L232) calls the unchanged [fixed-category logger](../../../src/mcp/http/dispatch.ts#L48-L51). | The [refusal integration case](../../../tests/integration/http-mcp.test.ts#L86-L161) now captures the test logger, asserts one `mcp_request_failed` diagnostic for the exception, and rejects the synthetic marker in diagnostics and the response. Hiding connection errors from the test logger failed the count assertion; restoring capture passed. |
| Preserve the exact public HTTP descriptor while validation of persisted Events enforces the fixed summary. | The [descriptor schema](../../../src/events/test-event.ts#L3-L9) still declares `summary` as a string. No tool input, authorization or response mapping changed. | The [offline installed HTTP discovery case](../../../tests/e2e/package.test.ts#L273-L335) checks the exact descriptor and passed. |

The focused HTTP refusal and installed descriptor checks each passed one selected case. Sanitized receipts are in `.local/qa/snt-14/ticket-04-correction/`. The focused result uses only the existing synthetic local MCP and identity fixtures.

## G3 gate and review

Final checked head `17af8e96b5f41012c20caab2aab2aefabd475392` on included main `9ae5d66ee813fae3b6d1fd0ab67240f9c19f9644`: offline `npm run check` exited 0 in 54.271 seconds with 601 unit/integration and 29 distribution cases; Git checks exited 0. Both original reviewers closed their G3 findings. See the [Task receipt](../task.md#g3-expose-the-owner-tool-and-verify-local-queue-readback). This is installed synthetic recording evidence only; no destination or delivery was verified.
