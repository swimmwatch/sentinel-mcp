# SNT-10: Owner-only HTTP access to Sentinel MCP

**Status:** claimed
**Mode:** automatic
**Card:** [SNT-10](https://github.com/swimmwatch/sentinel-mcp/issues/10)
**Blocked by:** none
**Starts when:** none
**Base:** `2db0b3d02b42e9cea1ab761e981cf7dab8e79ad1`

## Scope

Add owner-only HTTP MCP access in this repository while keeping stdio separate and working. The design already approves `@modelcontextprotocol/node` and `jose`. Checks are limited to loopback and a synthetic sign-in provider. No real sign-in or token, external target, new unapproved dependency, database, events, tools, deployment, or offensive testing.

## Route

Use the larger Task route because this is a new transport with an authentication boundary. The owner selected automatic mode; it does not grant any new access or security approvals.

| Work | Configured model | Reasoning |
| --- | --- | --- |
| Ordinary, implementer | `openai-codex/gpt-6.2-sol` | `high` |
| Complex, reviewer | `openai-codex/gpt-6.2-sol` | `xhigh` |
| Researcher | `openai-codex/gpt-6.1-terra` | `medium` |
| Simple | `openai-codex/gpt-6-luna` | `low` |

The pairs were checked against the approved workflow. The ordinary route was confirmed for Claim, and the coordinator confirmed the complex route for Prepare by readback. Prepare needed no subagents.

## Prepare: facts and reproduction

- [SNT-10](https://github.com/swimmwatch/sentinel-mcp/issues/10) was open and had no owner-authored issue comments. It correctly describes a missing transport, not a regression in the stdio transport. [The command](../../src/command.ts#L22-L45) offers only help, version and stdio serving, [constructs only a stdio transport](../../src/command.ts#L68-L80), and calls [the stdio server](../../src/server.ts#L18-L55). [Configuration](../../src/configuration.ts#L3-L7) is log-level only. There is no HTTP listener, HTTP auth boundary or health route to exercise in the current build.
- Baseline at `4f5332edf2c5fbd571a5b5e146b453a1fd85f9b5` on Node `24.22.3` and npm `11.19.1`: `npm run test:e2e -- tests/e2e/package.test.ts` passed **8/8** with an offline installed package, including client discovery and stop on EOF, SIGINT and SIGTERM. The built CLI's `--help` exited `0` and described stdio only; a hypothetical `--http` invocation exited `2` with `cli.arguments.rejected` and empty stdout. `--http` is not a proposed interface here. No HTTP or test-provider process was started. The first preflight stopped before the build on a directory-ignore check; the retry used the exact ignored build entry. Tests and probes ran successfully; initial cleanup found a temporary Node compile cache, which was removed on the follow-up along with the temporary directory.
- The [SNT-4 installed-package result](../snt-4/task.md#installed-product-check) corroborates the stdio baseline and gives the modern identity response location: `result._meta["io.modelcontextprotocol/serverInfo"]` for `server/discover`. [ADR 0001](../../docs/adr/0001-publish-watcher-events-through-mcp-events.md) makes HTTP necessary for eventual delivery, not sufficient for live Dot access. [ADR 0002](../../docs/adr/0002-keep-sources-and-scripts-out-of-the-core-process.md) places sign-in in the core, separate from watcher helpers. No glossary term or separate ADR needs to change.
- The [manifest](../../package.json#L51-L75) pins server and test client SDKs at `2.6.0`. In the installed server SDK declarations, `createMcpHandler` uses a per-request factory, defaults to a stateless legacy fallback, and performs no token verification. `maxRequestBodySize` defaults to 4 MiB and does not apply to a supplied parsed body. `verifyBearerToken`/`requireBearerAuth` and the protected-resource metadata helpers are separate public APIs. The Node adapter and `jose` are approved by [design §14](../../docs/technical-design.md#14-new-runtime-dependencies) but not installed in this baseline; no new dependencies or SDK versions were tested in Prepare.

### Clarifications to the card

- The [Streamable HTTP table](../../docs/engineering/mcp-server.md#streamable-http) still uses session-limit language. Apply its scenarios to concurrent requests, as the card explicitly says. The requirement is loopback-only, stronger than the table's default-loopback wording. Rejected headers do not reserve capacity; rejected initialization cannot consume a slot after rejection; initializing work in flight counts.
- The card's short token examples are not the full [sign-in rule](../../docs/technical-design.md#3-sign-in): scope, issuer, signature, validity and the configured owner subject also apply. Protected-resource metadata is the unauthenticated discovery surface, not a sign-in or token-issuance endpoint; health checks are local on a separate port, not an unauthenticated MCP route.
- Read [design §§2, 3 and 12](../../docs/technical-design.md#2-transport-and-protocol) as the target architecture. The [roadmap allocation](../../docs/roadmap.md#who-owns-what) defers real sign-in and live connection to SNT-12, database readiness and `revoke-access` to SNT-13, and queue readiness to SNT-15. The live client result and full stop/health dependencies in the design are not evidence or requirements to build those parts in SNT-10.

## Prepare: decisions and acceptance inputs

1. **Transport and discovery.** Use explicit HTTP startup, leaving default stdio, its identity and existing behavior intact. Use `node:http`, the approved `@modelcontextprotocol/node` adapter and SDK `createMcpHandler`, with no framework or sessions. For HTTP, use `2026-07-28` and no older handshake bridge: the [design](../../docs/technical-design.md#2-transport-and-protocol) defers that compatibility unless a live check establishes a need. Both listeners bind to loopback only. No new runtime libraries beyond the two in the approved design; no new tools, event types, delivery or storage.
2. **Resource server only.** Serve stable, token-free [OAuth protected-resource metadata](../../docs/technical-design.md#3-sign-in) for the configured `/mcp` resource; the bearer challenge points to the same metadata. Use configuration, not request headers, as the source of the resource, issuer and scope. No sign-in page, credentials store, token minting or general unauthenticated API. On every `/mcp` request, apply the SDK bearer gate with `jose` verification against the configured provider and trusted signing keys: valid signature, valid lifetime with expiration, configured `iss`, `aud`, required scope and exact configured owner `sub`. Reject missing or unusable tokens and unauthorized requests with a standard `401` or `403`, without disclosing claim details or values. Verify name/version using a synthetic owner access token; verify ordinary rejection cases for each predicate, and that metadata remains readable without a token.
3. **Request boundary.** Check an allowed `Host` and, when present, an allowed `Origin` before body access or reservation, including for a request with an otherwise valid synthetic token. Do not trust forwarded values or reflect request fields into the trust configuration. Authenticate before reading the `/mcp` body. Limit the body to **1 MiB** at both adapter and SDK boundaries. Limit active `/mcp` exchanges to **16**, including in-flight initialization; release the slot on refusal, completion, cancellation or disconnect. Test exact and over-limit sizes, held initialization at capacity, and a valid request after a refusal or completion. Use deterministic coordination, not timed load.
4. **Health and lifecycle.** On the second loopback port, `/healthz` reports process liveness and `/readyz` reports whether the local HTTP service has started successfully and admits work. Neither asserts downstream readiness not yet implemented; no new provider health probe is required. Refuse new work and mark not ready when stopping; allow an active request to finish within the existing five-second cleanup budget or end it at the deadline. Close owned listeners, connections and request resources once; roll back partial startup. Reuse [the resource scope](../../src/resources.ts#L44-L68), the stop signal, and [the diagnostics rules](../../docs/engineering/logging.md#privacy). Check readiness distinct from liveness, graceful stop with an in-flight request, startup failure cleanup, and absence of sensitive values from responses and diagnostics.
5. **Evidence and exclusions.** Reuse the [offline package harness](../../tests/helpers/installed-package.ts#L25-L49), [stdio regression checks](../../tests/e2e/package.test.ts#L61-L107), and resource/command seams. HTTP acceptance later uses only owned temporary loopback ports and a synthetic provider with synthetic ordinary valid and invalid access tokens. No real login, credentials, external target, public exposure, offensive testing, database, events, tools, VPS or deployment. The later HTTP acceptance checks have not run.

The owner approved design §§2, 3, 12 and the listed libraries, confirmed automatic routing, and limited this task to the local synthetic boundary. The remaining choices above apply those decisions and existing engineering rules; no new owner decision or access is required. Real provider parameters and deployment decisions stay with SNT-12, not an open question for SNT-10. Prepare ends with this record; Specify and implementation have not started.

## Comments

- 2027-01-01T20:40:30Z: The owner authorized the entire ready queue in automatic mode, in board order.
- 2027-01-01T20:42:17Z: The owner set the cap to five independent ready Tasks running concurrently instead of one. Merges remain serialized; an acceptance and its refactoring count together as one run.
- 2027-01-01T20:54:57Z: The owner confirmed the cap of five as a permanent workflow change. That edit is separate and is not part of this Claim.
- 2027-01-01: Fresh board and dependency reads confirmed that SNT-10 was the first ready card: it was in the queue, had no blockers or start condition, and one run was active before Claim. No duplicate branch existed locally or remotely.
- 2027-01-01: Prepare recorded the reproduced stdio-only baseline, the design and SDK constraints, and the scoped HTTP acceptance inputs. No new decision was put to the owner because the authoritative sources settled the boundary and the remaining choices are reversible. No card or product code changed.
- 2027-01-01T21:15:48Z: Dot approved the [five-ticket division](ticket-map.md) in automatic mode because each slice is independently observable against the specification at `41be26689d9a622306d6ec02156d19f13de712ee`, covers requirements 01–09 through existing test seams, and respects the approved boundary. Run G1, G2, G3, then G4; tickets 04 and 05 can run in parallel only with separate file ownership. Do not make MCP available before owner authorization and the body cap are in place. Evidence remains synthetic and loopback-only: no real tokens, external access or offensive testing. Cut changes only planning records; implementation has not started.
