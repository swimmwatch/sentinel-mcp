# 01: Select one existing transport from the CLI

**What to build:** An operator starts the same installed command and gets only the selected transport. One internal bootstrap connects validated mode-specific input to the real adapter; the process entry still owns signals, streams and exit. This is a verifiable CLI-to-package slice, not an adapter-internals move.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

**Inputs:** [Spec ownership, compatibility and distribution](../spec.md#L40-L66), [installed acceptance](../spec.md#L93-L99), [Prepare command/bootstrap map](../prepare.md#L13-L29), [base CLI](../../../src/cli.ts#L1-L28), [base command](../../../src/command.ts#L18-L103), [base configuration](../../../src/configuration.ts#L16-L54), [command cases](../../../tests/integration/command.test.ts#L38-L111), [archive/activation](../../../tests/e2e/package.test.ts#L63-L111) and [shutdown](../../../tests/e2e/package.test.ts#L216-L243). Matrix: A03, A11; AC1 ownership and AC2 behavior.

**Exact write set (ticket branch):**

- `src/cli.ts`: change only the command import. Move `src/command.ts` to `src/command/run-command.ts`. Add `src/bootstrap/run.ts` and `src/mcp/stdio/run-stdio.ts`. Bootstrap initially calls the existing `src/http.ts` and the new stdio entry; the stdio entry calls existing `src/server.ts` and `src/events.ts`. Configuration stays put until 03. No old command re-export.
- Edit `tests/integration/command.test.ts`, `tests/integration/http-capacity.test.ts`, `tests/integration/http-health.test.ts`, `tests/integration/http-lifecycle.test.ts`, `tests/integration/http-mcp.test.ts` and `tests/integration/http-metadata.test.ts`: update the command import only. Do not change their expectations or duplicate scenarios.
- Edit `tests/e2e/package.test.ts` only for missing installed observations at the existing seam: safe invalid-setting refusal and modern stdio discovery with the production empty Events list. Reuse the existing child/installed-package and JSON-RPC helpers; do not make a new fixture or repeat HTTP or shutdown cases already present. Keep existing historical case line references stable where practicable by appending cases. No other ticket writes this suite. The coordinator alone updates `.dockerignore` in integration.

**Focused checks:** Existing command integration suite, `npm run typecheck`, and `npm run test:e2e` using the existing offline install. Archive layout, command outcomes and significant subprocess behavior belong to the distribution seam. Record the original command behavior, installed observations and any platform skip separately from the group gate. See the [map](../ticket-map.md#group-and-later-product-gates) for scope and cleanup.

## Acceptance criteria

- [ ] One bootstrap accepts the real normalized stdio/HTTP choice with typed settings or streams, diagnostic sink and stop signal, and starts only the selected adapter. It does not import provider/SDK internals or make domain decisions.
- [ ] Help/version and invalid arguments do not start either transport; normal serving validates the chosen mode once. Output, precedence, default stdio, explicit HTTP, settings, exit codes, stdout/stderr and leak fallback remain unchanged.
- [ ] The actual locked offline-installed binary retains archive/bin/exports behavior, unchanged identity, the empty production modern stdio Events list and stable redacted invalid-setting refusal. Existing installed HTTP activation and stop tests remain in the suite.
- [ ] All named callers compile and the old command source path is gone. The final package tests use its compiled declared binary, not a source alias or a compatibility barrel.
