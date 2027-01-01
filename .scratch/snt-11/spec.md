# SNT-11: Run the core in a fail-closed VPN container

## Problem Statement

The owner needs to run the Sentinel MCP core without allowing its requests or name lookups to leave directly when the VPN fails. An earlier stand did not check this failure; it did not demonstrate a leak. The current core serves stdio only. Its pinned image has been checked without application networking; this alone cannot establish network containment.

## Solution

The owner can build a pinned image and integrate the current stdio core without exposing a port. Use the existing defensive containment and its ordinary provider readiness as stated in the [latest owner correction](task.md#owner-correction-2027-01-02-020401-msk). Confidentiality and no direct network fallback remain requirements. A healthy provider permits the ordinary application dependency to proceed; it is not evidence that the actual setup is fail-closed or ready to deploy.

- **Product:** the image supplies the existing stdio command. The application declaration applies the runtime limits and attaches the core only to the approved VPN owner's namespace, using the existing provider's ordinary readiness. The provider owns protection; neither the core nor a future tunnel client manages that network.
- **Task implementer and verifier:** verify the current pinned image independently and adapt only Sentinel's application declarations to the existing approved provider interface. Check resolved configuration, existing no-network stdio and required repository checks. Report what was observed and what was not. Do not provision a stand, add a guard signal or run a VPN probe.
- **Owner or operator:** use the ordinary provider integration and normal start/stop relationship documented by Sentinel. SNT-12 owns live fail-closed verification and the deployment go/no-go, including safe network replacement before operational use. No new technology, dependency, access, credentials or separate stand is authorized here.

## User Stories

1. As an operator, I want to build from identified image digests and locked dependencies, so that another build does not silently select different inputs.
2. As an MCP client operator, I want to use the same stdio command and protocol, so that adopting the image requires no HTTP transport or listening port.
3. As an operator, I want EOF and `SIGTERM` to stop the core cleanly, so that normal shutdown does not strand a process.
4. As the owner, I want the core to run as non-root with read-only root and no elevated privileges, so that it cannot change the network policy or access Docker.
5. As the owner, I want explicit CPU, memory, and process ceilings, so that the core cannot consume those resources without a cap.
6. As the owner, I want no published ports, so that running the setup does not expose a new service.
7. As an operator, I want the core to use the approved VPN owner's ordinary readiness without a fallback, so that Sentinel follows the existing start relationship without a second guard signal.
8. As the owner, I want the core's declared network path and DNS to use the VPN namespace with no direct alternative, so that Sentinel follows the approved containment pattern rather than silently using another network.
9. As the owner, I want peer loss to stop tunneled requests without direct fallback, so that a peer outage does not disclose application traffic.
10. As the owner, I want loss of the tunnel route to leave direct egress blocked, so that the default route cannot become a substitute.
11. As the owner, I want loss or replacement of the VPN network to leave no unguarded interval, so that restarting the setup does not weaken containment.
12. As the owner, I want the same restriction for IPv4, IPv6, and DNS over UDP and TCP, so that switching address family or resolver transport does not open a direct path.
13. As the owner, I want only the VPN service's intended encrypted transport to reach the configured peer outside the tunnel, so that the peer exception is not available to the core.
14. As a verifier, I want to check Sentinel's own declarations and lifecycle dependencies without a second VPN certification, so that the integration is checked without overstating the result.
15. As an operator, I want clear build and normal application start/stop instructions and an explicit live deployment gate, so that ordinary readiness is not mistaken for safe network replacement or release approval.
16. As the owner, I want failed and unverified cases reported separately, so that I know which guarantees were demonstrated locally and which still await live acceptance.

## Implementation Decisions

- **Build and runtime interface.** Package the current Node 24 stdio core without changing its command, MCP contract, or diagnostic streams. Pin build and runtime image inputs by digest and use the dependency lock. Run the core as non-root with a read-only root filesystem, no Linux capabilities, no privilege escalation, no Docker socket, and no published ports. Use the design's provisional core ceilings of 256 MiB and half a CPU and an explicit finite process ceiling. Verify the Sentinel declarations and distinguish them from what the no-network image check observed; this does not size the live installation.
- **Network and configuration interface.** Use the approved VPN-owned namespace and preserve least privilege, no alternate attachment and no published ports. Only the owner may manage its own network. Its existing containment is meant to allow loopback, traffic inside the VPN, and its own encrypted peer transport, while denying direct application IPv4, IPv6 and DNS paths and app use of the peer exception. Do not implement or attest those rules in Sentinel. A future tunnel client is not supplied or run by SNT-11.
- **Lifecycle.** Depend on the approved owner's ordinary interface-ready signal for the app, with no fallback if the provider is missing or unready. Review normal reverse shutdown through the existing dependency. Do not add a separate policy-ready signal or a custom replacement flow. A healthy interface is not proof of containment. Live fail-closed operation, including avoiding an unprotected interval during replacement, and the safe deployment decision remain with SNT-12. If compliant application integration needs a genuinely new mechanism or live access, leave that part unimplemented and deployment not ready.
- **Data.** The product introduces no new application data, persistent state, MCP method, event type, or public network endpoint. Build identity consists of the image input digests and dependency lock. Configuration checks use sanitized placeholders and synthetic stdio inputs, never real peer or resolver settings, credentials, installation descriptors, or raw traffic payloads.

## Testing Decisions

Use the [corrected verification scope](task.md#prepare-verification-scope-after-owner-correction). Keep declared behavior separate from observed behavior. Do not add a production listener, diagnostics endpoint, test hook or network evidence seam.

1. **Current pinned image and stdio process.** Preserve the [verified 01 result](issues/01-pinned-stdio-image.md#group-1-review-correction-receipt) as historical. Use the established tooling, locked package inputs and the approved image pins: reuse cached inputs and obtain normal trusted registry artifacts only as needed and permitted for the build. Record the current verified manifest and revision or a precise limitation. Reuse the [packed-module MCP client and lifecycle cases](../../tests/e2e/package.test.ts#L77-L107) and [installed-product boundary](../../docs/agents/workflow/commands.md#product-check) for identity, capabilities, clean stdio, EOF and `SIGTERM`. Image execution and product testing stay network-disabled and Task-owned. An old image or a package test is not current image evidence.
2. **Sentinel declarative and lifecycle integration.** Inspect resolved Sentinel Compose with safe values for the image, restrictions, VPN-owner attachment, absence of an alternate network or published ports, and the ordinary provider dependency. Check the missing or unready dependency and normal reverse stop at the declaration level and in the existing no-network seam where observable. Do not equate parse-only input or provider health with rule enforcement. No live VPN, replacement exercise, fault injection, application traffic or stand check is needed in SNT-11.
3. **Required checks.** Record revisions, expected and actual outcomes and exits for Sentinel's own checks. Run the [required repository checks](../../WORKFLOW.md#required-checks) on implementation, including conditional checks when applicable. The normal required CI gate still applies before merge; this correction authorizes neither a PR nor a merge.

### Expected outcomes and actual status

- **Expected configuration:** only the VPN service owns the network. The core has no alternate attachment, direct fallback, published ports or additional rights. The reference-level confidentiality requirements are unchanged for IPv4, IPv6, DNS and the owner-only peer exception; checking Sentinel's declarations does not test packet outcomes.
- **Expected lifecycle:** use ordinary provider interface readiness and normal dependency order, with no second signal or fallback. Distinguish declared order from observed no-network process behavior. Guarded live replacement and effective fail-closed behavior are unverified and remain deployment prerequisites in SNT-12.
- **Actual at correction:** [01](issues/01-pinned-stdio-image.md#group-1-review-correction-receipt) preserves the historical stdio image check; [02](issues/02-synthetic-stand-controls.md#documentation-review-receipt) resolved the checklist and retains its earlier static model and four loopback results. [03](issues/03-guarded-core-start.md#independent-reference-and-offline-image-readback) previously checked an app fragment with inert parser inputs and passed the repository gate. This correction did not build a current image, change or run configuration, check a live VPN, or pass the SNT-12 gate. No separate certification or policy-ready signal is a prerequisite for implementing the application integration.

## Out of Scope

- HTTP, sign-in or HTTP health checks (SNT-10); live OpenAI/ChatGPT traffic, real VPN credentials, a live tunnel client, VPS deployment, live outage verification or production sizing (SNT-12).
- Gateway, receiver, watcher loading or execution, and watcher networking. No separate VPN stand, duplicate third-party VPN certification, external probes, untrusted scripts or mechanisms for evasion or unauthorized access.
- Shared Docker, VPS, firewall, host network, or other service changes; `sudo` or new access; selecting a new isolation technology or adding a runtime dependency. The correction changes records and criteria only.

## Further Notes

This specification follows the [corrected Task record](task.md), [design §1](../../docs/technical-design.md#1-parts) and [§11](../../docs/technical-design.md#11-installation), and the [core isolation ADR](../../docs/adr/0002-keep-sources-and-scripts-out-of-the-core-process.md). For SNT-11 the owner removed separate fault certification and the proposed additional readiness contract, not the confidentiality requirement. Real peer behavior, live fail-closed verification, safe replacement and the deployment gate remain separate as stated in [design §13](../../docs/technical-design.md#13-what-has-to-be-proven-live). Do not deploy on the strength of ordinary health or a static model.
