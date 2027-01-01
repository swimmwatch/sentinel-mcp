# 04: Bound concurrent MCP requests

**What to build:** A client can tell that the HTTP entry is at capacity. No more than 16 MCP exchanges are active, and a slot becomes available again when its exchange ends.

**Blocked by:** [03: Discover MCP as the configured owner](03-owner-mcp-discovery.md) — requires an authenticated exchange that can be held, refused, completed or cancelled.

**Group:** G4 (parallel with 05 only under the documented file ownership).

**Status:** ready-for-agent

**Requirements:** SNT-10-06 and SNT-10-04 (header refusal never reserves capacity).

**Inputs:** [Spec header and capacity rules](../spec.md#L41-L43); [acceptance evidence for limits](../spec.md#L57-L58); [engineering capacity cases](../../../docs/engineering/mcp-server.md#L32-L37). Consume 02's header decision and 03's route/exchange completion and cancellation.

**Expected write scope:** `src/http-boundary.ts` and new `tests/integration/http-capacity.test.ts` only. Own reservation and release at the checked route boundary, not the listener or stop state. Do not modify the dispatcher, provider fixture, header policy, metadata, health or body cap. The shutdown implementation in 05 uses a separate file scope.

**Test seam:** [Existing command controls](../../../tests/integration/command.test.ts#L8-L34) and the ordinary loopback boundary, reusing 03's synthetic fixture unchanged. Hold and release initialization deterministically using test coordination and observed outcomes; no load generation against other targets, wall-clock sleeps or production test hooks.

- [ ] After accepted headers, count active `/mcp` exchanges, including initialization in progress; the next request beyond 16 is refused without starting another MCP exchange. This is not a session limit.
- [ ] Refused headers reserve nothing. Metadata and health checks are not `/mcp` exchanges. A rejected initialization does not consume capacity after rejection; a subsequent valid request is admitted when a slot is available.
- [ ] Completion, refusal, cancellation and disconnect each release the corresponding slot once; a subsequent ordinary valid exchange can use it without disturbing another in-flight exchange.
