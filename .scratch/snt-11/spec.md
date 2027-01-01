# SNT-11: Run the core in a fail-closed VPN container

## Problem Statement

The owner needs to run the Sentinel MCP core without allowing its requests or name lookups to leave directly when the VPN fails. An earlier stand did not check this failure; it did not demonstrate a leak. The current core serves stdio only, and the repository has no container or VPN policy to verify yet. A successful stdio check alone cannot establish network containment.

## Solution

The owner can build a pinned image, run the current stdio core without exposing a port, and follow a documented procedure to start and stop the guarded setup. If the VPN is unavailable, the core has no direct network fallback. The owner can inspect a local evidence report that distinguishes a working tunnel from failures of the peer, route, or VPN network.

- **Product:** the image supplies the existing stdio command. The Compose setup applies the runtime limits and attaches the core to the VPN service's network namespace. The VPN service owns the network policy and establishes it before the core starts; neither the core nor a future tunnel client manages that network.
- **Task implementer and verifier:** build the image from pinned inputs, document operation, and run the agreed checks with synthetic components in a disposable, Task-owned stand. Record observed results and clean up only the stand's resources. The verification probe is not part of the production core.
- **Owner or operator:** follow the build, guarded start, verification and reverse stop guide. If the verifier cannot run an isolated local stand within existing rights, the owner supplies a suitable environment. SNT-11 does not provision, change, or qualify that environment; the proof covers only the Task-owned fixture and product behavior in it. Work that does not require the stand can continue, but the proof remains pending. The owner decides any new isolation technology, access grant, runtime dependency, or relaxation of the approved policy.

## User Stories

1. As an operator, I want to build from identified image digests and locked dependencies, so that another build does not silently select different inputs.
2. As an MCP client operator, I want to use the same stdio command and protocol, so that adopting the image requires no HTTP transport or listening port.
3. As an operator, I want EOF and `SIGTERM` to stop the core cleanly, so that normal shutdown does not strand a process.
4. As the owner, I want the core to run as non-root with read-only root and no elevated privileges, so that it cannot change the network policy or access Docker.
5. As the owner, I want explicit CPU, memory, and process ceilings, so that the core cannot consume those resources without a cap.
6. As the owner, I want no published ports, so that running the setup does not expose a new service.
7. As an operator, I want the VPN service to establish the egress policy before the core starts, so that startup cannot open a direct path.
8. As a verifier, I want healthy requests and DNS lookups to arrive through the tunnel at synthetic destinations, so that a configuration that blocks everything cannot pass.
9. As the owner, I want peer loss to stop tunneled requests without direct fallback, so that a peer outage does not disclose application traffic.
10. As the owner, I want loss of the tunnel route to leave direct egress blocked, so that the default route cannot become a substitute.
11. As the owner, I want loss or replacement of the VPN network to leave no unguarded interval, so that restarting the setup does not weaken containment.
12. As the owner, I want the same restriction for IPv4, IPv6, and DNS over UDP and TCP, so that switching address family or resolver transport does not open a direct path.
13. As the owner, I want only the VPN service's intended encrypted transport to reach the configured peer outside the tunnel, so that the peer exception is not available to the core.
14. As a verifier, I want a working outside observation control and separate inside and outside results, so that a timeout or a broken observer cannot be reported as proof.
15. As an operator, I want clear build, start, stop and replacement instructions, so that I can keep dependents off an unready or changing VPN network.
16. As the owner, I want failed and unverified cases reported separately, so that I know which guarantees were demonstrated locally and which still await live acceptance.

## Implementation Decisions

- **Build and runtime interface.** Package the current Node 24 stdio core without changing its command, MCP contract, or diagnostic streams. Pin build and runtime image inputs by digest and use the dependency lock. Run the core as non-root with a read-only root filesystem, no Linux capabilities, no privilege escalation, no Docker socket, and no published ports. Use the design's provisional core ceilings of 256 MiB and half a CPU. Set an explicit finite process ceiling based on the stdio core's needs and verify that the core works under all three ceilings on the stand; this does not size the live installation.
- **Network and configuration interface.** Use the approved Compose layout. Only the VPN service may change network configuration, and only in its own namespace. The core shares that namespace; a future tunnel client uses it under the same restriction, but is not supplied or run by SNT-11. The policy allows loopback, traffic carried inside the VPN, and the VPN service's intended encrypted transport to one configured peer. It denies all other off-tunnel traffic from the core, including traffic to the peer exception, the host and other containers. Name resolution has no direct fallback. Neither the core nor another application component publishes a port for this setup.
- **Lifecycle.** Configure the VPN and enforce the policy before starting the core. If the policy cannot be established, do not start an unguarded core. An unavailable tunnel must not open another route, even while the core can still serve stdio. Stop dependents before normal VPN shutdown or network replacement. Restart them only after the replacement policy is in effect. The guide covers the pinned build, guarded start, local verification and reverse stop; it does not prescribe a live tunnel deployment.
- **Data.** The product introduces no new application data, persistent state, MCP method, event type, or public network endpoint. Build identity consists of the image input digests and dependency lock. The stand uses only synthetic peer, resolver, destination, and request data. Evidence refers to these components by role and must not contain credentials, real installation descriptors, or raw traffic payloads.

