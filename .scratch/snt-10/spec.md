# SNT-10: Owner-only HTTP access to Sentinel MCP

## Problem Statement

The owner can connect a local MCP client over stdio, but the server has no HTTP entry. Before Dot can connect in a later Task, the owner needs a local HTTP transport that accepts only the configured owner's access tokens, bounds the work a request can cause, and exposes separate health and readiness signals. That work must not change the existing stdio experience or expose the server publicly.

## Solution

An explicitly started HTTP instance serves MCP on loopback. A compatible client can read the resource's sign-in metadata without a token and discover the server name and version after presenting a valid token for the configured owner. Unauthenticated clients cannot use `/mcp`. A second loopback listener reports liveness and readiness. Default stdio remains a separate mode with its existing behavior.

| Actor | Responsibility |
| --- | --- |
| Sentinel MCP | Validate configuration, serve local transport and metadata, decide whether to admit each request, report local process state, and clean up on stop. It is an OAuth resource server, not a sign-in or token-issuing service. |
| MCP client | Discover the configured resource and present an access token to `/mcp`. A test client performs this flow with synthetic inputs; connecting live Dot is not part of this Task. |
| Owner or operator | Explicitly choose HTTP mode when it is needed. A real provider setup, real values for the installation, and a real owner sign-in are inputs to later work, not things SNT-10 builds, requests or tests. |
| Test agent and synthetic provider | The agent starts and stops its own local test stand. The synthetic provider supplies test metadata, verification inputs and ordinary valid or invalid synthetic access tokens. It is test-only, not a product sign-in implementation. |

## User Stories

1. As the owner, I want stdio to remain the default, so that my current local clients do not open a listener or need HTTP credentials.
2. As the operator, I want to opt in to an HTTP instance on loopback, so that I can run it without exposing a network service outside the machine.
3. As an MCP client, I want to read the protected resource metadata without an access token, so that I can identify the intended resource, provider and required scope.
4. As an MCP client without a token, I want a standard bearer challenge pointing to the same metadata, so that I know where to start without gaining MCP access.
5. As the owner, I want a valid access token for this server to let my client read the name and version over HTTP, so that I can confirm it connected to Sentinel MCP.
6. As the owner, I want a token for another subject, issuer, audience or scope refused, so that a token valid in a different context is not enough.
7. As the owner, I want an unusable, expired or unverified token refused, so that showing a token is not treated as proof of identity.
8. As the owner, I want requests with an unacceptable `Host` or `Origin` refused before body access, so that they do not start MCP work or use its capacity.
9. As an authorized non-browser client, I want an omitted `Origin` to be allowed, so that I can connect without supplying a browser-only header.
10. As the operator, I want to cap individual bodies and concurrent work, including initialization, so that overload is refused predictably.
11. As the operator, I want refused and completed exchanges to leave capacity available, so that a subsequent valid request is not blocked by stale reservations.
12. As the operator, I want separate health and readiness checks, so that I can distinguish a live process from one that can accept work.
13. As the operator, I want stop to refuse new work and bound the time spent on existing work, so that listeners and connections are released without an indefinite wait.
14. As the operator, I want a partial start to roll back, so that I can retry without a listener left behind by the failed start.
15. As the owner, I want diagnostics and refusals to omit sensitive inputs, so that I can use logs to understand failures without revealing credentials or claims.

## Implementation Decisions

