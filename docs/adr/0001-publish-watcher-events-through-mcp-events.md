# Publish watcher events through MCP Events

Sentinel MCP publishes what watchers observe as MCP Events (SEP-3415), so that Dot can subscribe to a watcher and act on an occurrence without polling. We use the `EventsExtension` of the official SDK as the only event registry, shared by every transport. Dot accepts Events only over Streamable HTTP with webhook delivery, so stdio alone cannot reach it.

## Considered Options

- **Port the event service from an earlier private prototype.** It works with Dot today and serves the older `initialize` handshake. It is about 1,270 lines of subscription, signing, retry and project-specific watch code written before we could use SDK 2.x. We would own all of it. Its lessons are kept in the [Events rules](../engineering/events.md).
- **Expose a tool that Dot polls.** This needs no protocol support, but Dot would have to run on a schedule and could miss short-lived states.

## Consequences

- Reaching Dot requires Streamable HTTP, a verified owner identity, a subscription store that survives restarts and controlled outbound HTTPS. None of these exists yet. Each needs a specification.
- The SDK serves Events only to clients that use protocol revision `2026-07-28`. OpenAI documents support for that revision and for the older handshake. Which one Dot selects for our server is unverified.
- SDK 2.6.0 differs from the OpenAI contract in two places. It does not set `capabilities.events`, so our server adds it. It also sends a random `webhook-id`, where OpenAI and the draft specification require the event ID. Prove with a live Dot that this is accepted, or sign deliveries with the event ID, before relying on delivery.
- The SDK marks the Events API as experimental, so a minor update may break it. The version is pinned, and an update must pass the event tests.
