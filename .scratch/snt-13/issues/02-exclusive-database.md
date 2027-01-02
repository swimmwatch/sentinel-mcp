# 02: Own one local database per HTTP core

**What to build:** An operator can start HTTP with an explicitly selected private database, see readiness only once it is owned and open, and stop the process so another start can safely reopen it.

**Blocked by:** None (can start immediately).

**Status:** resolved

## Inputs and ownership

- [Specification: storage and readiness](../spec.md#L39-L46) and [evidence](../spec.md#L52-L59); [explicit selection decision](../task.md#L48-L52); [design: private database](../../../docs/technical-design.md#L55-L77).
- [Command](../../../src/command/run-command.ts#L29-L105), [configuration](../../../src/configuration/read.ts#L3-L90), [HTTP scope](../../../src/mcp/http/run-http.ts#L107-L154), [resource checks](../../../tests/unit/resources.test.ts#L21-L97) and [packaged HTTP fixture](../../../tests/e2e/package.test.ts#L113-L175).
- Current ownership after adaptation: command and `storage/failure` handle safe errors; configuration and HTTP settings carry the validated selection; `bootstrap/run` injects only open/readiness/close into `mcp/http/run-http`; `storage/subscription-database` owns SQLite. Installed and synthetic HTTP fixtures observe the same G1 criteria. The original implementation and receipt below remain pinned to their historical base.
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
| Explicit local file, no implicit selection, memory store or URI. | [HTTP configuration](../../../src/configuration/read.ts) and [command help](../../../src/command/run-command.ts). | [HTTP health](../../../tests/integration/http-health.test.ts) and [installed package](../../../tests/e2e/package.test.ts) reject missing, empty, memory, URI, damaged or unusable selections with no listener and no path echo. |
| Default stdio, help, version, metadata and owner authorization stay intact. | [Command](../../../src/command/run-command.ts), [bootstrap](../../../src/bootstrap/run.ts) and the existing [HTTP MCP gate](../../../src/mcp/http/dispatch.ts). | [Installed package](../../../tests/e2e/package.test.ts) observes no database or listener for stdio/help/version and keeps owner discovery; [metadata](../../../tests/integration/http-metadata.test.ts) and [bearer checks](../../../tests/integration/http-mcp.test.ts) pass. |
| Private database and side files; bounded exclusive WAL/FULL before readiness. | [Database owner and opening checks](../../../src/storage/subscription-database.ts). | [Installed package](../../../tests/e2e/package.test.ts) checks private POSIX state, refusals and a busy competitor, then reopens the same store. [Store fixture](../../../tests/integration/http-health.test.ts) observes the storage settings. Windows ACL setup is an operator prerequisite, not tested here. |
| Readiness is distinct from liveness, depends on the store and both listeners, and closes first on stop. Release listeners and handler before storage; clean up a partial start. | [HTTP resource order and readiness](../../../src/mcp/http/run-http.ts) and the [shared scope](../../../src/lifecycle/resources.ts). | [Installed drain](../../../tests/e2e/package.test.ts) holds ownership while admission is closed. [Health and restart](../../../tests/integration/http-health.test.ts) and [scope tests](../../../tests/unit/resources.test.ts) observe rollback, deadlines, port reuse and same-store reopening. |
| A local write failure does not acknowledge the mutation or discard prior committed state; diagnostics are fixed and private. | [Shared write boundary](../../../src/storage/subscription-database.ts) and [safe command reporting](../../../src/command/run-command.ts) through the [failure contract](../../../src/storage/failure.ts). | [Store fixture](../../../tests/integration/http-health.test.ts) observes rollback and readiness falling; [packaged refusals](../../../tests/e2e/package.test.ts) omit synthetic path markers. Subscription-level writes, migration and the revocation command are not part of G1. |

## Integration and review

Both review axes rechecked the corrections. The store rejects replaceable POSIX ancestry and aliases, and its synchronous write scope never exposes the SQLite connection or a prepared statement. Late work is refused after either success or rollback; the focused fixture verifies that no deferred change survives reopening. The exact stdio build allowlist includes the new module. The filtered inputs compiled offline; no image was built or run. The documentation explains why a JavaScript deadline cannot interrupt synchronous local filesystem I/O. Windows directory access permissions are operator-owned and were not tested on this run. No open finding remains; see the [combined results](../task.md#g1-runtime-range-and-exclusive-sqlite-ownership).
