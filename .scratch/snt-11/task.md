# SNT-11: Run the core in a fail-closed VPN container

**Status:** claimed
**Mode:** automatic
**Card:** [SNT-11](https://github.com/swimmwatch/sentinel-mcp/issues/11)
**Blocked by:** none
**Starts when:** none

## Owner correction (2027-01-02 01:12:04 MSK)

In reply to the proposed separate VPN stand, the owner said: “Погоди, зачем? Тебе просто надо так же сделать, как и в проекте [private reference]. Не надо ничего проверять здесь”. Only the private project name is redacted in this public record; the original wording remains in the owner's message.

The accepted interpretation is to reuse the existing defensive design, not to certify the VPN again in SNT-11. Keep Sentinel's build, declarative configuration, startup and lifecycle checks, and required CI. The confidentiality invariant and the core's runtime restrictions remain requirements. Do not mark the omitted VPN checks passed.

## Scope

- Build the current stdio core into a pinned image. Run it as non-root with a read-only filesystem, least privilege, and CPU, memory, and process limits. Publish no ports.
- On a local synthetic VPN and DNS stand, verify that application traffic and name resolution use only the tunnel. If the peer, route, or VPN network fails, no application traffic, including IPv6 and DNS, may escape; only the intended encrypted channel to the VPN peer is allowed. Only the VPN container may change its network configuration.
- Document how to build, start, and stop the setup. If a suitable local stand is unavailable, the owner provides it; continue the work that does not depend on that stand.
- No real VPN credentials, live external probing, deployment, changes to the shared VPS or Docker configuration, `sudo`, or execution of untrusted scripts. Selecting a new isolation technology requires the owner's approval. HTTP and live tunnel verification are outside this Task.

## Route and models

Recommended: the larger Task route in automatic mode, because it spans an image, fail-closed networking, a synthetic verification stand, and operator documentation. Claim only; no Prepare or implementation in this step.

The configured provider is `openai-codex`. The model and reasoning pairs were checked: ordinary and implementer `gpt-6.2-sol` / `high`; complex and reviewer `gpt-6.2-sol` / `xhigh`; researcher `gpt-6.1-terra` / `medium`; simple `gpt-6-luna` / `low`. The ordinary route was confirmed; the other pairs are recorded as configuration, not as launched work.

## Prepare: facts and limits

- The [card](https://github.com/swimmwatch/sentinel-mcp/issues/11) was open and had no comments at the Prepare read. It says an earlier stand did not check VPN loss, not that a leak was observed. Neither that stand nor a container, Compose, or VPN configuration was found in the tracked tree at base `2db0b3d02b42e9cea1ab761e981cf7dab8e79ad1`. There is no existing leak reproduction to replay and no OpenAI traffic path in the current core. The suspected leak was **not reproduced**; the network acceptance remains untested.
- The approved [design §1](../../docs/technical-design.md#1-parts) separates core traffic from gateway and watcher traffic. [Design §11](../../docs/technical-design.md#11-installation) already chooses the mechanism: a Compose layout, the VPN container owning the shared network namespace of the core and its future tunnel client, and rules installed before the core starts. [ADR 0002](../../docs/adr/0002-keep-sources-and-scripts-out-of-the-core-process.md) separates core from scripts and Docker access; [ADR 0003](../../docs/adr/0003-allow-any-public-address-as-a-source.md) is about watcher sources, not permission for direct core egress. The [glossary](../../GLOSSARY.md) needs no new domain term; the existing architecture needs no new ADR for Prepare.
- The [manifest](../../package.json#L7-L25) targets Node 24 and the `dist/cli.js` entry point. The [CLI](../../src/cli.ts#L5-L23) connects stdin, stdout, stderr and stop signals to the command; the [command](../../src/command.ts#L52-L81) creates the stdio transport. The [server](../../src/server.ts#L18-L59) serves one local MCP connection and closes it on EOF or a stop request. The [packed-module tests](../../tests/e2e/package.test.ts#L61-L107) and [SNT-4 installed-product receipt](../snt-4/task.md#installed-product-check) supply the stdio discovery, stream separation and shutdown seams. They are not network tests. The Claim check passed 150 unit/integration and 8 distribution tests on this base; Prepare changed no product inputs.
- The prescribed SNT-11 access check previously exited `0` with no output. Prepare found Docker and Compose on the workflow path and received a Linux/amd64 server response from the local Docker API with a read-only version query, without `sudo`. No stand was available to replay from the Task artifacts. Nothing was built, pulled, started or reconfigured; the query establishes tooling access, not network-policy enforcement or stand readiness.

## Prepare: decisions

- **Owner-approved boundary:** apply §11 to the current stdio core only. The VPN service alone owns network changes within its namespace. Before startup, allow loopback, traffic carried inside the VPN and only the VPN service's intended encrypted transport to its configured peer. No direct app traffic may reach the peer exception, the host, another container or any other destination outside the tunnel, including DNS and IPv6. No fallback on VPN loss and no published ports. The same guard must hold while rules or the tunnel are not ready. Stop dependent processes before replacing their VPN network.
- **Image and operation:** keep the existing Node 24 stdio entry point, pin build and runtime image inputs by digest and use the locked dependencies. Run as non-root with read-only root, no Linux capabilities, no privilege escalation or Docker socket, and explicit CPU, memory and process limits. Use the provisional core budget from §11 (256 MiB and half a CPU); choose a finite process limit from the needs of the stdio core and verify it on the owned stand. Document build, guarded start and reverse stop. HTTP and sign-in belong to SNT-10; [live tunnel, live VPN failure and deployment checks](../../docs/technical-design.md#13-what-has-to-be-proven-live) belong to SNT-12. Neither is proved by this Task.
- **Owner decisions carried forward:** automatic mode and parallel cap remain as recorded below. The owner directed use of the already approved architecture and local synthetic evidence only: no real keys, external probes, shared Docker or VPS changes, escalation, deployment or untrusted scripts. The step uncovered no choice requiring a new isolation technique, runtime dependency, security relaxation or access grant. Ask the owner only if such a choice becomes necessary, or if an isolated stand cannot be run within existing rights; in the latter case the owner supplies the stand. Do not waive the proof while access is pending.

## Prepare: agreed evidence method, not yet executed

1. **Image and process:** record the pinned input identities and verify the effective runtime user, read-only root, absent capabilities and privilege escalation, configured CPU/memory/process limits, and absent published ports. Exercise the existing stdio discovery, protocol-only stdout, EOF and SIGTERM seams against the built image. Do not add a network listener or traffic generator to the production core.
2. **Positive and observation controls:** on an isolated Task-owned stand, use a test-only request and DNS probe with the core's effective network identity and restrictions. Use a synthetic peer, resolver and destination; establish that the requests and name resolution arrive on the tunnel side. Independently validate the outside observer with synthetic control traffic and establish that the stand can detect a direct path. A timeout or an empty trace without a working control is not proof.
3. **Negative cases:** test peer loss, route loss and VPN network loss separately and include startup before readiness and network replacement. In each fault, verify that application requests and DNS cannot complete via an off-tunnel path, and observe no direct app traffic outside the tunnel, including IPv4, IPv6 and DNS over UDP and TCP. Check the peer exception separately: the only permitted off-tunnel traffic from the VPN namespace is the intended encrypted peer transport, not an app request to the same destination. Distinguish blocked traffic from a missing probe or broken observation point. Restore the healthy control or restart into it after each case.
4. **Evidence and cleanup:** keep sanitized expected/actual results and exit status per case, with separate inside/outside observations. Use only disposable resources owned by the stand and remove them after confirming shutdown. If the stand cannot exercise a case (for example IPv6 or an independent outside observer), record it as unverified, not passed. Keep this functional proof separate from the ordinary test suite and from SNT-12 live acceptance.

## Cut: ticket map

Source: [approved specification](spec.md) at `ec65ebc9e625217e3f72f9816a2ebc0e866d4e32`. Groups run in order; tickets in one group have disjoint write scopes and use separate owned check resources. Blockers below are direct; earlier prerequisites are inherited.

- **Group 1 — [01: Run the pinned stdio image](issues/01-pinned-stdio-image.md).** No blockers. Stories 1–3: pinned build and unchanged stdio behavior at the image boundary.
- **Group 1 — [02: Validate the synthetic stand and its observers](issues/02-synthetic-stand-controls.md).** No blockers. Stories 8 and 14: healthy fixture traffic and independent observation controls; no product policy claim.
- **Group 2 — [03: Start the core only behind the VPN guard](issues/03-guarded-core-start.md).** Blocked by 01 and 02. Stories 4–8 and 11–13: effective runtime limits, guarded lifecycle, healthy tunnel and narrow peer exception.
- **Group 3 — [04: Prove containment during VPN failure](issues/04-vpn-failure-proof.md).** Blocked by 03. Stories 9–14 and 16: separate fault cases, no direct app traffic and explicit evidence limits.
- **Group 4 — [05: Operate the guarded setup from the guide](issues/05-guarded-operations-guide.md).** Blocked by 04. Stories 15–16: reproducible build, start, stop and replacement, verification and evidence traceability.

The operator guide uses the completed verification procedure, so it follows the failure-proof ticket. If existing access is not enough for the isolated stand, the owner supplies the environment; the image work can continue, but the stand-dependent checks cannot pass without evidence. The cut adds no product contract, access, technology, or live acceptance; the two evidence boundaries in the specification still apply.

## Group 1 implementation: 1/5 resolved

- Integrated current `main` at `194728a63ca0c41d0ed330510a5848c505325415` (preserved the five-run cap), then the two local ticket branches at `96ddc7a26f0849e251564639ab596a536215868f` and `f47f56ed3bbc07806349d66473614e75ba227cd2`. First integrated and published head: `9bf00e1c19972fb01c90e4e64087249782a85956`. Applied the joint correction `2270baa0d43174339f935e676cd43470cb4f6b5d`; corrected product and check revision: `3195fee9d3d976055bb61ac85c794282cbce4a2c`. The checked image inputs and fixture match correction test tree `9a6e4cb56d0302745bf7b26f60eefe92eb14a986`.
- [01 resolved](issues/01-pinned-stdio-image.md#group-1-review-correction-receipt). The corrected pinned Node 24 image passed the synthetic context exclusion check, non-root and no-port checks, genuine MCP identity and capability checks, protocol-only stdout, sanitized diagnostics, EOF and SIGTERM with input still open (both exit `0`), with application networking disabled. No guarded runtime limits, actual VPN behavior, or live acceptance were proved by this check.
- [02 remains open](issues/02-synthetic-stand-controls.md#group-1-review-correction-receipt). Static Compose configuration and four loopback tests passed: separate IPv4/IPv6 request and UDP/TCP DNS observations, wrong-side versus absent control, and partial-bind rollback. No stand containers or bridges were started; neither independent outside observation across the Compose networks nor healthy traffic on the approved synthetic tunnel-side path was demonstrated. The owner supplies a suitable authorized local stand with disposable isolated dual-stack bridges and the approved Node base available by digest, plus the approved synthetic tunnel-side path. The verifier then repeats both controls; a model or loopback result does not close 02.
- **Standards review:** 1 major and 3 minor initially (recorded resource ownership/start, context filtering, exact image pin, partial-bind rollback). The same reviewer confirmed all four closed. **Spec review:** 1 major and 1 minor initially (context filtering and failure-to-cleanup procedure). The same reviewer confirmed both closed and 01 ready to resolve. No reviewed defect remains open; 02's missing local fixture runtime evidence is an acceptance blocker, not a pass.
- Both integration attempts passed `npm run check` (152 unit/integration and 8 distribution), `git diff --check`, Conventional Commit validation, and static Compose config (`0` each); focused loopback passed first with three tests and again with four after correction. The npm dependency manifests and CI/workflow files did not change in Group 1, so the conditional audit and workflow lint were not rerun. Ticket receipts retain failed attempts and corrective results. The implementers stopped and removed their verified image-check containers, tagged test images, and loopback listeners; there were no stand Docker resources to remove. Sanitized QA copies were verified by hash in the approved local evidence area.

## Comments

- 2027-01-01 20:40:30 UTC: The owner authorized taking the entire ready queue in automatic mode.
- 2027-01-01 20:42:17 UTC: The owner explicitly authorized five independent ready Tasks at once, overriding the written cap of one. Merges remain serialized, and an acceptance and its refactoring count as one run.
- 2027-01-01 20:54:57 UTC: The owner confirmed the cap of five as a permanent workflow change to be recorded separately. This Task does not edit the workflow.
- 2027-01-01 UTC: Verified on the owner’s board that SNT-11 was queued and open, with no blockers or separate start condition. Created `task-snt-11` from current `main` for the Claim.
- 2027-01-01 UTC: Prepared from the approved design, current stdio code and prior evidence. The complex route `openai-codex/gpt-6.2-sol` / `xhigh` was confirmed; no subagents were used. No new owner answer was needed. No stand, product change, PR, merge or deployment in this step.
- 2027-01-01 UTC: Cut the approved specification into five tickets in four groups. No new owner decision or evidence seam was needed. This step changed only the Task record and tickets.
- 2027-01-01 UTC: Published Group 1 implementation and review corrections to the Task branch. Progress is 1/5; retain 02 as unverified. No Group 2 work, PR, merge to `main`, or deployment.
