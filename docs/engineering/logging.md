# Diagnostic logging

This is the contract for the first runtime component. No logger exists yet.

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

## Privacy

Choose fields from an allowlist at every level, including `debug` and tests. Never log:

- credentials, tokens or environment values;
- script source, observations, event payloads or anything a script printed;
- private paths, addresses, or user and device identifiers;
- whole objects, raw errors, messages from dependencies or command lines.

Keep the original error for the caller. Write a fixed category to the log.

## Tests

Capture both streams with synthetic data. Check that stdout contains only protocol messages, that levels and correlation are right and that a planted secret appears in neither stream.
