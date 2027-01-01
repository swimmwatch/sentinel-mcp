# 05: Stop HTTP within the cleanup budget

**What to build:** When the operator stops the local HTTP instance, it stops admitting requests before waiting for work and releases everything it owns within the shared cleanup budget.

**Blocked by:** [03: Discover MCP as the configured owner](03-owner-mcp-discovery.md) — requires a real protected loopback exchange and its completion/cancellation path. Listener and readiness state are already provided by 01.

**Group:** G4 (parallel with 04 only under the documented file ownership).

**Status:** resolved

**Requirements:** SNT-10-07 (readiness on stop), SNT-10-08 and SNT-10-09 (cleanup diagnostics).

**Inputs:** [Spec health, lifecycle and diagnostics](../spec.md#L44-L46); [shutdown design](../../../docs/technical-design.md#L41-L46); [engineering cleanup rules](../../../docs/engineering/mcp-server.md#L7-L26); [resource deadline and ownership](../../../src/resources.ts#L20-L68). Consume 03's exchange and handler close path, not 04's capacity counter.

**Expected write scope:** `src/http.ts` and new `tests/integration/http-lifecycle.test.ts`; extend `tests/unit/resources.test.ts` only if a relevant scenario needs more coverage at the same seam. Own readiness/admission state transitions and cleanup of the listeners and their connections. Reuse the resource scope without changing the shared resource implementation. Do not edit the request boundary, the protected dispatcher or the capacity tests from other tickets.

**Test seam:** [Existing command signal and stream capture](../../../tests/integration/command.test.ts#L8-L34), loopback with 03's unchanged synthetic fixture, and [existing resource-scope race and fake-clock seam](../../../tests/unit/resources.test.ts#L31-L97). Observe a held request finishing or ending and port reuse; use a child watchdog only as a guard, not as the acceptance clock.

- [x] Upon stop, readiness falls and no new MCP work is admitted before waiting. Liveness remains a separate fact while the health listener is still serving.
- [x] An authorized in-flight request that can finish before the shared five-second deadline is allowed to finish; at the deadline any remaining exchanges are ended, with owned listeners, connections and handler resources released. A subsequent start can use the same local ports.
- [x] Stop during startup, repeated cleanup triggers and partial startup results release only resources owned by this process, once. Cleanup failure is reported without a false successful-stop diagnostic or raw sensitive content.

## G4 evidence

Shutdown implementation `330e98d16a883086b4b440f9b32675d5b54c9cd2`, installed-signal and native-release correction `3ce4f6e938cfe894f08426a9790cec335947cb95`; current `main` `8c85033924ce5923e2a37439d02c478fdf17680d`; final tested whole-task integration `42066dd1709f43c8343845320bb7ea46c05d2ee7`.

- The [lifecycle test](../../../tests/integration/http-lifecycle.test.ts) held an authorized loopback exchange. Stop left liveness at `200`, made readiness `503`, and refused new connections before the admitted exchange finished. Normal completion released the newly idle connection and left both listener ports reusable. A second request on an already-open socket was not exercised; the readiness check before dispatch was verified in code.
- A controlled clock kept an owned socket live at 4,999 ms, then observed reset and actual port reuse at 5,000 ms before delivery of the delayed close acknowledgment. A separate pending-bind case reached the same deadline with one native rollback. Cleanup without acknowledgment reported `cleanup_failed`, exit `1`, and no `server.stopped` or sensitive marker. [The handler release](../../../src/http-mcp.ts) initiates cancellation and close once and waits only within the same resource deadline; a deliberately stalled SDK close was not injected.
- The [offline package tests](../../../tests/e2e/package.test.ts) observed two `SIGTERM` signals during an ordinary synthetic HTTP drain, successful completion and clean exit with one lifecycle. The POSIX signal scenario is skipped on Windows. The tests also exercised installed default stdio and help with HTTP configuration, without HTTP activation. Red and successful reruns, including lifecycle, deadline and signal checks, were retained.
- Both original whole-task reviewers rechecked the combined corrections. No Critical or Major remained. The final independent offline gate passed 243 unit/integration and 11 distribution cases, plus Git checks. Owned listeners and processes were closed and sanitized evidence preserved. No separate product check ran.
