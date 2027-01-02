# 04: Keep shared identity, diagnostics and resource lifetime under explicit owners

**What to build:** Both adapters and the command continue to report the same identity and safe failures and release resources under the same rules. Their current callers use owned leaf modules instead of obsolete flat helper paths, with no duplicated identity or general-purpose shared container.

**Blocked by:** [02](02-own-stdio-adapter.md) and [03](03-own-http-adapter.md), verified G2.

**Status:** ready-for-agent

**Inputs:** [Spec leaf ownership](../spec.md#L44-L54) and [lifetime](../spec.md#L62-L66), [Prepare shared modules](../prepare.md#L23-L27), [base identity](../../../src/metadata.ts#L1-L10), [base logger](../../../src/logger.ts#L1-L19), [base resources](../../../src/resources.ts#L1-L69), and the final G2 adapter factories in their owned files. Use the current [traceability entries](../../../docs/engineering/test-traceability.md#L15-L20). Matrix: A13–A14, A16, A25–A26, T15 and T25; AC1 ownership and AC2 behavior.

**Exact write set (ticket branch):**

- Move `src/logger.ts` to `src/diagnostics/logger.ts` and `src/resources.ts` to `src/lifecycle/resources.ts`. Edit `src/metadata.ts` in place to own the shared SDK-free MCP identity without changing manifest lookup or CLI identity.
- Rewrite the moved imports in `src/bootstrap/run.ts`, `src/command/run-command.ts`, `src/configuration/read.ts`, `src/mcp/stdio/run-stdio.ts`, `src/mcp/stdio/connection.ts`, `src/mcp/stdio/events.ts`, `src/mcp/http/run-http.ts` and `src/mcp/http/dispatch.ts`. Only the two MCP factories additionally consume the shared identity. Do not edit HTTP admission/settings, CLI process mechanics, or change dependency direction.
- Retarget existing imports in `tests/unit/logger.test.ts`, `tests/unit/resources.test.ts`, `tests/unit/configuration.test.ts` and `tests/integration/events.test.ts`. Update the existing allowed logger import sample in `tests/integration/lint-policy.test.ts` to the moved path, still under the current rule. Ticket 05 later owns changes to that suite for the new rule. Update only moved path links in `docs/engineering/logging.md`, `docs/engineering/mcp-server.md` and `docs/engineering/events.md` (resource link). The coordinator alone updates `.dockerignore`.

**Focused checks:** `npx vitest run tests/unit/logger.test.ts tests/unit/resources.test.ts tests/unit/configuration.test.ts tests/integration/documentation.test.ts`, plus `npm run build` for all static import rewrites. The combined gate runs the already-updated Events and lint-policy fixtures and package tests. Do not add a second implementation for five-second timeouts, an extra diagnostic field or a test of duplicate identity constants.

## Acceptance criteria

- [ ] The real graph uses the owned diagnostics and lifecycle leaves; no old flat imports or aliases remain. Only one SDK-free value owns the existing MCP identity, preserving manifest lookup, title/name/version, and command text.
- [ ] Existing resource cases prove cleanup order, one release, bounded completion, and retained primary and cleanup failures. Preserve each current timeout owner unless it already expresses the same invariant; equal numbers are not a reason to join them.
- [ ] Existing logger, command and resource suites still protect thresholds, fixed reason categories, protected scalar diagnostics, protocol-only stdout when serving and absence of raw data or error messages. Future operation correlation remains with a real later consumer.
- [ ] Current guide links and the existing lint witness resolve on the integrated tree. Shared rewrites and the context allowlist match the actual paths; no image/runtime change or additional guidance system is introduced.
