# 03: Migrate without losing stored state

**What to build:** Startup can advance an owned database to a known schema without losing stored subscriptions or admitting writes over a failed migration, and keeps a private copy of the pre-change state.

**Blocked by:** [02: Own one local database per HTTP core](02-exclusive-database.md).

**Status:** ready-for-agent

## Inputs and ownership

- [Specification: store, migrations and state](../spec.md#L41-L45) and [migration evidence](../spec.md#L50-L56); [design: data and schema changes](../../../docs/technical-design.md#L55-L82).
- [Existing startup scope](../../../src/http.ts#L95-L129), [HTTP command boundary](../../../src/command.ts#L69-L102) and [health fixture](../../../tests/integration/http-health.test.ts#L145-L173); consume 02's integrated store ownership and readiness contract.
- Expected changes: `src/subscription-database.ts`, new `src/subscription-migrations.ts` and new `tests/integration/subscription-migrations.test.ts`. Connect migrations through the shared store-opening lifecycle; do not add a separate CLI or migration service. G3 starts only after the migrated storage contract is present on the integration branch.

## Acceptance criteria

- [ ] Startup initializes a new store with numbered, additive schema changes and without a fake backup of previous state. Freeze the schema and internal interface for subscriptions and generation allocation, and for the distinct revocation cutoff. A repeat open at the current version applies nothing again.
- [ ] Use the existing command boundary with an owned synthetic prior-schema fixture: before any schema/version change the copy contains the old schema and known committed state, including WAL state when applicable. The migrated store retains those subscriptions. No dependency or invented prior product release is required to exercise migration.
- [ ] Protect the database, WAL and copy as private local data. Check a copy failure and a migration failure separately: no readiness, no advanced incomplete version, no loss of committed records, and no store or path values in diagnostic output.
- [ ] Preserve compatibility with a supported previous reader if one exists; the synthetic prior-schema case does not claim a previously shipped subscription store. No automated restore, deployment, live upgrade or real backup access.