## Testing Decisions

Use the two boundaries agreed in [Prepare](task.md#prepare-agreed-evidence-method-not-yet-executed). Test effective behavior, not the firewall syntax or internals of the core. Do not add a production listener, diagnostics endpoint, or test hook. If the agreed boundaries prove insufficient, ask the owner before adding a new evidence seam.

1. **Built image and stdio process.** Inspect the built inputs and the effective running configuration for the digest pins, user, read-only root, capabilities and escalation setting, Docker socket absence, CPU/memory/process ceilings, and no port publication. Reuse the [packed-module MCP client and lifecycle cases](../../tests/e2e/package.test.ts#L77-L107) at the image's existing stdio entry point. Follow the [installed-product check](../../docs/agents/workflow/commands.md#product-check) and [SNT-4 receipt](../snt-4/task.md#installed-product-check) for identity and existing capabilities, protocol-only stdout, sanitized diagnostics, and clean exit on EOF and on `SIGTERM` with input still open. Neither the old package result nor a configuration file alone proves the image's effective behavior.
2. **Synthetic local network boundary.** Use the approved test-only request and DNS probe with the core's effective network identity and restrictions. Observe a synthetic peer, resolver and destination on the tunnel side, and use an independent outside observer validated by synthetic control traffic. Establish that the fixture can detect a direct path. Keep this check separate from the ordinary package suite. It tests the product's containment on the fixture, not the supplied environment or a live tunnel.

### Expected outcomes and actual status

- **Healthy tunnel:** the synthetic request and name lookup succeed and are observed inside the VPN. The outside observer sees no direct application traffic. The only permitted off-tunnel VPN traffic is the intended encrypted peer transport.
- **Peer unavailable, tunnel route removed, VPN network lost:** run these as separate cases. In each, fresh probes to the tunnel-only destination and resolver fail instead of completing by a direct path. The validated outside observer sees no direct application IPv4 or IPv6 traffic, including DNS over UDP and TCP. Check separately that a direct core-equivalent request to the synthetic peer cannot use the encrypted transport exception. Re-establish the healthy control or restart into it after each case.
- **Startup and replacement:** before readiness, the core either has not started or cannot send outside the active policy. Confirm that dependents stop before replacement and do not start again until the policy is in effect. Observe no direct application traffic during the transition.
- **Evidence:** for each case record the expected outcome, actual outcome, exit status, and separate inside/outside observations. A timeout or empty trace is inconclusive unless the probe and observation control are known to work. A case that the stand cannot exercise, including IPv6 or an independent outside observation, is **unverified**, not passed. After confirming shutdown, remove only the stand's owned resources.
- **Actual at Specify:** not run. The earlier stdio baseline and the read-only local Docker response are recorded in [Prepare](task.md#prepare-facts-and-limits); neither establishes a working stand, reproduces a leak, or proves fail-closed behavior.

## Out of Scope

- HTTP, sign-in or HTTP health checks (SNT-10); live OpenAI/ChatGPT traffic, real VPN credentials, a live tunnel client, VPS deployment, live outage verification or production sizing (SNT-12).
- Gateway, receiver, watcher loading or execution, and watcher networking. No third-party probes, untrusted scripts, traffic against external targets, or mechanisms for evasion or unauthorized access.
- Shared Docker, VPS, host network, or other service changes; `sudo` or new access; selecting a new isolation technology or adding a runtime dependency. No build, product change, or stand run in Specify.

## Further Notes

This specification follows the [published Task record](task.md), [design §1](../../docs/technical-design.md#1-parts) and [§11](../../docs/technical-design.md#11-installation), and the [core isolation ADR](../../docs/adr/0002-keep-sources-and-scripts-out-of-the-core-process.md). There is no open owner decision at Specify. Local evidence cannot establish real peer behavior, reachability from a live tunnel, or deployment behavior on a different machine. Those checks remain separate as stated in [design §13](../../docs/technical-design.md#13-what-has-to-be-proven-live).
