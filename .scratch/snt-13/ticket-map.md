# SNT-13 ticket map

Source: [approved specification](spec.md#implementation-decisions) at `ddad1574b7d1f7b1a5fa40e1b96dccb4c3248bad` and the [Prepare decisions](task.md#prepare-owner-decisions). Dot approved that scope before Cut. These are local tickets, not GitHub issues. The division is published for Dot to read; no group starts before that read and approval.

| Group | Ticket | Blocked by | Observable result |
| --- | --- | --- | --- |
| G1 | [01: Declare the supported Node.js range](issues/01-runtime-range.md) | None | The packed module declares the complete Node 24 range starting at 24.15, without changing dependencies. |
| G1 | [02: Own one local database per HTTP core](issues/02-exclusive-database.md) | None | Explicit HTTP startup becomes ready with its own store; competing starts fail safely and shutdown releases ownership. |
| G2 | [03: Migrate without losing stored state](issues/03-safe-migrations.md) | 02 | Startup preserves a private, consistent copy before an additive migration and refuses readiness when the upgrade fails. |
| G3 | [04: Keep verified subscriptions across restart](issues/04-durable-subscriptions.md) | 03 | The real SDK fixture renews, ends and reopens stored subscriptions, preserving generation and secret overlap; failed writes are not acknowledged. |
| G3 | [05: Revoke local access and end subscriptions atomically](issues/05-local-revocation.md) | 03 | The local command commits termination and a durable access cutoff together; protected HTTP denies older credentials after restart. |
| G4 | [06: Advertise `server.test` with real callbacks closed](issues/06-closed-http-events.md) | 04, 05 | Owner-only HTTP shows the agreed descriptor, refuses real callback traffic before the SDK, and uses the existing bearer gate for Events. |

Integrate G1 → G2 → G3 → G4. In G1, 01 owns only package metadata and its standalone range test; 02 owns HTTP startup, configuration and the existing start fixtures. In G3, 04 owns the SDK store adapter and its fixture test; 05 owns local revocation, the common HTTP bearer gate and its separate test. Both consume G2's checked-in database interface and schema; neither edits the other ticket's files or requires the other's behavior to pass. In particular 05 seeds rows using the migrated SQLite fixture, not 04's SDK adapter. Run 06 only with both G3 results present so there is no intermediate in-memory production store or Events path without the revocation gate. No parallel ticket edits shared guides, manifests or test helpers outside its named ownership. After integration the coordinator maintains the shared [README](../../README.md), applicable engineering rules and [test traceability](../../docs/engineering/test-traceability.md).

## Shared boundaries

- **One database owner.** 02 establishes explicit selection, private/exclusive access, storage readiness, and one internal write/transaction boundary that reports failures without acknowledging mutations. 03 installs startup migrations there and freezes the schema and internal interface before G3: subscriptions, a durable generation allocation independent of any one live row, and a distinct persisted revocation cutoff. Cancellation and revocation end stored subscriptions consistently; expiry alone never reactivates a record. 04 and 05 use that store and transaction boundary, not a second connection in a running core. The stopped-core command in 05 uses the same opener in existing-only, no-migration mode.
- **One owner gate.** 05 extends the existing bearer check before MCP body access. `events/list`, `events/subscribe` and `events/unsubscribe` in 06 go through the same gate as discovery; metadata stays token-free. Readiness from 02 and 03 continues to control MCP admission; a storage mutation failure reported through the shared boundary marks the running core not ready.
- **One SDK boundary.** 04 adapts the canonical local state to the pinned SDK webhook store contract. 06 reuses it with one registry for the HTTP core and one Events compatibility adapter. The shipped path never opens callback traffic; only the in-process SDK fixture returns synthetic challenge outcomes. No test route, trusted-origin exception, production sender, or second store is introduced. Use no event emission, queue or tool.

## Coverage and gates

| Specification decision | Ticket coverage |
| --- | --- |
| SNT-13-01 | 01: manifest range and lock root metadata. 02: explicit location, one owner, private WAL, lifecycle and stdio regression. 05: existing-only selection for the stopped-core command. |
| SNT-13-02 | 03: consistent pre-migration copy, versioned transaction, preserved state, repeat open and failure cases. |
| SNT-13-03 | 04: committed subscription lifecycle, expiry, generation, TTL and rotation across reopen. |
| SNT-13-04 | 04: real SDK subscription with only synthetic challenge I/O. 06: authorized discovery and descriptor, pre-SDK rejection, verification error mapping and idempotent unsubscribe. |
| SNT-13-05 | 05: atomic termination and persisted cutoff, refusal cases, access before/after restart. 06: protected Events goes through the same gate with pre-revocation credentials refused. |
| SNT-13-06 | 02: lifecycle/readiness/ownership. 03: startup failure and private copy. 04–05: failed writes and no success, without damage to committed state. 06: redacted protocol behavior and final integrated check. |

Before a later ticket handoff, run the focused checks it names and `ticket-self-check`. For each integrated group, review the combined diff, run the existing offline `npm run check` and the workflow's Git whitespace and Conventional Commit checks. Use fresh spec and standards review and the required whole-Task review after G4. The range ticket plans only root engine metadata, not dependency or workflow changes; the online checks conditional on those changes are not triggered by this plan. No scope for dependency or workflow changes, online checks or execution of external code is added here. Hosted `required` belongs to the later pull request, not Cut.

For eventual isolated acceptance, use the installed-package harness for actual local command, version, transport, readiness, stop, revocation and rejection behavior. Separately report SDK fixture results for positive challenge, storage round trip, rotation and controlled faults that cannot be reached through the shipped closed callback boundary. Check the inherited installed-package main functions as well as the changed behavior. Use only owned temporary files and loopback fixtures, controlled time and sanitized evidence. Do not claim that a real callback, sign-in, service, account or installation was tested. Preserve no raw database, backup, credential or endpoint in public artifacts. Cut changes only these planning files. No tests, services or deployments run in Cut; the board and parent issue are unchanged.
