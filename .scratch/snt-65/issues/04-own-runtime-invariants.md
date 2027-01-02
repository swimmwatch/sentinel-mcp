# 04: Keep shared identity, diagnostics and resource lifetime under explicit owners

**What to build:** Both adapters and the command continue to report the same identity and safe failures and release resources under the same rules. Their current callers use owned leaf modules instead of obsolete flat helper paths, with no duplicated identity or general-purpose shared container.

**Blocked by:** [02](02-own-stdio-adapter.md) and [03](03-own-http-adapter.md), verified G2.

**Status:** resolved

**Inputs:** [Spec leaf ownership](../spec.md#L44-L54) and [lifetime](../spec.md#L62-L66), [Prepare shared modules](../prepare.md#L23-L27), [base identity](../../../src/metadata.ts#L1-L10), [base logger](https://github.com/swimmwatch/sentinel-mcp/blob/c6b7373cf9ff8ffe15d9c6f47904a0e64b26de43/src/logger.ts#L1-L19), [base resources](https://github.com/swimmwatch/sentinel-mcp/blob/c6b7373cf9ff8ffe15d9c6f47904a0e64b26de43/src/resources.ts#L1-L69), and the final G2 adapter factories in their owned files. Use the current [traceability entries](../../../docs/engineering/test-traceability.md#L15-L20). Matrix: A13–A14, A16, A25–A26, T15 and T25; AC1 ownership and AC2 behavior.

**Exact write set (ticket branch):**

- Move `src/logger.ts` to `src/diagnostics/logger.ts` and `src/resources.ts` to `src/lifecycle/resources.ts`. Edit `src/metadata.ts` in place to own the shared SDK-free MCP identity without changing manifest lookup or CLI identity.
- Rewrite the moved imports in `src/bootstrap/run.ts`, `src/command/run-command.ts`, `src/configuration/read.ts`, `src/mcp/stdio/run-stdio.ts`, `src/mcp/stdio/connection.ts`, `src/mcp/stdio/events.ts`, `src/mcp/http/run-http.ts` and `src/mcp/http/dispatch.ts`. Only the two MCP factories additionally consume the shared identity. Do not edit HTTP admission/settings, CLI process mechanics, or change dependency direction.
- Retarget existing imports in `tests/unit/logger.test.ts`, `tests/unit/resources.test.ts`, `tests/unit/configuration.test.ts` and `tests/integration/events.test.ts`. Update the existing allowed logger import sample in `tests/integration/lint-policy.test.ts` to the moved path, still under the current rule. Ticket 05 later owns changes to that suite for the new rule. Update only moved path links in `docs/engineering/logging.md`, `docs/engineering/mcp-server.md` and `docs/engineering/events.md` (resource link). The coordinator alone updates `.dockerignore`.

**Focused checks:** `npx vitest run tests/unit/logger.test.ts tests/unit/resources.test.ts tests/unit/configuration.test.ts tests/integration/documentation.test.ts`, plus `npm run build` for all static import rewrites. The combined gate runs the already-updated Events and lint-policy fixtures and package tests. Do not add a second implementation for five-second timeouts, an extra diagnostic field or a test of duplicate identity constants.

## Acceptance criteria

- [x] The real graph uses the owned diagnostics and lifecycle leaves; no old flat imports or aliases remain. Only one SDK-free value owns the existing MCP identity, preserving manifest lookup, title/name/version, and command text.
- [x] Existing resource cases prove cleanup order, one release, bounded completion, and retained primary and cleanup failures. Preserve each current timeout owner unless it already expresses the same invariant; equal numbers are not a reason to join them.
- [x] Existing logger, command and resource suites still protect thresholds, fixed reason categories, protected scalar diagnostics, protocol-only stdout when serving and absence of raw data or error messages. Future operation correlation remains with a real later consumer.
- [x] Current guide links and the existing lint witness resolve on the integrated tree. Shared rewrites and the context allowlist match the actual paths; no image/runtime change or additional guidance system is introduced.

## Rule-to-test self-check

| Rule | Code and evidence |
| --- | --- |
| AC1 / A13–A14: shared leaves have narrow owners and one SDK-free MCP identity. | The diagnostics and lifecycle leaves moved byte for byte and still import no other product module. Both MCP factories consume the existing name/title/version from a common leaf; the command keeps its original manifest lookup and help/version behavior. Staged path and factory inspection, production compile and existing command/Events tests cover the move. |
| AC2 / T25: keep release order, deadline, primary cause and cleanup failure. | Existing resource fixtures exercise successful and failing acquisition, late stop, reverse release and bounded cleanup. The lifecycle code is unchanged and separately owned transport timeouts were not combined. |
| A16 / T15: safe logging, fixed reasons and stdout discipline. | Existing logger, command and Events tests check scalar diagnostics, thresholds, redaction and protocol output. The synthetic and installed transport seams, not SDK internals, cover the combined graph. |
| AC4 / A25–A26: affected guides and the existing lint witness use the moved paths. | Existing documentation and lint suites pass with only path retargets. No new lint rule or package/runtime configuration in this ticket. Exact offline context is a separate coordinator check. |

Focused receipt at `0448b630164f041f460651872b0980bd14652a7f`: baseline and candidate each passed 92 focused and 39 existing command/Events/lint cases. Locked offline setup, both builds, typecheck, scoped lint/format and Git checks exited 0. No ticket process or listener remains.

Standards found a minor SDK object lifetime change: an in-process legacy recipient could mutate a shared identity object. The same reviewer confirmed closure on `dc5bf50cd1ac2a4179edc361590d466b70c1c683`: both factories keep independent shallow copies at their original lifetimes; all three scalar values still have one owner. The 15 focused command/Events cases passed before and after the correction; build, typecheck, scoped lint/format and Git checks exited 0. The independent tree comparison confirmed the original factory bodies after expansion of the identical identity value. The [G3 result](../task.md#g3-checked-result) records the final full gate.
