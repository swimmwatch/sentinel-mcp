# Diagnostic logging

[logger.ts](../../src/diagnostics/logger.ts) implements this contract. It accepts only scalar fields, so an error or object cannot be logged by accident. `SENTINEL_MCP_LOG_LEVEL` sets the threshold.

## Streams

- Stdout carries protocol messages only. One stray line breaks a stdio MCP client.
- Diagnostics go to stderr as one JSON object per line. Sentinel MCP creates no log files and sends no telemetry.

## Events

Give each event a stable English name and the component that produced it. Add only the fields that explain it: an outcome or reason from a fixed set, counts, `duration_ms` and locally generated correlation IDs.

| Level   | Use                                                        |
| ------- | ---------------------------------------------------------- |
| `debug` | Technical stages and successful probes                     |
| `info`  | Start, stop and meaningful state changes                   |
| `warn`  | An expected refusal, such as an invalid request            |
| `error` | An internal failure, a failed cleanup or an unknown result |

- Log what happened. A requested stop is not a confirmed stop.
- Report each failure once, at the level that handles it.
- Treat normal cancellation as an outcome, not an error.

### Current events

| Event                        | Level   | Fields                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `server.started`             | `info`  | None                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `server.stopping`            | `info`  | `reason`: `client_disconnected` or `stop_requested`                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `server.stopped`             | `info`  | `duration_ms`. Written only after cleanup succeeded                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `server.connection.error`    | `warn`  | `type`: the error class, never its message                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `events.error`               | `warn`  | `type`: the error class, never its message                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `cli.arguments.rejected`     | `error` | `hint`                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `cli.configuration.rejected` | `error` | `field` and `code`, never the value                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `cli.revocation.committed`   | `info`  | None. The local revocation command completed after confirmed storage commit.                                                                                                                                                                                                                                                                                                                                                                                          |
| `cli.revocation.cancelled`   | `info`  | None. The local command was cancelled before it could report a commit.                                                                                                                                                                                                                                                                                                                                                                                                |
| `cli.failed`                 | `error` | Fixed `reason`: `cleanup_failed`, `internal_error`, `storage_busy`, `storage_unusable` or `storage_write_failed`. For local revocation, `cleanup_failed: true` denotes an additional cleanup failure when a primary storage reason is preserved. `outcome` records `not_committed` or `unknown` when the transaction boundary classifies the failure; `reason: cleanup_failed` with `outcome: committed` means the write is already durable and must not be repeated. |

## Privacy

Choose fields from an allowlist at every level, including `debug` and tests. Never log:

- credentials, tokens or environment values;
- script source, observations, event payloads or anything a script printed;
- private paths, addresses, or user and device identifiers;
- whole objects, raw errors, messages from dependencies or command lines.

Keep the original error for the caller. Write a fixed category to the log.

## Tests

Capture both streams with synthetic data. Check that stdout contains only protocol messages, that levels and correlation are right and that a planted secret appears in neither stream.
