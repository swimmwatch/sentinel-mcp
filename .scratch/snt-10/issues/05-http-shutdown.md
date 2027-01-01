# 05: Stop HTTP within the cleanup budget

**What to build:** When the operator stops the local HTTP instance, it stops admitting requests before waiting for work and releases everything it owns within the shared cleanup budget.

**Blocked by:** [03: Discover MCP as the configured owner](03-owner-mcp-discovery.md) — requires a real protected loopback exchange and its completion/cancellation path. Listener and readiness state are already provided by 01.

**Group:** G4 (parallel with 04 only under the documented file ownership).

**Status:** ready-for-agent

**Requirements:** SNT-10-07 (readiness on stop), SNT-10-08 and SNT-10-09 (cleanup diagnostics).

**Inputs:** [Spec health, lifecycle and diagnostics](../spec.md#L44-L46); [shutdown design](../../../docs/technical-design.md#L41-L46); [engineering cleanup rules](../../../docs/engineering/mcp-server.md#L7-L26); [resource deadline and ownership](../../../src/resources.ts#L20-L68). Consume 03's exchange and handler close path, not 04's capacity counter.

**Expected write scope:** `src/http.ts` and new `tests/integration/http-lifecycle.test.ts`; extend `tests/unit/resources.test.ts` only if a relevant scenario needs more coverage at the same seam. Own readiness/admission state transitions and cleanup of the listeners and their connections. Reuse the resource scope without changing the shared resource implementation. Do not edit the request boundary, the protected dispatcher or the capacity tests from other tickets.

**Test seam:** [Existing command signal and stream capture](../../../tests/integration/command.test.ts#L8-L34), loopback with 03's unchanged synthetic fixture, and [existing resource-scope race and fake-clock seam](../../../tests/unit/resources.test.ts#L31-L97). Observe a held request finishing or ending and port reuse; use a child watchdog only as a guard, not as the acceptance clock.

- [ ] Upon stop, readiness falls and no new MCP work is admitted before waiting. Liveness remains a separate fact while the health listener is still serving.
- [ ] An authorized in-flight request that can finish before the shared five-second deadline is allowed to finish; at the deadline any remaining exchanges are ended, with owned listeners, connections and handler resources released. A subsequent start can use the same local ports.
- [ ] Stop during startup, repeated cleanup triggers and partial startup results release only resources owned by this process, once. Cleanup failure is reported without a false successful-stop diagnostic or raw sensitive content.
