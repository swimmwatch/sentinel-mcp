# MCP server rules

These rules come from defects that an audit confirmed in `cloakbrowser-mcp`, a related MCP server. Use each open row as an acceptance scenario in the spec that introduces the behavior.

The current server offers default stdio without tools and opt-in owner-only HTTP on loopback with the fieldless `server_test` recording tool. `Covered` means that a test in [test traceability](test-traceability.md) observes the scenario. `Partly` names what is still open.

## Any transport

| Rule                                                                            | Scenario to test                                                                                              | State                                                                          |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| In stdio, end of input stops the server through the same cleanup as a signal.   | Initialize, close stdin and send no signal. The server and everything it started exit within a limit.         | Covered                                                                        |
| Cleanup runs once and returns the same result to every caller.                  | Trigger end of input, a signal and an explicit close together.                                                | Covered for end of input with a stop request                                   |
| A failed start releases what it already acquired.                               | Fail each startup stage in turn. Nothing remains, and the next start succeeds.                                | Covered by the resource scope                                                  |
| Stopping refuses new work first, then waits for work that is still starting.    | Hold a start halfway, begin the stop, then let the start continue. No owner survives.                         | Covered by the resource scope                                                  |
| A resource that refuses to close is reported and cannot keep the process alive. | Leak a timer. The process exits with a failure code within a limit.                                           | Covered                                                                        |
| A cancelled request reaches the work it started.                                | Cancel a running call. The operation receives the signal. Cover the request IDs `0` and `""`.                 | Open: running-call cancellation across the transport is not verified           |
| Cancelling one request does not damage shared state.                            | Cancel one of two concurrent calls. The other completes.                                                      | Open: concurrent tool cancellation is not verified                             |
| Errors returned to the client contain no secrets.                               | Force a startup failure with a synthetic credential. The marker appears in no result, log or diagnostic tool. | Partly: arguments, configuration, malformed input and test Event tool refusals |
| Liveness and readiness are separate facts.                                      | Stop HTTP with an admitted exchange held. Liveness stays available while readiness falls during the drain.    | Covered for local HTTP; no downstream health checks                            |
| Version checks evaluate the complete declared range.                            | Test versions just inside and just outside `engines.node`.                                                    | Covered for package metadata; synthetic version comparisons                    |

## Adding behavior

- Acquire every process, timer, connection or file through `withResources` in [resources.ts](../../src/lifecycle/resources.ts). Await each acquisition. The scope releases everything in reverse order within five seconds.
- Do not rely on `McpServer.close()` for this. When the client disconnects, SDK 2.6.0 closes the server without waiting for it.
- Subscribe to the stop signal before acquiring anything. A stop that arrives during the start is otherwise lost.

## Streamable HTTP

The HTTP transport is a prerequisite for eventual event delivery to Dot; it does not deliver events yet. See [ADR 0001](../adr/0001-publish-watcher-events-through-mcp-events.md) and [SNT-10 traceability](test-traceability.md#snt-10-owner-only-http).

| Rule                                                                                                                                                    | Scenario to test                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HTTP starts only on opt-in, with separate MCP and health listeners on loopback.                                                                         | Inspect both bound addresses and prove the default stdio invocation did not start HTTP.                                                                                                               |
| Read protected-resource metadata without an access token; forbid unauthenticated MCP.                                                                   | Compare repeated token-free metadata with the configured values, then check the `401` challenge points to the same document.                                                                          |
| Check `Host` and any supplied `Origin` before body access or capacity reservation.                                                                      | Send unacceptable authorities or origins with the body withheld. Expect a final refusal without `100 Continue`, even if the request supplies an otherwise valid synthetic token.                      |
| Authorize only the configured owner before reading the body.                                                                                            | Check ordinary valid and invalid synthetic tokens against owned loopback endpoints; observe identity only for the authorized request.                                                                 |
| Bound the request body to 1 MiB at both adapter and SDK.                                                                                                | Accept an exact-size discovery and refuse excess with `413`, including ordinary delivery without a declared length.                                                                                   |
| Count at most 16 active `/mcp` exchanges, including initialization; release the slot when the exchange ends. This is not a session limit.               | Hold 16 ordinary discoveries and refuse the next one. Confirm a subsequent exchange can use a released slot after completion, refusal, cancellation or disconnect. Metadata and health stay separate. |
| On stop, close admission first and finish or end existing work within one five-second cleanup budget. Pending listener rollback uses the same deadline. | Observe readiness fall while an admitted exchange drains. Check forced cleanup, pending-bind cancellation, redacted failure reporting and reuse of owned ports.                                       |
| HTTP owns one explicitly selected private SQLite database.                                                                                              | Start the packaged command with a temporary store. A competing start fails safely; after stop it can reopen the store. A refusal never discloses the configured path.                                 |
| Modern HTTP Events uses the common pre-body owner gate, strict DTOs and a closed callback policy.                                                       | Use the installed package to observe discovery, strict refusals and protected Events before and after local revocation; test challenge and repeat unsubscribe compatibility separately in process.    |

## Watcher runs

The same ownership rules apply to a watcher run: one owner, a limit for time and output, cancellation and confirmed release. Isolation is an open decision. Results are published as described in the [Events rules](events.md). The [security review criteria](../../SECURITY.md) state what evidence they need.
