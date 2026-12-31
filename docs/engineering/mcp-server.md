# MCP server rules

Sentinel MCP has no server yet. These rules come from defects that an audit confirmed in `cloakbrowser-mcp`, a related MCP server. Use each row as an acceptance scenario in the spec that introduces the behavior.

## Any transport

| Rule                                                                         | Scenario to test                                                                                              |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| End of input stops the server through the same cleanup as a signal.          | Initialize, close stdin and send no signal. The server and everything it started exit within a limit.         |
| Cleanup runs once and returns the same result to every caller.               | Trigger end of input, a signal and an explicit close together.                                                |
| A failed start releases what it already acquired.                            | Fail each startup stage in turn. Nothing remains, and the next start succeeds.                                |
| Stopping refuses new work first, then waits for work that is still starting. | Hold a start halfway, begin the stop, then let the start continue. No owner survives.                         |
| A cancelled request reaches the work it started.                             | Cancel a running call. The operation receives the signal. Cover the request IDs `0` and `""`.                 |
| Cancelling one request does not damage shared state.                         | Cancel one of two concurrent calls. The other completes.                                                      |
| Errors returned to the client contain no secrets.                            | Force a startup failure with a synthetic credential. The marker appears in no result, log or diagnostic tool. |
| Liveness and readiness are separate facts.                                   | Make a dependency unavailable. The process stays alive and reports that it is not ready.                      |
| Version checks evaluate the complete declared range.                         | Test versions just inside and just outside `engines.node`.                                                    |

## Streamable HTTP, if it is chosen

| Rule                                                                                    | Scenario to test                                                                                   |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Check `Host`, and `Origin` when present, before reading the body or reserving anything. | Send foreign values with and without a valid token. No session or process is created.              |
| A rejected initialization does not use up capacity.                                     | Set the session limit to one, send invalid requests, then a valid one. The valid request succeeds. |
| Requests that are still initializing count toward the limit.                            | Start more simultaneous initializations than the limit allows.                                     |
| Listen on loopback by default.                                                          | Start without options and inspect the bound address.                                               |

## Watcher runs

The same ownership rules apply to a watcher run: one owner, a limit for time and output, cancellation and confirmed release. Isolation, event format and delivery to Dot are open decisions. The [security review criteria](../../SECURITY.md) state what evidence they need.
