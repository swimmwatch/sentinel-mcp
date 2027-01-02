# 02: Own one local database per HTTP core

**What to build:** An operator can start HTTP with an explicitly selected private database, see readiness only once it is owned and open, and stop the process so another start can safely reopen it.

**Blocked by:** None (can start immediately).

**Status:** resolved

## Inputs and ownership

- [Specification: storage and readiness](../spec.md#L39-L46) and [evidence](../spec.md#L52-L59); [explicit selection decision](../task.md#L48-L52); [design: private database](../../../docs/technical-design.md#L55-L77).
- [CLI dispatch and diagnostics](../../../src/command.ts#L29-L102), [configuration](../../../src/configuration.ts#L3-L40), [HTTP health and ownership scope](../../../src/http.ts#L77-L129), [existing resource checks](../../../tests/unit/resources.test.ts#L21-L97) and [packaged HTTP fixture](../../../tests/e2e/package.test.ts#L113-L175).
- Expected production changes: `src/configuration.ts`, `src/command.ts` (HTTP configuration help and safe storage error reporting only), `src/http.ts`, new `src/subscription-database.ts`. Expected tests: `tests/e2e/package.test.ts` and required synthetic configuration updates in `tests/helpers/http-provider.ts`, `tests/integration/http-health.test.ts` and `tests/integration/http-metadata.test.ts`. Updates to the existing fixtures add owned selection only; leave their prior assertions intact except for new configuration expectations. No edits to 01's manifest or range test.
- Establish the shared internal opener, readiness state and transaction/close boundary described in the [map](../ticket-map.md#shared-boundaries). No migrations, subscription API or revocation command yet. Ticket 03 adds the migration gate inside this opening lifecycle.

## Acceptance criteria

- [x] Packaged HTTP rejects missing or unusable selection without echoing the supplied value. Default stdio, help and version do not open the database or start HTTP by implication; metadata and existing owner checks are unchanged.
- [x] With an owned disposable database selected, HTTP opens privately in WAL with `synchronous=FULL` and is ready only after the store and listeners are available. `/healthz` and `/readyz` remain separate signals on the existing health listener.
- [x] With one local packaged process holding the store, a second attempt for that same store exits nonzero with a fixed, sanitized busy reason and never becomes ready. Stopping the owner process lets a later local start reopen the database.
- [x] Use the existing stop/deadline and partial-start tests to show that admission closes first, then handlers and listeners are released before the database. Failed acquisition rolls back owned resources, and neither output stream reveals a synthetic path marker.

## Focused evidence and self-check

Implementation `4b627ff951f5eb65c94b4e1d4d1e7572d8a71ee0`, based on `d3bb1ab3e9bb100fb9fbba75473147bdfa5d9cdf`. Focused HTTP and resource checks passed 65/65; the offline installed package passed 14/14. Initial type/build checks failed on non-erasable TypeScript; the retry passed. Initial lint found local issues that were corrected and a compatibility false positive on the approved SQLite module. The scoped correction keeps individual API checks and the code execution ban; its allowed and rejected cases passed 27/27 in the lint policy suite.

| Rule | Code | Test or observation |
| --- | --- | --- |
| Explicit local file, no implicit selection, memory store or URI. | [HTTP configuration](../../../src/configuration.ts) and [command help](../../../src/command.ts). | [HTTP health](../../../tests/integration/http-health.test.ts) and [installed package](../../../tests/e2e/package.test.ts) reject missing, empty, memory, URI, damaged or unusable selections with no listener and no path echo. |
| Default stdio, help, version, metadata and owner authorization stay intact. | [Command dispatch](../../../src/command.ts) and the existing [HTTP MCP gate](../../../src/http-mcp.ts). | [Installed package](../../../tests/e2e/package.test.ts) observes no database or listener for stdio/help/version and keeps owner discovery; [metadata](../../../tests/integration/http-metadata.test.ts) and [bearer checks](../../../tests/integration/http-mcp.test.ts) pass. |
| Private database and side files; bounded exclusive WAL/FULL before readiness. | [Database owner and opening checks](../../../src/subscription-database.ts). | [Installed package](../../../tests/e2e/package.test.ts) checks private POSIX state, refusals and a busy competitor, then reopens the same store. [Store fixture](../../../tests/integration/http-health.test.ts) observes the storage settings. Windows ACL setup is an operator prerequisite, not tested here. |
| Readiness is distinct from liveness, depends on the store and both listeners, and closes first on stop. Release listeners and handler before storage; clean up a partial start. | [HTTP resource order and readiness](../../../src/http.ts) and the [shared scope](../../../src/resources.ts). | [Installed drain](../../../tests/e2e/package.test.ts) holds ownership while admission is closed. [Health and restart](../../../tests/integration/http-health.test.ts) and [scope tests](../../../tests/unit/resources.test.ts) observe rollback, deadlines, port reuse and same-store reopening. |
| A local write failure does not acknowledge the mutation or discard prior committed state; diagnostics are fixed and private. | [Shared write boundary](../../../src/subscription-database.ts) and [safe command reporting](../../../src/command.ts). | [Store fixture](../../../tests/integration/http-health.test.ts) observes rollback and readiness falling; [packaged refusals](../../../tests/e2e/package.test.ts) omit synthetic path markers. Subscription-level writes, migration and the revocation command are not part of G1. |

## Integration and review

Both review axes rechecked the corrections. The store rejects replaceable POSIX ancestry and aliases, and its synchronous write scope never exposes the SQLite connection or a prepared statement. Late work is refused after either success or rollback; the focused fixture verifies that no deferred change survives reopening. The exact stdio build allowlist includes the new module. The filtered inputs compiled offline; no image was built or run. The documentation explains why a JavaScript deadline cannot interrupt synchronous local filesystem I/O. Windows directory access permissions are operator-owned and were not tested on this run. No open finding remains; see the [combined results](../task.md#g1-runtime-range-and-exclusive-sqlite-ownership).
