# Send events from our own queue

The SDK manages event types and subscriptions, but our core sends every event itself from a queue in the database. SDK 2.6.0 keeps the first attempt in memory and hands over only failed ones, so a restart at the wrong moment loses an event. It also signs with a random `webhook-id`, while ChatGPT documents the ID of the event.

## Considered Options

- **Emit through the SDK and store its failed attempts.** Less code. The first attempt is lost in a crash, and the SDK pauses a subscription after many failures.
- **Hand our rows to `redeliver()` of the SDK.** It refuses a first attempt, does not report the result and ignores the limit of parallel requests.

## Consequences

- We own retries, order, limits and the signature. A change of the SDK or of the contract of ChatGPT has to be checked against all four.
- An event can arrive twice if the process stops between sending and recording the answer. It keeps its ID.
- Clients on stdio can use the tools and do not receive events.
