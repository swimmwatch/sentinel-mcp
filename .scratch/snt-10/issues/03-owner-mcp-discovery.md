# 03: Discover MCP as the configured owner

**What to build:** With ordinary synthetic owner credentials a local MCP client can discover the installed server's name and version. Requests without authorization or with bodies above the approved size do not reach MCP.

**Blocked by:** [02: Discover metadata at the HTTP boundary](02-protected-resource-metadata.md) — requires its checked route and stable bearer challenge.

**Group:** G3

**Status:** ready-for-agent

**Requirements:** SNT-10-01 (MCP revision and identity), SNT-10-02 (challenge continuity), SNT-10-03, SNT-10-04 (valid-token refusal at the header boundary), SNT-10-05, SNT-10-07 (ready with an admitting route), SNT-10-09 (HTTP redaction).

**Inputs:** [Spec transport, authorization and size limits](../spec.md#L38-L46); [Prepare SDK findings](../task.md#L27-L32); [approved dependencies](../../../docs/technical-design.md#L350-L361); [existing identity and stdio](../../../src/server.ts#L18-L55); [diagnostic privacy](../../../docs/engineering/logging.md#L38-L51). Consume the validated startup settings and the route/challenge from 01–02.

**Expected write scope:** new `src/http-mcp.ts`, `src/http-boundary.ts` (attach the protected dispatcher), `package.json`, `package-lock.json`, new `tests/integration/http-mcp.test.ts` and `tests/helpers/http-provider.ts` (synthetic first-party fixture only), and `tests/e2e/package.test.ts`. The only new direct runtime packages are approved `@modelcontextprotocol/node` and `jose`. Leave the default stdio transport, SDK pins, events and all other contracts intact. The dispatcher has a normal completion/cancellation and handler-close path for 04–05; no test-only product interface is added. Do not attach the dispatcher until both owner verification and the body cap are in place.

**Test seam:** Ordinary loopback requests at the [command seam](../../../tests/integration/command.test.ts#L8-L34) with the synthetic provider fixture, and one packaged identity check through the [offline install harness](../../../tests/helpers/installed-package.ts#L25-L49) and the [modern discovery fixture](../../../tests/helpers/protocol.ts#L13-L25). Test Sentinel's acceptance and refusals, not the provider's login behavior or cryptographic internals.

- [ ] After local startup and protected route activation, the separate readiness probe reports ready. With an ordinary valid synthetic owner token, `server/discover` at revision `2026-07-28` returns the installed package name and version. The HTTP handler is stateless and has no older handshake bridge. Existing stdio distribution checks still pass.
- [ ] Verify signature against the configured provider's trusted signing keys, required expiration and validity, matching `iss` and `aud`, exact owner `sub`, and required scope. Missing, unusable, wrong-claim, expired, not-yet-valid, missing-expiration and invalid-signature fixtures are refused. Unavailable verification admits nothing. Use standard `401` or `403` as applicable and the existing metadata challenge; no private claims or values leak.
- [ ] Validating `Host` and any supplied `Origin` still precedes reservation and body access even with a valid synthetic token. On acceptable headers, failed authorization refuses `/mcp` without waiting for the body. Token-free metadata remains readable.
- [ ] Configure the **1 MiB** cap at both the Node adapter and SDK. A valid request of exactly 1 MiB is not refused for size; an oversized request receives `413` without dispatch, including an ordinary request without a declared length.
- [ ] The HTTP response and captured diagnostic streams do not echo synthetic token, claim, configuration or request markers or raw dependency errors. No new capabilities or outputs outside the approved HTTP transport are introduced.
