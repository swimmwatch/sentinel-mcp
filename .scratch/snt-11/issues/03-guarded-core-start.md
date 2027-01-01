# 03: Start the core only behind the VPN guard

**What to build:** The operator can start a restricted core that uses the VPN service's network namespace only after its approved policy is in effect, and can stop or replace the network without any unguarded core start.

**Group:** 2
**Blocked by:** [01, pinned image](01-pinned-stdio-image.md) and [02, observed synthetic stand](02-synthetic-stand-controls.md).
**Status:** ready-for-agent

## Inputs and test seam

- [Spec: runtime, network and lifecycle](../spec.md#L34-L46), [startup/replacement criterion](../spec.md#L48-L53).
- [Approved installation design](../../../docs/technical-design.md#L318-L327), [core isolation ADR](../../../docs/adr/0002-keep-sources-and-scripts-out-of-the-core-process.md#L1-L14).
- Reuse 01's image/stdio boundary for effective runtime restrictions and 02's validated probe and observations for guarded start and the healthy path. Run no actual tunnel client. Use no new core hook, network listener, or isolation mechanism.

## Expected file changes and ownership

- Own product `compose.yaml` and the VPN-owned policy/readiness assets in the reserved `containers/vpn/` directory, with this ticket's evidence. The support asset format must follow the approved mechanism; this reservation does not choose a new one. Do not edit the image recipe, core source, synthetic fixture, outage procedure, or operator guide.

## Done when

- [ ] The effective core runtime is non-root, read-only at root, has no Linux capabilities, privilege escalation or Docker socket, and no service publishes a port. Observe the 256 MiB and half-CPU ceilings and an explicit finite process ceiling under which stdio still works.
- [ ] The core shares only the approved VPN namespace and cannot change its network; only the VPN service manages that namespace. The active policy allows loopback, traffic carried in the tunnel, and only the VPN service's intended encrypted transport to its configured peer. It refuses off-tunnel app traffic, including DNS, IPv6, traffic to the configured peer itself, and paths to the host or other containers.
- [ ] With the policy missing or not ready, the core never runs unguarded. With the policy and synthetic VPN ready, stdio works and the controlled request and DNS reach the tunnel side. Outside observations of the namespace show only the intended encrypted peer transport, not direct app traffic.
- [ ] The guarded lifecycle stops dependents before normal VPN shutdown or network replacement and admits them back only after reapplying the policy. No check requires a live tunnel client or host policy change.
- [ ] Preserve sanitized expected/actual results and exit status, including inside/outside observations for the healthy path and guarded start, and remove only this run's owned resources. The full fault matrix is verified in [04](04-vpn-failure-proof.md).
