# 01: Preserve the owned store when enabling test Event records

**What to build:** When Sentinel MCP opens a supported existing store, the owner can start it with durable space for test Events and their first-attempt rows without losing subscriptions or revocation state. A failed upgrade leaves the core unavailable rather than starting with partial or guessed state.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

## Inputs and ownership

- [Data and durable admission](../spec.md#L38-L46), [native storage handoff](../../../docs/engineering/imports.md#L88-L105), [schema inventory](../../../src/storage/subscription-migrations.ts#L1-L99), and [private copy and transaction owner](../../../src/storage/subscription-database.ts#L271-L350), [migration and under-lock verification](../../../src/storage/subscription-database.ts#L372-L404).
- Reuse [native migration fixtures](../../../tests/integration/subscription-migrations.test.ts#L61-L134), [confirmation-loss fixtures](../../../tests/integration/subscription-migrations.test.ts#L307-L426), and [existing-only CLI refusal cases](../../../tests/integration/revoke-access.test.ts#L437-L479). Preserve the single authoritative connection, private copy including committed WAL, numbered additive schema/version commit, and readiness and stopped-core access boundaries. This slice is observable via startup, close and reopen, not just SQL declarations.
- Expected changes: `src/storage/subscription-migrations.ts`, `src/storage/subscription-database.ts`, `tests/integration/subscription-migrations.test.ts`, and only necessary schema-version expectations in `tests/integration/revoke-access.test.ts`. The database owner owns the lifecycle and schema, not Event selection or tool behavior. Give 02 a checked schema for installation identity, Event sequence and rate state, Event body and first-attempt reference/state. Do not copy subscription secrets or destinations; an ended lifetime must not delete its recorded Event or silently retarget its work.

## Acceptance criteria

- [ ] Fresh startup creates a valid current schema. A supported prior store upgrades only after a verified consistent private pre-change copy; both the supported prior-version path and a v2 store with committed WAL preserve subscription rows, generation watermark and cutoff. Repeat startup is not another migration and keeps the installation identity.
- [ ] The native schema can hold one exact Event body and at most one first-attempt row for each of its selected subscription generations; protected subscription values remain in their existing owner. Initial allocation/rate state and the schema version are committed with the upgrade. Existing-only revocation still requires the current schema and does not migrate or create anything.
- [ ] An invalid or unrecognized file or schema, failed copy or confirmed migration rollback does not admit MCP or leave a partial upgrade. An unconfirmed commit is not retried blindly or treated as ready; recovery uses the existing exclusive reopen and verified reread. Preserve the existing failure taxonomy and private-file protections.

## Required focused evidence

Run the native migration and revocation integration suites with the locked runner. Observe actual startup/readback, WAL copy, rollback or loss of confirmation, and repeat open. Use the existing owned disposable fixtures; no tool, delivery or acceptance is added here. Apply the [common handoff and review gates](../ticket-map.md#mandatory-checks-and-review).
