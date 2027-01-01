# 01: Start and inspect local HTTP

**What to build:** An operator can explicitly start an HTTP instance and tell whether it is alive and ready on a separate loopback listener. Starting Sentinel MCP as before still serves stdio and opens no HTTP listeners.

**Blocked by:** None (can start immediately).

**Group:** G1

**Status:** resolved

**Requirements:** SNT-10-01 (activation and loopback), SNT-10-07, SNT-10-08 (startup), SNT-10-09 (stdio and configuration diagnostics).

**Inputs:** [Spec requirements](../spec.md#L38-L46); [command dispatch](../../../src/command.ts#L22-L81); [configuration](../../../src/configuration.ts#L3-L31); [resource ownership](../../../src/resources.ts#L20-L68); [health design](../../../docs/technical-design.md#L329-L333).

**Expected write scope:** `src/command.ts`, `src/configuration.ts`, new `src/http.ts` and `tests/integration/http-health.test.ts`. Establish the HTTP listener owner, typed configuration, and local readiness/admission state here. The runtime can accept a production request handler from the HTTP boundary in 02; this is not a test injection point. Reuse the current stop signal and resource scope. Keep the existing stdio server and shared resource implementation untouched. HTTP MCP dispatch stays closed in this ticket.

**Test seam:** The existing [command start/stop and capture seam](../../../tests/integration/command.test.ts#L8-L34), exercised with ordinary local HTTP requests to owned ports; [existing stdio package checks](../../../tests/e2e/package.test.ts#L61-L107) as regression evidence. Use the existing [rollback and early-stop tests](../../../tests/unit/resources.test.ts#L31-L59) as the resource baseline.

- [x] Default serving, help and version retain existing behavior and do not start HTTP. Explicit HTTP mode starts two distinct loopback-only listeners and never dispatches MCP in this slice.
- [x] Invalid required HTTP settings stop startup before binding. Configuration is read and validated once, and the rejection identifies the field without reproducing the value. No provider or external access is used for startup validation.
- [x] `GET /healthz` and `GET /readyz` answer only on the health listener. Demonstrate a live but not-ready process in this slice. Readiness requires successful local startup and a protected route admitting work, so it remains false until 03 supplies that route. It does not claim provider, database or queue health.
- [x] A failure after the first bind or a stop during startup releases owned acquisitions. Demonstrate that a later start can reuse the same owned ports without an orphaned listener.

## G1 evidence

Current `main`: `194728a63ca0c41d0ed330510a5848c505325415`. Initial implementation: `f51166c7cb386e3d732c0412a817712e65cc0be9`. Corrected and tested product revision: `efe9cd0c1f6a224c8dbac53d4973c918fabec45c`.

- The [HTTP command tests](../../../tests/integration/http-health.test.ts) observed both actual loopback listeners, invalid settings before bind with a field-only diagnostic, liveness `200`, readiness `503`, wrong-port `404` and no MCP dispatch. Both bind failures, early abort and repeated stop left reusable ports. The exact [fixture](../../../tests/integration/http-health.test.ts#L77-L90) uses two OS-assigned local ports, reserved test URL strings, the synthetic scope `sentinel:read` and subject `synthetic-owner`. The signing-key URL query test used `marker=synthetic` and made no provider request. No token, signing material, external target or login was used.
- Implementer: 38 focused tests, the coverage gate and the corrected offline installed-command probe passed. The probe exercised explicit HTTP, default stdio and help/version while checking port use and cleanup. Initial TDD failures, the initial static failures and the failed npm configuration of the first package probe were retained; reruns passed. The coordinator ran `npm run check` on both integrated revisions; the corrected run passed 173 unit/integration and 8 distribution tests. Git diff and commit checks passed. Security and workflow checks did not apply because dependencies and workflow files did not change in G1.
- Fresh Standards and Spec reviewers checked the initial diff, and the same reviewers checked the combined correction. No critical or major findings remain. Spec closed both Minor findings. Standards closed the original Major and two Minor findings; one residual Minor remains: cancellation releases the pending listener in the tested cases, but a stalled native close callback during pending bind is outside the measured shared cleanup clock. Its time bound is not established by G1. Final bounded HTTP shutdown belongs to ticket 05.
- The run left no owned process or listener. Sanitized check outputs, the package-probe receipt and review results were preserved with hash verification. No protected route, metadata or request-admission work was started.
