# 03: Migrate without losing stored state

**What to build:** Startup can advance an owned database to a known schema without losing stored subscriptions or admitting writes over a failed migration, and keeps a private copy of the pre-change state.

**Blocked by:** [02: Own one local database per HTTP core](02-exclusive-database.md).

**Status:** ready-for-agent

## Inputs and ownership

- [Specification: store, migrations and state](../spec.md#L41-L45), [migration evidence](../spec.md#testing-decisions), [SNT-65 handoff](../spec.md#snt-65-handoff-for-remaining-operations) and [native outcomes](../../../docs/engineering/imports.md#native-storage-and-delivery-handoff).
- [HTTP resource scope](../../../src/mcp/http/run-http.ts#L101-L137), [bootstrap](../../../src/bootstrap/run.ts#L1-L14) and [health fixture](../../../tests/integration/http-health.test.ts#L145-L173); consume 02's one store ownership and readiness contract.
- Expected changes: [the SQLite owner introduced by 02](../../../src/storage/subscription-database.ts#L93-L205), its private numbered migrations module and `tests/integration/subscription-migrations.test.ts`. Connect migrations through the shared store-opening lifecycle; do not add another CLI, fake service or unneeded operation port. Freeze the shared transaction, schema and ownership boundary before 04 and 05 start.

## Acceptance criteria

- [ ] Startup initializes a verified new store with self-contained numbered additive migrations, including any needed data transformation, and without a fake backup. Inventory and verify the actual owned schema, version and applicable persisted metadata, including preservation constraints. An unsupported, corrupt or unverified state is not an empty store and is not changed. A repeat open at the current version applies nothing again.
- [ ] Use the existing command boundary with an owned synthetic prior-schema fixture: before any schema/version change the copy contains the old schema and known committed state, including WAL state when applicable. The migrated store retains those subscriptions. No dependency or invented prior product release is required to exercise migration.
- [ ] Protect the database, WAL and copy as private local data. On native SQLite observe migration and version committed together, read-after-commit, and a known rollback with no partial version or related data effect. Exercise copy failure separately. Refusal, lack of readiness and retained data are observable; diagnostics contain no path or store values.
- [ ] Preserve compatibility with a supported previous reader if one exists; the synthetic prior-schema case does not claim a previously shipped subscription store. No automated restore, deployment, live upgrade or real backup access.
- [ ] Separately control an unknown-outcome case at the native transaction boundary without treating an arbitrary SQLite error as ambiguous. Verify the affected operation is fenced without success, false readiness, blind repeat or other-owner effect until verified recovery and authoritative reread under exclusive ownership. A fake has no authority to prove a native outcome.
