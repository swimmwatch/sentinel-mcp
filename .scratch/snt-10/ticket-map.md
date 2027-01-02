# SNT-10 ticket map

Source: [approved specification](spec.md#implementation-decisions) at `41be26689d9a622306d6ec02156d19f13de712ee`. The [Task record](task.md#comments) records Dot's approval and reason. Numbers below are local tickets, not GitHub issues.

| Group | Ticket | Blocked by | Observable result |
| --- | --- | --- | --- |
| G1 | [01: Start and inspect local HTTP](issues/01-local-http-health.md) | None | Explicit HTTP startup exposes separate liveness and readiness probes; readiness stays false until a protected route is installed, and default stdio is unchanged. |
| G2 | [02: Discover metadata at the HTTP boundary](issues/02-protected-resource-metadata.md) | 01 | Valid headers can reach token-free metadata and a stable bearer challenge; invalid headers are refused without reading the body. |
| G3 | [03: Discover MCP as the configured owner](issues/03-owner-mcp-discovery.md) | 02 | A validated owner token can discover name/version; other credentials and bodies above 1 MiB cannot reach MCP. |
| G4 | [04: Bound concurrent MCP requests](issues/04-request-capacity.md) | 03 | No more than 16 exchanges are active, and ended or refused requests do not strand capacity. |
| G4 | [05: Stop HTTP within the cleanup budget](issues/05-http-shutdown.md) | 03 | Stop closes admission first, drains or ends in-flight work, and releases owned resources. |

Integrate G1 → G2 → G3 → G4. Group G4 can run in parallel only with the named disjoint files: 04 owns the request boundary and its capacity tests; 05 owns listener shutdown and lifecycle tests. Both consume G3's protected route and existing completion/cancellation behavior; neither depends on the other's change. In particular 05 does not add a competing request-admission counter. After integrating both G4 tickets, the coordinator owns the affected shared guides ([README](../../README.md), [MCP server rules](../../docs/engineering/mcp-server.md)) and [test traceability](../../docs/engineering/test-traceability.md), using the evidence rows below. Parallel tickets do not edit shared guides, manifests, or helpers.

| Spec requirement | Ticket ownership |
| --- | --- |
| SNT-10-01 | 01: activation, loopback and stdio regression. 03: modern HTTP discovery, no legacy bridge or sessions. |
| SNT-10-02 | 02: stable configured metadata and challenge. 03: preserve that challenge through the product verifier with synthetic input. |
| SNT-10-03 | 03: owner-only bearer verification before body access; fail closed. |
| SNT-10-04 | 02: pre-body header boundary and ordinary positive/negative headers. 03: repeat denial with a valid synthetic token. 04: demonstrate no slot is reserved by a header refusal. |
| SNT-10-05 | 03: 1 MiB at both adapter and SDK, with exact and oversized cases. |
| SNT-10-06 | 04: 16 active exchanges including initialization and slot release on every terminal outcome. |
| SNT-10-07 | 01: startup configuration, separate liveness/readiness and partial bind rollback. 03: readiness after the protected route is available. 05: readiness transition during stop. |
| SNT-10-08 | 01: early stop subscription and acquisition rollback. 05: bounded drain, deadline, once-only release and startup/stop race. |
| SNT-10-09 | 01: configuration redaction and stdio behavior. 03: response and diagnostic redaction in protected HTTP. 05: truthful cleanup diagnostics. |

Before G3, `/mcp` must not dispatch. Enable it only with both the complete owner gate and the body cap. No group authorizes public exposure, real sign-in, real credentials or tokens, an external target, offensive testing, deployment, watcher execution, additional dependencies, or any change to the agreed contracts. Use only owned temporary loopback ports and the existing command, offline package, and resource-scope test seams. The synthetic provider is a test fixture, not runtime infrastructure. Do not present intermediate results as completion of the full HTTP specification.
