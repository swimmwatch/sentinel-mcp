# MCP Events rules

[ADR 0001](../adr/0001-publish-watcher-events-through-mcp-events.md) records why Sentinel MCP uses MCP Events. Terms follow the [glossary](../../GLOSSARY.md).

## What exists

The [stdio adapter](../../src/mcp/stdio/run-stdio.ts) creates one empty [Events registry](../../src/mcp/stdio/events.ts) for its connection. Stdio advertises Events on protocol revision `2026-07-28` and hides them from legacy clients. Its event list remains empty.

Each [HTTP core](../../src/mcp/http/events.ts) owns one shared registry using the SDK store adapter over its selected SQLite database. Only an authorized modern HTTP client sees `capabilities.events` and the webhook-only `server.test` descriptor. It is registered as `emitOnly` with no replay, polling, push streaming or watcher filter. Its arguments, if supplied, must be an empty object, and its payload schema requires only `summary` as a string. The separate fieldless `server_test` tool records this technical Event on the same owned store. A successful call returns its committed `eventId`, not a delivery result. The SDK does not emit it.

HTTP decodes Events parameters strictly after the common pre-body owner gate and before the SDK Events handlers. A subscribe cursor may be omitted or explicitly `null` to request no replay. A supplied numeric TTL must be a nonnegative safe integer; the SDK grants at most 24 hours. The string trace-context keys are accepted only in transport metadata and do not enable tracing or logging. Without an approved exact HTTPS host/path policy on port 443, both callback-bearing methods refuse every destination before SDK or subscription access. There is no DNS, connection, redirect, alternate route or fixture switch in that path. The SDK requires a sender option for webhook discovery; the shipped option can only return a refusal without I/O. The separate in-process SDK fixture tests a synthetic echo and repeat unsubscribe against SQLite, plus categorized `-32015` verification failures. It does not show real webhook delivery or live provider behavior.

The [in-memory Events tests](../../tests/integration/events.test.ts) use the same connection with a synthetic event type. They check matching, stable event identity, shutdown with an open subscription and diagnostics that omit event content. The synthetic type is not shipped.

## Defining and publishing an event

- Register event types once, on the shared registry. Do not create a registry per connection.
- Name a type after what happened, for example `watcher.changed`. State in the description what it does not prove.
- Declare strict schemas for the filter and the payload. Apply the filter in `match`, on the server.
- Set `eventId` explicitly. Derive it from the watcher, the event name and the observed occurrence, never from a random value or the time of sending. A restart or a repeated observation must produce the same ID.
- Set `timestamp` to the time of the occurrence, not of the delivery.
- Send references and a short summary. Offer a tool that reads the details with its own access check. A webhook body may not exceed 256 KiB.
- Treat watcher text as data. Never put instructions for the model into a payload.
- A lost source, a restart or an unavailable script is not an event of the observed object. Report the gap as a gap.
- Do not tie a process or a file to `onUnsubscribe`. SDK 2.6.0 does not call it for a polling client that disconnects. Own such resources through [withResources](../../src/lifecycle/resources.ts).

## Reaching Dot

[OpenAI documents](https://developers.openai.com/plugins/build/mcp-events) Streamable HTTP with webhook delivery. Polling, streaming and the `gap` and `terminated` messages are not supported there. Turn each row into an acceptance scenario of the specification that adds delivery.

| Rule                                                                  | Scenario to test                                                                                                                                                                                        |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Only the owner can list, subscribe and unsubscribe.                   | Repeat each request without a token, with a foreign token and with an expired one.                                                                                                                      |
| The callback address is verified before any event is sent.            | Return a wrong challenge, a redirect and a timeout. No subscription becomes active.                                                                                                                     |
| Callbacks go only to approved public HTTPS addresses.                 | Use a private address, a name that resolves to one, another port and an unapproved host. ChatGPT creates a new callback ID per subscription, so approve an exact host and path pattern, not a full URL. |
| `webhook-id` equals the event ID.                                     | Compare the header with the body, on the first attempt and on a retry. SDK 2.6.0 fails this today.                                                                                                      |
| Delivery is at least once.                                            | Stop the process between sending and recording the result. The event arrives again with the same ID.                                                                                                    |
| Retries are bounded and stop on `410` and `413`.                      | Return `503`, `410`, `413` and no answer.                                                                                                                                                               |
| Subscriptions and pending events survive a restart until they expire. | Restart with an active, an expired and a cancelled subscription.                                                                                                                                        |
| Revoked access stops delivery, including events that already wait.    | Revoke between publishing and sending.                                                                                                                                                                  |
| Subscription secrets stay private.                                    | Search the logs, errors and tool results for a synthetic secret. Check the permissions of the store.                                                                                                    |
| An event caused by Dot's own action does not start a loop.            | Let the response change the watched object.                                                                                                                                                             |

An HTTP `2xx` confirms that ChatGPT received the event. It does not prove that Dot showed a notification. Record the occurrence, the acknowledgement and the visible notification as separate evidence.
