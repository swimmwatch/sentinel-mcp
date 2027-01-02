# 02: Own one local database per HTTP core

**What to build:** An operator can start HTTP with an explicitly selected private database, see readiness only once it is owned and open, and stop the process so another start can safely reopen it.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

## Inputs and ownership

- [Specification: storage and readiness](../spec.md#L39-L46) and [evidence](../spec.md#L52-L59); [explicit selection decision](../task.md#L48-L52); [design: private database](../../../docs/technical-design.md#L55-L77).
- [CLI dispatch and diagnostics](../../../src/command.ts#L29-L102), [configuration](../../../src/configuration.ts#L3-L40), [HTTP health and ownership scope](../../../src/http.ts#L77-L129), [existing resource checks](../../../tests/unit/resources.test.ts#L21-L97) and [packaged HTTP fixture](../../../tests/e2e/package.test.ts#L113-L175).
- Expected production changes: `src/configuration.ts`, `src/command.ts` (HTTP configuration help and safe storage error reporting only), `src/http.ts`, new `src/subscription-database.ts`. Expected tests: `tests/e2e/package.test.ts` and required synthetic configuration updates in `tests/helpers/http-provider.ts`, `tests/integration/http-health.test.ts` and `tests/integration/http-metadata.test.ts`. Updates to the existing fixtures add owned selection only; leave their prior assertions intact except for new configuration expectations. No edits to 01's manifest or range test.
- Establish the shared internal opener, readiness state and transaction/close boundary described in the [map](../ticket-map.md#shared-boundaries). No migrations, subscription API or revocation command yet. Ticket 03 adds the migration gate inside this opening lifecycle.

## Acceptance criteria

- [ ] Packaged HTTP rejects missing or unusable selection without echoing the supplied value. Default stdio, help and version do not open the database or start HTTP by implication; metadata and existing owner checks are unchanged.
- [ ] With an owned disposable database selected, HTTP opens privately in WAL with `synchronous=FULL` and is ready only after the store and listeners are available. `/healthz` and `/readyz` remain separate signals on the existing health listener.
- [ ] With one local packaged process holding the store, a second attempt for that same store exits nonzero with a fixed, sanitized busy reason and never becomes ready. Stopping the owner process lets a later local start reopen the database.
- [ ] Use the existing stop/deadline and partial-start tests to show that admission closes first, then handlers and listeners are released before the database. Failed acquisition rolls back owned resources, and neither output stream reveals a synthetic path marker.
