# MCP server rules

These rules come from defects that an audit confirmed in `cloakbrowser-mcp`, a related MCP server. Use each open row as an acceptance scenario in the spec that introduces the behavior.

The current server is a stdio foundation without tools. `Covered` means that a test in [test traceability](test-traceability.md) observes the scenario. `Partly` names what is still open.

## Any transport

| Rule                                                                            | Scenario to test                                                                                              | State                                                                |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| End of input stops the server through the same cleanup as a signal.             | Initialize, close stdin and send no signal. The server and everything it started exit within a limit.         | Covered                                                              |
| Cleanup runs once and returns the same result to every caller.                  | Trigger end of input, a signal and an explicit close together.                                                | Covered for end of input with a stop request                         |
| A failed start releases what it already acquired.                               | Fail each startup stage in turn. Nothing remains, and the next start succeeds.                                | Covered by the resource scope                                        |
| Stopping refuses new work first, then waits for work that is still starting.    | Hold a start halfway, begin the stop, then let the start continue. No owner survives.                         | Covered by the resource scope                                        |
| A resource that refuses to close is reported and cannot keep the process alive. | Leak a timer. The process exits with a failure code within a limit.                                           | Covered                                                              |
| A cancelled request reaches the work it started.                                | Cancel a running call. The operation receives the signal. Cover the request IDs `0` and `""`.                 | Open: no tools                                                       |
| Cancelling one request does not damage shared state.                            | Cancel one of two concurrent calls. The other completes.                                                      | Open: no tools                                                       |
| Errors returned to the client contain no secrets.                               | Force a startup failure with a synthetic credential. The marker appears in no result, log or diagnostic tool. | Partly: arguments, configuration and malformed input. Tools are open |
| Liveness and readiness are separate facts.                                      | Make a dependency unavailable. The process stays alive and reports that it is not ready.                      | Open: no dependencies                                                |
| Version checks evaluate the complete declared range.                            | Test versions just inside and just outside `engines.node`.                                                    | Open: no version check                                               |

## Adding behavior

- Acquire every process, timer, connection or file through `withResources` in [resources.ts](../../src/resources.ts). Await each acquisition. The scope releases everything in reverse order within five seconds.
- Do not rely on `McpServer.close()` for this. When the client disconnects, SDK 2.6.0 closes the server without waiting for it.
- Subscribe to the stop signal before acquiring anything. A stop that arrives during the start is otherwise lost.

## Streamable HTTP

Dot needs this transport to receive events, see [ADR 0001](../adr/0001-publish-watcher-events-through-mcp-events.md). It is not implemented.

| Rule                                                                                    | Scenario to test                                                                                   |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Check `Host`, and `Origin` when present, before reading the body or reserving anything. | Send foreign values with and without a valid token. No session or process is created.              |
| A rejected initialization does not use up capacity.                                     | Set the session limit to one, send invalid requests, then a valid one. The valid request succeeds. |
| Requests that are still initializing count toward the limit.                            | Start more simultaneous initializations than the limit allows.                                     |
| Listen on loopback by default.                                                          | Start without options and inspect the bound address.                                               |

## Watcher runs

The same ownership rules apply to a watcher run: one owner, a limit for time and output, cancellation and confirmed release. Isolation is an open decision. Results are published as described in the [Events rules](events.md). The [security review criteria](../../SECURITY.md) state what evidence they need.
