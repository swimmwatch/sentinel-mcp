# 03: Keep owner-only HTTP behind its typed adapter entrance

**What to build:** An authorized HTTP client still discovers the same stateless server and the operator sees the same readiness, safe refusals and cleanup. The launch path uses a typed HTTP entry; the admission module owns the dispatch callback type rather than depending on dispatcher internals.

**Blocked by:** [01](01-compose-existing-modes.md), verified G1. Does not depend on 02.

**Status:** resolved

**Inputs:** [Spec typed ownership and directed seam](../spec.md#L44-L66), [Prepare configuration and HTTP map](../prepare.md#L17-L22), [base settings](https://github.com/swimmwatch/sentinel-mcp/blob/1ac99b004f64d440a17e175fbb1104e2c5731e14/src/configuration.ts#L16-L42) and [HTTP reader](https://github.com/swimmwatch/sentinel-mcp/blob/1ac99b004f64d440a17e175fbb1104e2c5731e14/src/configuration.ts#L125-L162), [base HTTP lifetime](https://github.com/swimmwatch/sentinel-mcp/blob/1ac99b004f64d440a17e175fbb1104e2c5731e14/src/http.ts#L39-L70) and [readiness](https://github.com/swimmwatch/sentinel-mcp/blob/1ac99b004f64d440a17e175fbb1104e2c5731e14/src/http.ts#L95-L129), [base admission](https://github.com/swimmwatch/sentinel-mcp/blob/1ac99b004f64d440a17e175fbb1104e2c5731e14/src/http-boundary.ts#L28-L85), [base dispatcher](https://github.com/swimmwatch/sentinel-mcp/blob/1ac99b004f64d440a17e175fbb1104e2c5731e14/src/http-mcp.ts#L145-L249), and [existing SNT-10 observations](../../../docs/engineering/test-traceability.md#L24-L38). Matrix: A02, A09, A15, T07 and T17 (current HTTP only); AC1 ownership and AC2 behavior.

**Exact write set (ticket branch):**

- Move `src/http.ts` to `src/mcp/http/run-http.ts`, `src/http-boundary.ts` to `src/mcp/http/admission.ts` and `src/http-mcp.ts` to `src/mcp/http/dispatch.ts`. Introduce only the validated settings type in `src/mcp/http/settings.ts`. Move `src/configuration.ts` to `src/configuration/read.ts` and have it consume that type. No setting, default or error mapping changes.
- Edit `src/bootstrap/run.ts` for the validated settings type and HTTP entry import. Edit `src/command/run-command.ts` and `tests/unit/configuration.test.ts` for the configuration reader imports only. Do not touch the stdio entry, logger, lifecycle or metadata moves. All HTTP integration and package tests are read-only here: 01 already changed their command import where needed. The coordinator alone updates `.dockerignore`.

**Focused checks:** `npx vitest run tests/unit/configuration.test.ts tests/integration/http-health.test.ts tests/integration/http-metadata.test.ts tests/integration/http-mcp.test.ts tests/integration/http-capacity.test.ts tests/integration/http-lifecycle.test.ts`. Existing synthetic provider, request fixtures and deterministic cleanup only; no new HTTP case or duplicate protocol assertion is planned. Use the existing package cases for independent distribution acceptance, not direct SDK internals.

## Acceptance criteria

- [x] The bootstrap binds the HTTP runtime entrance with validated settings, a typed diagnostic sink and stop signal, never with HTTP or SDK internals. Admission owns the callback type; dispatch implements it and exposes its scoped release to the runtime. No flat HTTP/configuration shims remain.
- [x] Mode-specific settings and fixed failure categories behave as before, and the same HTTP lifetime predicate feeds admission and health. Dispatcher/health/MCP acquisition and reverse release order, not-ready during drain, partial-start rollback and bounded failure remain observable.
- [x] Existing cases still cover token-free metadata, owner authorization and refusal before body consumption, stateless discovery, size/capacity, cancellation and safe error/log redaction, with no wire, policy or SDK order change.
- [x] The deferred SQLite-dependent readiness and typed storage failure mapping remain SNT-13 work; there is no persistence, new authentication path or callback behavior here.

## Rule-to-test self-check

| Rule | Code and evidence |
| --- | --- |
| AC1 / A02: HTTP settings and dispatch contracts have actual owners; bootstrap passes validated settings and cannot see request/SDK details. | The HTTP settings declaration lives with the adapter; startup configuration remains the reader's job. The dispatch declaration belongs to admission and its reverse dependency is erased at compile time. The bootstrap binds only the selected entry. Staged body comparisons and compilation verified the relocation. |
| A09 / A15: preserve CLI denial, current owner-only admission order, stateless mode and redacted errors. | Configuration and current HTTP health/MCP/metadata suites observe the same safe failures, pre-body admission, validated identity and current stateless protocol. The moved execution bodies are unchanged. |
| T07 / AC2: one readiness predicate, existing startup and reverse release; keep capacity, cancellation and scoped lifetimes. | Existing health, capacity, lifecycle and MCP integration fixtures exercise readiness, limits, failed or pending bind, drain, disconnect and reuse of owned ports. No waiter, release policy or response was added or changed. |
| T17: storage-dependent behavior remains with SNT-13; no current SQLite, callback or authentication change. | Exact scope: four moves, one HTTP settings type, and import-only caller edits. Neither HTTP integration nor distribution fixtures changed. Full product coverage of the integrated group remains separate. |

Focused receipt at `0d44d0789c6fc11e3b76b0ed21c9a39d51172890`: baseline and post-move suites each passed 68/68 across six files; locked offline install, typecheck, scoped ESLint/format, compile and type-erasure inspection, exact path check, whitespace and Conventional Commit checks all exited 0. Existing synthetic fixture teardown confirmed release of owned listeners. No additional listeners, probes or credentialed operations were used.

Resolved on the [checked G2 tree](../task.md#g2-checked-result); neither independent review reported an HTTP finding. The group compared the emitted executable bodies and retained the ordinary installed-package results.
