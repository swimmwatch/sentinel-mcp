# 04: Bound concurrent MCP requests

**What to build:** A client can tell that the HTTP entry is at capacity. No more than 16 MCP exchanges are active, and a slot becomes available again when its exchange ends.

**Blocked by:** [03: Discover MCP as the configured owner](03-owner-mcp-discovery.md) — requires an authenticated exchange that can be held, refused, completed or cancelled.

**Group:** G4 (parallel with 05 only under the documented file ownership).

**Status:** resolved

**Requirements:** SNT-10-06 and SNT-10-04 (header refusal never reserves capacity).

**Inputs:** [Spec header and capacity rules](../spec.md#L41-L43); [acceptance evidence for limits](../spec.md#L57-L58); [engineering capacity cases](../../../docs/engineering/mcp-server.md#L32-L37). Consume 02's header decision and 03's route/exchange completion and cancellation.

**Expected write scope:** `src/http-boundary.ts` and new `tests/integration/http-capacity.test.ts` only. Own reservation and release at the checked route boundary, not the listener or stop state. Do not modify the dispatcher, provider fixture, header policy, metadata, health or body cap. The shutdown implementation in 05 uses a separate file scope.

**Test seam:** [Existing command controls](../../../tests/integration/command.test.ts#L8-L34) and the ordinary loopback boundary, reusing 03's synthetic fixture unchanged. Hold and release initialization deterministically using test coordination and observed outcomes; no load generation against other targets, wall-clock sleeps or production test hooks.

- [x] After accepted headers, count active `/mcp` exchanges, including initialization in progress; the next request beyond 16 is refused without starting another MCP exchange. This is not a session limit.
- [x] Refused headers reserve nothing. Metadata and health checks are not `/mcp` exchanges. A rejected initialization does not consume capacity after rejection; a subsequent valid request is admitted when a slot is available.
- [x] Completion, refusal, cancellation and disconnect each release the corresponding slot once; a subsequent ordinary valid exchange can use it without disturbing another in-flight exchange.

## G4 evidence

Capacity implementation `7c8b88c74d56209aae3a420bb187a302673ec060`; current `main` `8c85033924ce5923e2a37439d02c478fdf17680d`; final tested whole-task integration `42066dd1709f43c8343845320bb7ea46c05d2ee7`.

- The [capacity test](../../../tests/integration/http-capacity.test.ts#L94-L143) used 16 ordinary held synthetic owner discoveries on owned loopback, then observed `503` without `100 Continue` for one excess request. It observed `404` and `403` for disallowed headers at capacity and `200` for metadata and both probes. Releasing an exchange allowed another one after completion, rejected initialization or an aborted upload and disconnect, without stranding a slot or stopping another admitted exchange. The [boundary](../../../src/http-boundary.ts) waits for both dispatch settlement and response finish/close before releasing once; a separately cancelled tool call was not exercised because no tools are implemented.
- The initial boundary returned `200` for the excess request and initially failed the disconnect regression without close observation. The final 70-test focused regression and static check passed. The first static failure and the successful reruns were retained. No actual token, external target or load run was used; all three fixture/listener ports were reusable.
- Whole-task review corrections on the dispatcher and its tests were approved and recorded separately in the [Task record](../task.md#comments). Both original reviewers rechecked the combined corrections. The final independent offline gate passed 243 unit/integration and 11 distribution cases plus Git checks. No Critical or Major remained. No separate product check ran.
