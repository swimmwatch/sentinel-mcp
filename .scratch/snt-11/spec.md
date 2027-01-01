# SNT-11: Run the core in a fail-closed VPN container

## Problem Statement

The owner needs to run the Sentinel MCP core without allowing its requests or name lookups to leave directly when the VPN fails. An earlier stand did not check this failure; it did not demonstrate a leak. The current core serves stdio only. Its pinned image has been checked without application networking; this alone cannot establish network containment.

## Solution

The owner can build a pinned image, run the current stdio core without exposing a port, and follow a documented procedure to start and stop the guarded setup. The configuration must preserve fail-closed behavior with no direct network fallback. The [owner correction](task.md#owner-correction-2027-01-02-011204-msk) calls for adapting the existing defensive pattern and verifying Sentinel's own integration, not certifying the VPN again.

- **Product:** the image supplies the existing stdio command. The Compose setup applies the runtime limits and attaches the core to the VPN service's network namespace. The VPN service owns the network policy and establishes it before the core starts; neither the core nor a future tunnel client manages that network.
- **Task implementer and verifier:** use the pinned image and adapt only Sentinel's declarative configuration and guarded lifecycle. Check the resolved Sentinel declarations, the existing no-network stdio seam and the required repository checks. Report what actually ran and what it establishes. Do not provision a stand or run a VPN probe.
- **Owner or operator:** follow the build, guarded start, verification and reverse stop guide. No separate stand, VPN input or credentials are requested or tested in this Task. The owner decides any new isolation technology, access grant, runtime dependency, or relaxation of the approved policy; the correction authorizes none of them.

## User Stories

1. As an operator, I want to build from identified image digests and locked dependencies, so that another build does not silently select different inputs.
2. As an MCP client operator, I want to use the same stdio command and protocol, so that adopting the image requires no HTTP transport or listening port.
3. As an operator, I want EOF and `SIGTERM` to stop the core cleanly, so that normal shutdown does not strand a process.
4. As the owner, I want the core to run as non-root with read-only root and no elevated privileges, so that it cannot change the network policy or access Docker.
5. As the owner, I want explicit CPU, memory, and process ceilings, so that the core cannot consume those resources without a cap.
6. As the owner, I want no published ports, so that running the setup does not expose a new service.
7. As an operator, I want the VPN service to establish the egress policy before the core starts, so that startup cannot open a direct path.
8. As the owner, I want the core's declared network path and DNS to use the VPN namespace with no direct alternative, so that Sentinel follows the approved containment pattern rather than silently using another network.
9. As the owner, I want peer loss to stop tunneled requests without direct fallback, so that a peer outage does not disclose application traffic.
10. As the owner, I want loss of the tunnel route to leave direct egress blocked, so that the default route cannot become a substitute.
11. As the owner, I want loss or replacement of the VPN network to leave no unguarded interval, so that restarting the setup does not weaken containment.
12. As the owner, I want the same restriction for IPv4, IPv6, and DNS over UDP and TCP, so that switching address family or resolver transport does not open a direct path.
13. As the owner, I want only the VPN service's intended encrypted transport to reach the configured peer outside the tunnel, so that the peer exception is not available to the core.
14. As a verifier, I want to check Sentinel's own declarations and lifecycle dependencies without a second VPN certification, so that the integration is checked without overstating the result.
15. As an operator, I want clear build, start, stop and replacement instructions, so that I can keep dependents off an unready or changing VPN network.
16. As the owner, I want failed and unverified cases reported separately, so that I know which guarantees were demonstrated locally and which still await live acceptance.

## Implementation Decisions

- **Build and runtime interface.** Package the current Node 24 stdio core without changing its command, MCP contract, or diagnostic streams. Pin build and runtime image inputs by digest and use the dependency lock. Run the core as non-root with a read-only root filesystem, no Linux capabilities, no privilege escalation, no Docker socket, and no published ports. Use the design's provisional core ceilings of 256 MiB and half a CPU and an explicit finite process ceiling. Verify the Sentinel declarations and distinguish them from what the no-network image check observed; this does not size the live installation.
- **Network and configuration interface.** Use the approved Compose layout. Only the VPN service may change network configuration, and only in its own namespace. The core shares that namespace; a future tunnel client uses it under the same restriction, but is not supplied or run by SNT-11. The policy allows loopback, traffic carried inside the VPN, and the VPN service's intended encrypted transport to one configured peer. It denies all other off-tunnel traffic from the core, including traffic to the peer exception, the host and other containers. Name resolution has no direct fallback. Neither the core nor another application component publishes a port for this setup.
- **Lifecycle.** Configure the VPN and enforce the policy before starting the core. If the policy cannot be established, do not start an unguarded core. An unavailable tunnel must not open another route, even while the core can still serve stdio. Stop dependents before normal VPN shutdown or network replacement. Restart them only after the replacement policy is in effect. The guide covers the pinned build, guarded start, local verification and reverse stop; it does not prescribe a live tunnel deployment.
- **Data.** The product introduces no new application data, persistent state, MCP method, event type, or public network endpoint. Build identity consists of the image input digests and dependency lock. Configuration checks use sanitized placeholders and synthetic stdio inputs, never real peer or resolver settings, credentials, installation descriptors, or raw traffic payloads.

## Testing Decisions

Use the [corrected verification scope](task.md#prepare-verification-scope-after-owner-correction). Keep declared behavior separate from observed behavior. Do not add a production listener, diagnostics endpoint, test hook or network evidence seam.

1. **Built image and stdio process.** Preserve the [verified 01 result](issues/01-pinned-stdio-image.md#group-1-review-correction-receipt). Reuse the [packed-module MCP client and lifecycle cases](../../tests/e2e/package.test.ts#L77-L107) and [installed-product boundary](../../docs/agents/workflow/commands.md#product-check) as applicable for Node identity, capabilities, protocol-only stdout, sanitized diagnostics, EOF and `SIGTERM` with input still open. Any repeated image check stays network-disabled and Task-owned. A package test alone is not image evidence.
2. **Sentinel declarative and lifecycle integration.** Inspect Sentinel's resolved Compose and policy inputs with safe placeholders; check the image reference, runtime restrictions, namespace attachment, no alternate network or published ports, the intended narrow peer exception and fail-closed declarations. Check readiness gating and reverse stop/replacement ordering through the Sentinel declarations and the existing no-network lifecycle seam where observable. A missing or unready guard must not admit an unguarded core. If an ordering transition is not exercised, say so. No VPN start, peer or route fault injection, real traffic, or stand-based availability check is needed.
3. **Required checks.** Record revisions, expected and actual outcomes and exits for Sentinel's own checks. Run the [required repository checks](../../WORKFLOW.md#required-checks) on implementation, including conditional checks when applicable. The normal required CI gate still applies before merge; this correction authorizes neither a PR nor a merge.

### Expected outcomes and actual status

- **Expected configuration:** only the VPN service owns its network. The core cannot acquire an alternate attachment or bypass the guard; the declared policy covers peer, route and network loss with no direct application IPv4, IPv6 or DNS fallback and no application use of the peer exception. Verify those declarations, not packet outcomes.
- **Expected lifecycle:** the core is gated on the guard. On normal stop or replacement the dependents stop first and do not restart until the replacement guard is active. Separate static ordering checks from any actual network-free process observations.
- **Actual at correction:** [01 is resolved](issues/01-pinned-stdio-image.md#group-1-review-correction-receipt). The [historical 02 receipt](issues/02-synthetic-stand-controls.md#group-1-review-correction-receipt) records static model checks and four loopback tests; no Compose stand, tunnel-side or independent cross-network control ran. The revised Sentinel configuration and integration are not implemented or verified by this correction. Separate VPN certification and its missing fixture image or stand are no longer Task prerequisites. Real and live VPN behavior remains not run, not passed.

## Out of Scope

- HTTP, sign-in or HTTP health checks (SNT-10); live OpenAI/ChatGPT traffic, real VPN credentials, a live tunnel client, VPS deployment, live outage verification or production sizing (SNT-12).
- Gateway, receiver, watcher loading or execution, and watcher networking. No separate VPN stand, duplicate third-party VPN certification, external probes, untrusted scripts or mechanisms for evasion or unauthorized access.
- Shared Docker, VPS, firewall, host network, or other service changes; `sudo` or new access; selecting a new isolation technology or adding a runtime dependency. The correction changes records and criteria only.

## Further Notes

This specification follows the [corrected Task record](task.md), [design §1](../../docs/technical-design.md#1-parts) and [§11](../../docs/technical-design.md#11-installation), and the [core isolation ADR](../../docs/adr/0002-keep-sources-and-scripts-out-of-the-core-process.md). The reference supports the defensive layout, not a Sentinel verification result. This correction supersedes the requirement for SNT-11 to prove the three VPN faults on a separate stand; it preserves the underlying confidentiality requirement. Real peer behavior, live fail-closed verification and deployment remain separate as stated in [design §13](../../docs/technical-design.md#13-what-has-to-be-proven-live).
