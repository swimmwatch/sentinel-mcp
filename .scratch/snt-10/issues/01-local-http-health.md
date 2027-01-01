# 01: Start and inspect local HTTP

**What to build:** An operator can explicitly start an HTTP instance and tell whether it is alive and ready on a separate loopback listener. Starting Sentinel MCP as before still serves stdio and opens no HTTP listeners.

**Blocked by:** None (can start immediately).

**Group:** G1

**Status:** ready-for-agent

**Requirements:** SNT-10-01 (activation and loopback), SNT-10-07, SNT-10-08 (startup), SNT-10-09 (stdio and configuration diagnostics).

**Inputs:** [Spec requirements](../spec.md#L38-L46); [command dispatch](../../../src/command.ts#L22-L81); [configuration](../../../src/configuration.ts#L3-L31); [resource ownership](../../../src/resources.ts#L20-L68); [health design](../../../docs/technical-design.md#L329-L333).

**Expected write scope:** `src/command.ts`, `src/configuration.ts`, new `src/http.ts` and `tests/integration/http-health.test.ts`. Establish the HTTP listener owner, typed configuration, and local readiness/admission state here. The runtime can accept a production request handler from the HTTP boundary in 02; this is not a test injection point. Reuse the current stop signal and resource scope. Keep the existing stdio server and shared resource implementation untouched. HTTP MCP dispatch stays closed in this ticket.

**Test seam:** The existing [command start/stop and capture seam](../../../tests/integration/command.test.ts#L8-L34), exercised with ordinary local HTTP requests to owned ports; [existing stdio package checks](../../../tests/e2e/package.test.ts#L61-L107) as regression evidence. Use the existing [rollback and early-stop tests](../../../tests/unit/resources.test.ts#L31-L59) as the resource baseline.

- [ ] Default serving, help and version retain existing behavior and do not start HTTP. Explicit HTTP mode starts two distinct loopback-only listeners and never dispatches MCP in this slice.
- [ ] Invalid required HTTP settings stop startup before binding. Configuration is read and validated once, and the rejection identifies the field without reproducing the value. No provider or external access is used for startup validation.
- [ ] `GET /healthz` and `GET /readyz` answer only on the health listener. Demonstrate a live but not-ready process in this slice. Readiness requires successful local startup and a protected route admitting work, so it remains false until 03 supplies that route. It does not claim provider, database or queue health.
- [ ] A failure after the first bind or a stop during startup releases owned acquisitions. Demonstrate that a later start can reuse the same owned ports without an orphaned listener.
