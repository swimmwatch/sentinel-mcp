# 01: Select one existing transport from the CLI

**What to build:** An operator starts the same installed command and gets only the selected transport. One internal bootstrap connects validated mode-specific input to the real adapter; the process entry still owns signals, streams and exit. This is a verifiable CLI-to-package slice, not an adapter-internals move.

**Blocked by:** None (can start immediately).

**Status:** resolved

**Inputs:** [Spec ownership, compatibility and distribution](../spec.md#L40-L66), [installed acceptance](../spec.md#L93-L99), [Prepare command/bootstrap map](../prepare.md#L13-L29), [base CLI](../../../src/cli.ts#L1-L28), [base command](https://github.com/swimmwatch/sentinel-mcp/blob/a5a0cef507eb71ac52de5bb8c96acc479bc0cab0/src/command.ts#L18-L103), [base configuration](../../../src/configuration.ts#L16-L54), [command cases](../../../tests/integration/command.test.ts#L38-L111), [base archive/activation](https://github.com/swimmwatch/sentinel-mcp/blob/a5a0cef507eb71ac52de5bb8c96acc479bc0cab0/tests/e2e/package.test.ts#L63-L111) and [base shutdown](https://github.com/swimmwatch/sentinel-mcp/blob/a5a0cef507eb71ac52de5bb8c96acc479bc0cab0/tests/e2e/package.test.ts#L216-L243). Matrix: A03, A11; AC1 ownership and AC2 behavior.

**Exact write set (ticket branch):**

- `src/cli.ts`: change only the command import. Move `src/command.ts` to `src/command/run-command.ts`. Add `src/bootstrap/run.ts` and `src/mcp/stdio/run-stdio.ts`. Bootstrap initially calls the existing `src/http.ts` and the new stdio entry; the stdio entry calls existing `src/server.ts` and `src/events.ts`. Configuration stays put until 03. No old command re-export.
- Edit `tests/integration/command.test.ts`, `tests/integration/http-capacity.test.ts`, `tests/integration/http-health.test.ts`, `tests/integration/http-lifecycle.test.ts`, `tests/integration/http-mcp.test.ts` and `tests/integration/http-metadata.test.ts`: update the command import only. Do not change their expectations or duplicate scenarios.
- Edit `tests/e2e/package.test.ts` only for missing installed observations at the existing seam: safe invalid-setting refusal and modern stdio discovery with the production empty Events list. Reuse the existing child/installed-package and JSON-RPC helpers; do not make a new fixture or repeat HTTP or shutdown cases already present. Keep existing historical case line references stable where practicable by appending cases. No other ticket writes this suite. The coordinator alone updates `.dockerignore` in integration.

**Focused checks:** Existing command integration suite, `npm run typecheck`, and `npm run test:e2e` using the existing offline install. Archive layout, command outcomes and significant subprocess behavior belong to the distribution seam. Record the original command behavior, installed observations and any platform skip separately from the group gate. See the [map](../ticket-map.md#group-and-later-product-gates) for scope and cleanup.

## Acceptance criteria

- [x] One bootstrap accepts the real normalized stdio/HTTP choice with typed settings or streams, diagnostic sink and stop signal, and starts only the selected adapter. It does not import provider/SDK internals or make domain decisions.
- [x] Help/version and invalid arguments do not start either transport; normal serving validates the chosen mode once. Output, precedence, default stdio, explicit HTTP, settings, exit codes, stdout/stderr and leak fallback remain unchanged.
- [x] The actual locked offline-installed binary retains archive/bin/exports behavior, unchanged identity, the empty production modern stdio Events list and stable redacted invalid-setting refusal. Existing installed HTTP activation and stop tests remain in the suite.
- [x] All named callers compile and the old command source path is gone. The final package tests use its compiled declared binary, not a source alias or a compatibility barrel.

## Rule-to-test self-check

| Rule | Code or unchanged owner | Existing or added observation |
| --- | --- | --- |
| One typed mode selection without SDK or provider knowledge | [Bootstrap](../../../src/bootstrap/run.ts) receives validated settings or stdio streams; the [command](../../../src/command/run-command.ts#L82-L89) delegates once. | Existing installed HTTP discovery and stdio/help with configured HTTP settings; inspect the actual typed edges rather than an internal call counter. |
| Process-only signals, streams and final exit | [Process entry](../../../src/cli.ts) changes only the command import. | Existing installed EOF, supported signals, repeated HTTP stop and leak fallback; current lint policy cases continue to enforce the execution ban and stdout ownership. |
| Help/version precedence and invalid argument refusal precede settings and setup | [Command parsing and early returns](../../../src/command/run-command.ts#L46-L83). | Existing command help/version/refusal cases and HTTP invalid-settings help/version cases; precedence remains in the unchanged ordered branches. |
| Read only applicable settings; preserve defaults, exit codes and error categories | [Configuration reader](../../../src/configuration.ts) unchanged; [command startup and mapping](../../../src/command/run-command.ts#L82-L99). | Existing configuration and command suites; added installed invalid-setting refusal observes status, empty stdout, fixed field/code and absence of the synthetic marker. |
| Stdio uses the same real transport, registry and connection | [Stdio entry](../../../src/mcp/stdio/run-stdio.ts) calls the unchanged [connection](../../../src/server.ts) and [registry](../../../src/events.ts). | The added installed observations cover modern discovery and the empty production Events list; existing client and in-memory cases cover identity, legacy hiding, synthetic Events and teardown. No HTTP attachment. |
| Keep HTTP admission, dispatch, readiness, lifecycle and resource limits | [Bootstrap](../../../src/bootstrap/run.ts) passes the original input to the unchanged HTTP, dispatcher, admission and shared resource modules. | Existing HTTP owner, metadata, health, capacity, disconnect, partial bind, drain and bounded cleanup cases; existing installed HTTP uses the compiled binary. No duplicate HTTP fixture. |
| Preserve package surface and exact runtime and test-caller scope | Unchanged manifest, lock, tooling and adapter code; old command path removed, only the seven command import sites change outside the move. | Build, typecheck, actual package install and contents, exact Git path and import-only caller audit. The new dependency-direction guard remains G4. |
| Exact selected build context and intermediate documentation | Coordinator owns the [allowlist](../../../.dockerignore), [interim import guidance](../../../docs/engineering/imports.md) and [checklist path](../../../docs/agents/workflow/refactoring-checklist.md). | Compare the exact context to the runtime tree and compile just those inputs offline. This is not an image build or a deployment check. |

Focused ticket receipts: command integration 10/10; typecheck exit 0; offline installed package 13/13; existing HTTP, Events, configuration, resource and lint-policy cases 102/102; scoped ESLint, Prettier and Git checks exit 0. Both new installed observations also passed on the pre-move runtime as conservation checks. An initial wrapper returned 1 after the test program passed because its owned temporary directory contained the Node compile cache; the repeat with that cache disabled passed. Full group and independent review results are separate.

## Resolution

Checked candidate `4b2cf2794b1a0e3bbf5a7b7da9228a0c02902fef` on main `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0`. The [installed stdio lifecycle](../../../tests/e2e/package.test.ts#L245-L294) now bounds reply and exit waits and awaits confirmed child close; the [invalid setting and modern discovery cases](../../../tests/e2e/package.test.ts#L297-L339) use a hard timeout and the existing discovery fixture. Historical e2e cases are unchanged at lines 57–243. These were test-harness corrections, not product behavior changes. Exceptional helper paths were verified by review without separate fault injection.

After the corrections, `npm run check` exited 0 (249 unit/integration and 13 distribution tests, no Linux skips); Git whitespace and Conventional Commit checks exited 0. The filtered 13-source plus four package/build-input compile passed offline (`npm ci --offline --ignore-scripts --no-audit --no-fund` and `npm run build`, both exit 0). Both original reviewers confirmed no findings remain. [The G1 record](../task.md#g1-one-bootstrap-for-the-existing-modes) gives scope, evidence and cleanup. G2 is not started.