- **SNT-10-01 — Transport and activation.** Keep stdio as the default. HTTP is an explicit startup mode, not a side effect of serving stdio or running help or version. Run the MCP and health listeners on distinct loopback ports. Serve Streamable HTTP on `/mcp` at MCP revision `2026-07-28`, using `server/discover` for identity. There are no HTTP sessions or older handshake bridge. Use `node:http`, SDK `createMcpHandler` and the approved `@modelcontextprotocol/node` adapter. Do not rely on the SDK's default legacy fallback. No web framework or other new direct runtime dependency beyond the approved adapter and `jose`.
- **SNT-10-02 — Metadata.** Serve the standard, path-aware OAuth protected-resource metadata for `/mcp` without a token on the MCP listener. Derive the resource identifier, provider reference and scope from validated configuration, never request headers. The bearer challenge refers to the same stable metadata location. Unauthenticated discovery does not grant MCP access, serve a sign-in page, issue a token or open a general API. Health checks are on the second listener, not on this discovery surface.
- **SNT-10-03 — Owner access.** Apply the SDK bearer gate on every `/mcp` request before reading the body. Use `jose` to verify the signature against the configured provider's trusted signing keys, not a trust source selected by the request. Require a matching issuer (`iss`), audience (`aud`), exact owner subject (`sub`), required scope and a valid time window with expiration. Missing or unusable credentials receive `401`; an authenticated token missing the required authorization is refused with `403` as applicable. Invalid tokens, including those for another owner or resource, never reach MCP. Return only the standard challenge/refusal information, not which private claim or value failed. If verification cannot be completed, do not admit the request.
- **SNT-10-04 — Header boundary.** Check the `Host` and any present `Origin` against values allowed by configuration before reading the body or reserving request capacity. Reject missing or unacceptable `Host` and malformed or unacceptable supplied origins, even with an otherwise valid token. An omitted `Origin` is not a failure and does not waive bearer authentication. Do not derive trust from forwarded headers. Metadata's token exemption does not exempt the header checks.
- **SNT-10-05 — Body limit.** Allow at most **1 MiB** of request body bytes. Apply the limit at both the Node adapter and the SDK, including when a length is not declared. Reject excess with `413`; do not dispatch an oversized request. A valid request of exactly 1 MiB is not refused for size alone.
- **SNT-10-06 — Concurrent work.** Allow at most **16** active `/mcp` exchanges, including initialization that is still in flight; refuse excess instead of starting more MCP work. Header refusals reserve no slot. Release any admission slot on refusal, completion, cancellation or disconnect. A rejected initialization does not occupy capacity after rejection. This is a request limit, not a session limit.
- **SNT-10-07 — Health and configuration.** Read and validate HTTP settings once at startup. They describe the two listener ports, accepted host/origin values, configured resource, provider and trusted signing keys, required scope and owner subject. HTTP mode must not serve with invalid required settings. `GET /healthz` reports process liveness on the second listener. `GET /readyz` reports that local startup succeeded and the HTTP service is admitting work; it is not ready during incomplete startup or after stop begins. Neither endpoint asserts provider reachability, database health or queue health in this Task. No probe to a real provider is required for readiness.
- **SNT-10-08 — Lifecycle.** Observe a stop signal before acquiring resources. On stop, mark not ready and refuse new work before allowing in-flight work to finish. Use the existing shared **five-second** cleanup budget, not a separate clock per request. At the deadline end any remaining exchanges and release owned connections, listeners and handler resources. Use the existing resource scope to roll back partial startup and release resources once, including stop during startup and repeated cleanup triggers. Do not report a stop as successful when cleanup failed.
- **SNT-10-09 — Diagnostics and existing behavior.** Use allowlisted diagnostic fields and fixed categories; never echo credentials, token content or claim values, rejected configuration values, raw request bodies, or raw dependency errors in refusals or logs. Preserve standard MCP response fields. Keep diagnostics on stderr and existing stdio protocol output on stdout. Keep stdio identity, discovery, EOF and signal behavior and existing capabilities. This Task adds no tools, event types, event delivery or storage.

## Testing Decisions

