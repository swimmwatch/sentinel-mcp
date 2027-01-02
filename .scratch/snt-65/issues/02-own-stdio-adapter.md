# 02: Keep stdio negotiation and shutdown inside its adapter

**What to build:** A stdio client sees the same capabilities and shutdown behavior while the stdio entry owns its connection and factory. The production adapter and the existing SDK-linked in-memory test use the same connection interface. No other transport receives that implementation.

**Blocked by:** [01](01-compose-existing-modes.md), verified G1.

**Status:** resolved

**Inputs:** [Spec adapter ownership](../spec.md#L44-L54), [stdio/lifetime contract](../spec.md#L64-L66), [Prepare stdio map](../prepare.md#L18-L19), [base connection](https://github.com/swimmwatch/sentinel-mcp/blob/1ac99b004f64d440a17e175fbb1104e2c5731e14/src/server.ts#L11-L59), [base Events factory](https://github.com/swimmwatch/sentinel-mcp/blob/1ac99b004f64d440a17e175fbb1104e2c5731e14/src/events.ts#L1-L15), [existing in-memory cases](../../../tests/integration/events.test.ts#L14-L105), [Events guide](../../../docs/engineering/events.md#L5-L19), and the stdio entry introduced by 01. Matrix: A04, A28; AC1 ownership and AC2 behavior.

**Exact write set (ticket branch):** Move `src/server.ts` to `src/mcp/stdio/connection.ts` and `src/events.ts` to `src/mcp/stdio/events.ts`. Edit `src/mcp/stdio/run-stdio.ts` to connect them; edit `tests/integration/events.test.ts` for imports only and `docs/engineering/events.md` for the registry path and accurate current production placement/capabilities. Leave its resource link intact until that move in 04. Do not write bootstrap, shared leaves, HTTP, command integration or package tests. The coordinator alone updates `.dockerignore`.

**Focused checks:** Run `npx vitest run tests/integration/events.test.ts` and the existing build (`npm run build`) for the production entry and static import path. Reuse the current synthetic test registry; no new Events, test seam, timeout or protocol behavior. The installed acceptance is part of 01/the integrated gate, not another package fixture here.

## Acceptance criteria

- [x] The stdio entry instantiates the real transport and empty registry; the connection keeps SDK negotiation, completion and scoped shutdown private to stdio. No old flat source shims or new package exports remain.
- [x] The existing client observes modern capability advertisement and legacy hiding, synthetic matching and event identity, and no new production event type or HTTP registry attachment.
- [x] The same in-memory cases prove stop with an open subscription and safe diagnostics without synthetic event content. The guide distinguishes the synthetic test behavior from the empty production registry.

## Rule-to-test self-check

| Rule | Code and evidence |
| --- | --- |
| A04 / AC1: real stdio entry owns the transport and registry; keep negotiation and completion within the adapter. | The stdio entry now imports its own connection and registry. The connection moved byte for byte; the Events factory changed only its descriptive comment. Build emits the nested modules and no old shim. |
| AC2 / A28: revision behavior, matching and identity unchanged. | The existing in-memory discovery tests cover modern advertisement and legacy hiding; the same linked-transport fixture asserts matching and stable synthetic identity. Only its imports change. |
| AC2 / A28: stop with an open subscription, confirmed cleanup and safe diagnostics. | The existing disconnect, open-subscription stop and failed event cases observe cleanup and absence of event content. The unchanged connection keeps the same scoped resource release, reason codes and precedence. |
| Empty production registry, no new event type, no HTTP attachment. | The guide distinguishes the production adapter and synthetic fixture; the existing installed-product checks are separate evidence and remain part of the integrated gate. |

Focused receipt at `7652c65a2351265708b4e95ed3d0802dbe1158e4`: baseline and moved tests each passed 5/5; locked offline install, baseline and candidate builds, emitted-path inspection, exact path check, Git whitespace and Conventional Commit checks exited 0. No listener was opened for the in-memory ticket checks. The group gate and independent reviews are separate.

Resolved on the [checked G2 tree](../task.md#g2-checked-result); neither independent review reported a stdio finding. The combined local gate retained the existing installed-product checks.
