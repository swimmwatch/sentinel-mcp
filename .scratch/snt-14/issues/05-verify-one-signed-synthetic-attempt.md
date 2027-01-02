# 05: Verify one signed first attempt in the isolated receiver

**What to build:** After a verified synthetic subscription and an authorized in-process tool call, the fixture receiver verifies the first signed attempt for an eligible lifetime. It confirms the exact stored bytes and the same Event ID in the tool result, body and header, without opening any real delivery path.

**Blocked by:** [03: Expose the recording tool only on authorized modern HTTP](03-expose-owner-http-recording-tool.md) and [04: Find the same unstarted first attempt after a failed wake](04-recover-first-attempt-after-missed-wake.md).

**Status:** ready-for-agent

## Inputs and ownership

- [First-attempt handoff](../spec.md#L48-L53), [receiver and payload-size cases](../spec.md#L57-L67), [closed policy](../../../src/mcp/http/events.ts#L146-L185), and [one queue ADR](../../../docs/adr/0004-send-events-from-our-own-queue.md#L1-L14). Consume the real tool/recording path and 04's unstarted-work interface; never use SDK `emit` or `redeliver` for product work.
- [Trusted subscription observation](../../../src/subscriptions/service.ts#L278-L308) and [read by ID](../../../src/subscriptions/service.ts#L360-L385), [owned row selection](../../../src/storage/subscription-operations.ts#L20-L45), and [existing in-process HTTP/SDK stand](../../../tests/integration/http-events.test.ts#L25-L150). The [current closed-path witness](../../../tests/integration/http-events.test.ts#L172-L187) is a separate negative check. Extend only the isolated fixture at the existing seam, separating its SDK challenge from first-attempt signing and using a plain in-memory receiver request object.
- Expected paths: `src/events/first-test-attempt.ts` (the narrow first-attempt decisions), `src/delivery/sign-test-event.ts` (header and signing adapter using Node primitives), `src/storage/test-event-operations.ts` for the actual unstarted-state claim/read as needed, and `tests/integration/http-events.test.ts`. Use a narrow read of current subscription state without exposing a subscription address or accepting a caller's generation. Register named owner edges and exact build inputs for new production source files; bind no first-attempt receiver or production sender in Bootstrap or HTTP.
- Test verifier: the public `verifyWebhookRequest` export of locked development-only `@modelcontextprotocol/client/ext/events` 2.6.0; see [manifest](../../../package.json#L52-L55), [lock](../../../package-lock.json#L470-L484), and [independence and availability](../ticket-map.md#independent-local-verifier). It must verify the request with its own code, not our signer or framing helper. No dependency change.

## Acceptance criteria

- [ ] The actual queued first attempt, after confirmed write and release, reaches only the in-process receiver for an eligible synthetic generation. Compare its body with the exact saved bytes and check occurrence time. Body `eventId`, `webhook-id` and tool ID match; the independent verifier accepts the signed request with the current synthetic key and the expected subscription header and signing time.
- [ ] A current lifetime is reread immediately before the isolated attempt. Unstarted work referring to another owner/type, stale generation, expiry, cancellation, revocation or a missing row produces no attempt. Refresh without a new generation does not masquerade as replacement. Never retarget a saved row to a replacement lifetime, and do not claim that a local reread is a network connection check.
- [ ] The UTF-8 envelope byte limit is enforced before attempting delivery: an otherwise admissible body at the boundary is not refused for size, and a synthetic oversized candidate cannot reach the receiver. Exercise the existing in-process boundary without adding tool input or a production test mode for raw bodies.
- [ ] There is one first-attempt path from saved work. A lost or ambiguous first-attempt claim does not dispatch, and attempted or ambiguous work is not replayed. Failure produces only safe categories; bodies, keys and headers are not retained in evidence. Shipped callback requests still reach neither store nor sender, and no live delivery claim is made.

## Required focused evidence

Run the isolated HTTP Events, native queue, source-policy and exact build-input integration suites. Record synthetic verification, size and stale-state outcomes separately from the closed production boundary. This ticket uses an eligible fixture with no previous key; 06 completes overlap. Apply the [common handoff and review gates](../ticket-map.md#mandatory-checks-and-review).
