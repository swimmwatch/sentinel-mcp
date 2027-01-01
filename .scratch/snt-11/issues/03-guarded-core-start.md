# 03: Start the core only behind the VPN guard

**What to build:** The operator can start a restricted core that uses the VPN service's network namespace only after its approved policy is in effect, and can stop or replace the network without any unguarded core start.

**Group:** 2
**Blocked by:** [01, pinned image](01-pinned-stdio-image.md) and [02, Sentinel configuration conformance](02-synthetic-stand-controls.md).
**Status:** ready-for-agent

## Inputs and test seam

- [Spec: runtime, network and lifecycle](../spec.md#implementation-decisions), [startup/replacement criteria](../spec.md#expected-outcomes-and-actual-status).
- [Approved installation design](../../../docs/technical-design.md#L318-L327), [core isolation ADR](../../../docs/adr/0002-keep-sources-and-scripts-out-of-the-core-process.md#L1-L14).
- Reuse 01's image/stdio evidence and 02's conformance checklist. Check Sentinel's resolved declarations and the existing no-network lifecycle seam where observable. No stand, tunnel client, network probe, new core hook, listener, or isolation mechanism.

## Expected file changes and ownership

- Own product `compose.yaml` and the VPN-owned policy/readiness assets in the reserved `containers/vpn/` directory, with this ticket's evidence. The support asset format must follow the approved mechanism; this reservation does not choose a new one. Do not edit the image recipe, core source, synthetic fixture, outage procedure, or operator guide.

## Done when

- [ ] The resolved Sentinel configuration declares the pinned stdio image, non-root, read-only root, no Linux capabilities, no privilege escalation or Docker socket, no published ports, the 256 MiB and half-CPU ceilings, and an explicit finite process ceiling. Distinguish those declarations from effective settings observed in a no-network process check.
- [ ] The configuration assigns the core only the VPN-owned namespace and gives it no network-management rights or alternate network. The declared policy allows loopback and traffic carried inside the VPN and permits only the VPN service's encrypted peer transport off-tunnel. It denies direct application traffic, including IPv4, IPv6, DNS, access to the peer exception, and paths to the host or other containers.
- [ ] The startup dependency refuses unguarded execution when the policy input is missing or not ready; no fallback dependency or attachment is declared. Check rendered Sentinel configuration and any applicable no-network lifecycle observation; do not start a VPN to see successful readiness.
- [ ] Sentinel's lifecycle orders dependent stop before VPN shutdown or network replacement and restarts only after the replacement policy is in effect. Identify which ordering checks were static or actually exercised, with no host policy change.
- [ ] Record sanitized expected/actual results, exits, and any unverified case. [04](04-vpn-failure-proof.md) verifies Sentinel's integration; no VPN fault matrix or third-party certification is part of 03.

## Declarative implementation receipt

The tested app tree is `4ea8be8313e256b53ef035f791ac97c85acd7d98` on Task base `17c715f694603ee1580c9f43bfc92d6dc5c34b0f`. The base contains no tracked Sentinel VPN service, policy or readiness contract. The historical stand is not that input. [The app fragment](../../../compose.yaml) therefore does not resolve on its own. It declares the logical owner service `vpn`; a matching service name or an arbitrary healthy status is **not** evidence of the approved guard. No VPN implementation or readiness probe is supplied by this fragment.

The fragment uses the exact local loaded application manifest ID from the [corrected 01 image receipt](01-pinned-stdio-image.md#group-1-review-correction-receipt), not the Node base digest, exporter config digest or a version tag. The historical image was removed by 01. Its current availability was not checked, and there is no pull or build fallback. The lock and runtime source inputs were unchanged from the reviewed image tree; `package.json` gained only the repository scan script. The pin identifies the previously verified image, not a fresh build of this revision.

### Rule-by-rule self-check

| Rule ([02 checklist](02-synthetic-stand-controls.md#sentinel-conformance-checklist-for-0304), [specification](../spec.md#implementation-decisions), and [approved design](../../../docs/technical-design.md#L318-L327)) | Code or boundary | Test, actual result or limit |
| --- | --- | --- |
| Select the reviewed image without silently building or pulling; keep the existing MCP stdio entry point, input stream, and no new listener or hook. | [Image and stdio](../../../compose.yaml#L4-L8); no command or entry point override and no TTY. | Exact manifest ID and `pull_policy: never` resolved, with `stdin_open: true` and both overrides null. Historical 01 checked effective UID `1000`, Node `v24.24.0`, MCP identity and capabilities, protocol-only stdout, sanitized diagnostics, and EOF/`SIGTERM` (`0` each) with `none` networking. Not rerun on this fragment. |
| Run non-root with read-only root, no capabilities, privilege escalation, socket or port publication; cap memory, CPU and processes. | [Runtime restrictions](../../../compose.yaml#L9-L18); no mount, device, privileged flag, or port entry. | Resolved expected UID:GID `1000:1000`, `read_only: true`, `cap_drop: [ALL]`, `no-new-privileges:true`, 268435456 bytes, 0.5 CPU and 64 processes. No additional settings or published ports in the resolved app. These are declarations, not measured restrictions or sizing. |
| Join only the VPN owner's namespace; grant the core no authority to alter it and declare no alternate attachment or resolver. Keep other roles, sources and scripts out of the core ([ADR 0002](../../../docs/adr/0002-keep-sources-and-scripts-out-of-the-core-process.md)). | [Network mode](../../../compose.yaml#L19-L22) and runtime restrictions above. No `networks` or DNS override on the app, no new roles, mounts, capabilities, paths, or data. | Resolved app has only `service:vpn`. Actual attachment and DNS behavior were not observed; application roles, server and image recipe unchanged. |
| Allow only loopback, traffic carried inside the VPN and the owner's encrypted peer transport. Deny direct IPv4, IPv6, UDP/TCP DNS, core access to the peer exception, host and other containers on startup and on peer, route or namespace loss. | Owned by the trusted VPN service, not by the app. No approved Sentinel policy definition to resolve. | **Unverified**, not a pass from the app's single attachment. No policy rules or health semantics were inspected; no VPN, probe, route/peer fault, or real traffic ran. |
| Missing or unready guard must not admit unguarded startup. | [Required `service_healthy` dependency on the namespace owner](../../../compose.yaml#L19-L22); no fallback and [no automatic app restart](../../../compose.yaml#L18). | Missing owner and a differently named service each made the model invalid (Compose `1`). The required healthy dependency is static. A missing policy inside a service, unready/unhealthy cases, and guard-before-start were **not exercised** against a trusted input. |
| On normal Compose stop the dependent must stop first; stop before network replacement and restart only under the replacement guard. | Same native dependency graph expresses normal start and reverse stop ordering; the app does not implement replacement, health monitoring or reattachment. | The graph was checked statically. Normal stop order, stopping a dependent before replacement, reattachment under the replacement guard, behavior on guard degradation and absence of an unguarded interval were **not exercised**. Historical EOF and `SIGTERM` do not cover those transitions. |
| Keep scope to Sentinel declarations and bounded evidence; preserve dependencies and mandatory gates. | This receipt and the app fragment only; no `containers/vpn/` input, source, image, test suite, stand, guide, or CI change. | See outcomes below. No separate VPN certification, tunnel and fault observations, deployment, or CI run. CI remains mandatory before merge. |

### Offline outcomes

Compose `2.40.3+ds1-0ubuntu1`, explicit `--env-file /dev/null`, and `config --format json` only. In the successful renders, the extra input was a temporary, inert service named `vpn` with `image: parse-only`, `pull_policy: never`, `network_mode: none` and **no healthcheck**. It was never built, pulled, created, or started. The wrong-owner input was identical except for the service name `unrelated`. Neither input supplies a guard or shows that a service will ever become healthy.

| Input and expected result | Actual result and exit |
| --- | --- |
| Pre-change render with `-f <parser-input> -f compose.yaml`; app file required. | Red: missing app file; Compose and wrapper exited `1`. |
| First app render with inert input; resolve only the hardened app and required dependency. | Compose `0`; assertion and wrapper `1` because the assertion omitted Compose's normalized null `command` and `entrypoint` fields. Fixed the assertion to require both null. |
| Final app render with inert input, repeated; resolved app must match all static assertions and repeated output must match byte for byte. | Both renders, the assertion, wrapper and comparison exited `0`. No effective runtime result. |
| Final app rendered with only `-f compose.yaml`, and with wrong-owner input; model must refuse both, with no resolved model. | Compose exited `1` in each case: `service "core" depends on undefined service "vpn": invalid compose project`. No output model in either case. |
| Locked offline install and `npm run check`; expected exit `0` each. | `npm ci --offline --ignore-scripts --no-audit --no-fund` exited `0`. Initial `npm run check` exited `1` for the YAML quote style; types and lint had passed. After formatting, `npm run check` exited `0` (185 unit/integration and 8 distribution tests). |

`scan:repository` was not run locally because it requires the upstream checks bundle, and no download or third-party contact was authorized. The conditional security and workflow checks were not run: dependencies and workflow files did not change. The coordinator owns the integration gate.

Remaining prerequisite for runnable integration: identify an already approved Sentinel-compatible VPN-owner Compose contract and the owner-controlled signal that attests its policy is active, without publishing private details or adding a substitute guard. Until then this is a non-runnable app fragment, not guarded readiness. No Docker resources, endpoints or network changes were created by the checks. The disposable parser inputs were removed. The sanitized run record, attempted commands, results, and hashes are retained under `.local/qa/snt-11/03/`.
