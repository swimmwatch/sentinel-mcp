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