Use the highest existing boundary that can observe each behavior. The primary evidence is the [offline installed-package harness](../../tests/helpers/installed-package.ts#L25-L49) and the [distribution command tests](../../tests/e2e/package.test.ts#L26-L107), using the existing [modern discovery fixture](../../tests/helpers/protocol.ts#L13-L25). Use the existing [command seam](../../tests/integration/command.test.ts#L8-L34) for controlled configuration, the stop signal, and protocol/diagnostic capture. Use the existing [resource-scope tests](../../tests/unit/resources.test.ts#L21-L97) for deterministic partial acquisition, stop races, release order, and deadline behavior. These are extensions at existing seams, not new production hooks, published interfaces or dependency-injection points for tests.

| Requirement | Observable evidence at the existing boundary |
| --- | --- |
| SNT-10-01, SNT-10-09 | Use an offline-installed command. Default startup still serves the stdio client and does not start HTTP; help/version do not start a server. EOF and supported signals stop stdio as before. In explicit HTTP mode both listeners are loopback-only; a modern client discovers the packaged name/version, and no older HTTP bridge or session is offered. |
| SNT-10-02 | Request the protected-resource metadata twice without credentials and check its configured identity, provider reference and scope. A token-free `/mcp` request does not dispatch and its bearer challenge points to the same document. No unauthorized MCP identity is returned. |
| SNT-10-03 | Use an ordinary valid synthetic owner access token as the positive control. Check a missing or unusable token and ordinary synthetic cases with invalid signature, missing expiration, expired or not yet valid time, wrong issuer, wrong audience, wrong subject, or insufficient scope. Refusals do not run MCP or expose token or claim values. |
| SNT-10-04 | With and without an otherwise valid synthetic token, use unacceptable hosts and origins, holding back the body at the HTTP client boundary. Observe refusal without sending the body. Use an accepted host with an allowed or absent origin as positive controls; absence of origin must not make a token-free `/mcp` request succeed. |
| SNT-10-05, SNT-10-06 | Use valid synthetic bodies at and above 1 MiB, including a request without a declared length for the upper-bound check. Keep initialization in flight with deterministic coordination; observe the refusal beyond 16, and successful admission after completion, cancellation or disconnect. Send a refused initialization followed by a valid one; verify no capacity is stranded. No timed load or external traffic. |
| SNT-10-07, SNT-10-08 | Observe both health routes on the separate port and distinguish alive/not ready from ready. Stop while a request is in flight: admission closes first, the in-flight request can finish within the shared budget, and no owned connection or listener remains. Exercise the deadline and partial-start/stop races at the existing resource seam; verify at the command boundary that a partial listener start rolls back and the local ports can be reused. |
| SNT-10-09 | Use the command stream capture and local HTTP responses to check that synthetic sensitive markers are absent from both diagnostics and refusals. Preserve the existing checks for stdout, invalid arguments/configuration and clean shutdown. |

The test stand uses only temporary loopback ports and owned processes with a synthetic provider and synthetic verification material. Coordinate held work by fixtures and observed events, not sleeps; use a bounded watchdog for child processes and the resource seam's controlled clock for deadline assertions. Check behavior of Sentinel MCP, not cryptographic internals or the provider's login behavior. Keep the existing suites, and map new coverage to these requirement IDs in test traceability during implementation.

## Out of Scope

- Real provider selection or setup, real login, real credential or token access, public exposure, live Dot, third-party targets and offensive testing.
- VPS access, deployment, tunnel or container networking, and production health checks. Real provider and live connection work remain in SNT-12.
- Database, durable subscriptions and `revoke-access` (SNT-13), queue readiness (SNT-15), new event types or delivery, new tools, and watcher execution or isolation work.
- Additional runtime libraries, SDK upgrades, an older HTTP handshake bridge, or changes to the existing public stdio, tool or event contracts.

## Further Notes

Source of decisions: the [published Prepare record](task.md#prepare-decisions-and-acceptance-inputs), [transport](../../docs/technical-design.md#2-transport-and-protocol), [sign-in](../../docs/technical-design.md#3-sign-in), [health and diagnostics](../../docs/technical-design.md#12-health-and-diagnostics), [approved dependencies](../../docs/technical-design.md#14-new-runtime-dependencies) and [Streamable HTTP rules](../../docs/engineering/mcp-server.md#streamable-http). Where the engineering table speaks of sessions, the SNT-10 card and Prepare apply those scenarios to in-flight requests. The [roadmap allocation](../../docs/roadmap.md#who-owns-what) defines the deferred dependencies and operations.

Prepare verified the existing stdio package only. The HTTP checks above are acceptance criteria for later work, not current product results. No owner decision or new test seam remains open for this specification.
