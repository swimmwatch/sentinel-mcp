# SNT-11: Run the core in a fail-closed VPN container

**Status:** claimed
**Mode:** automatic
**Card:** [SNT-11](https://github.com/swimmwatch/sentinel-mcp/issues/11)
**Blocked by:** none
**Starts when:** none

## Owner correction (2027-01-02 02:04:01 MSK)

In reply to proposing a separate policy-ready contract, the owner said: “Я не понял вопрос, у нас же должно всё так же работать, как и в этом [private reference] проекте. Зачем ты, что ты усложняешь?” Only the private project name is redacted in this public record; the original wording remains in the owner's message.

Use the established reference architecture and its ordinary interface readiness as-is for the Sentinel application dependency. Do not invent a policy-attesting health signal, replacement mechanism, isolation technology, or certification step. Keep confidentiality and least privilege, including no published ports and no alternate network. Ordinary readiness is not proof of fail-closed behavior; live verification and the safe deployment gate remain with SNT-12, not passed here.

## Owner correction (2027-01-02 01:12:04 MSK)

In reply to the proposed separate VPN stand, the owner said: “Погоди, зачем? Тебе просто надо так же сделать, как и в проекте [private reference]. Не надо ничего проверять здесь”. Only the private project name is redacted in this public record; the original wording remains in the owner's message.

The accepted interpretation is to reuse the existing defensive design, not to certify the VPN again in SNT-11. Keep Sentinel's build, declarative configuration, startup and lifecycle checks, and required CI. The confidentiality invariant and the core's runtime restrictions remain requirements. Do not mark the omitted VPN checks passed.

### Reference comparison

The authorized read-only review of the private reference at a fixed tracked revision corroborated the shared VPN namespace, outbound tunnel path, and a non-root application with read-only root, dropped capabilities, and no published ports. These are architectural inputs, not evidence that Sentinel's configuration or policy has been exercised. No private source, paths, or installation data are included here.

Keep the already approved Sentinel design ([section 1](../../docs/technical-design.md#1-parts), [section 11](../../docs/technical-design.md#11-installation)): only the VPN service owns its network and containment. The existing provider's ordinary interface-ready result is the application start dependency, not an attestation of the guard or of a replacement sequence. Keep denial of direct application IPv4, IPv6 and DNS traffic, including direct application traffic to the peer. The expected encrypted VPN peer transport is the only off-tunnel exception. The owner corrections supersede both the task-local fault-injection proof and the proposed additional readiness contract, not the safeguards or the [live SNT-12 gate](../../docs/technical-design.md#13-what-has-to-be-proven-live). Do not inherit unrelated features or private setup. If integration would require a genuinely new mechanism, dependency, access, or privilege, leave that part unimplemented and deployment not ready.

## Scope

- Build the current stdio core into a pinned image. Run it as non-root with a read-only filesystem, least privilege, and CPU, memory, and process limits. Publish no ports.
- Adapt the approved defensive pattern to Sentinel. Application traffic and name resolution must not escape on peer, route, or VPN network loss, including IPv6 and DNS. Only the VPN container changes its network; only its intended encrypted peer transport is allowed outside the tunnel.
- Document the pinned build and the normal application start and reverse stop through the existing provider interface. Check Sentinel's declarations and bounded process lifecycle. Keep live fail-closed behavior and safe replacement unverified here; no separate VPN stand, outage injection, or third-party VPN certification.
- No real VPN credentials, live external probing, deployment, changes to shared VPS, Docker or firewall configuration, `sudo`, or execution of untrusted scripts. No new isolation technology, dependency, or access is authorized. HTTP and live tunnel verification are outside this Task.

## Route and models

The larger Task route remains in automatic mode: image, fail-closed configuration, Sentinel-owned integration checks, and operator documentation.

The configured provider is `openai-codex`. The model and reasoning pairs were checked: ordinary and implementer `gpt-6.2-sol` / `high`; complex and reviewer `gpt-6.2-sol` / `xhigh`; researcher `gpt-6.1-terra` / `medium`; simple `gpt-6-luna` / `low`. The ordinary route was confirmed; the other pairs are recorded as configuration, not as launched work.

## Prepare: facts and limits

- The [card](https://github.com/swimmwatch/sentinel-mcp/issues/11) was open and had no comments at the Prepare read. It says an earlier stand did not check VPN loss, not that a leak was observed. Neither that stand nor a container, Compose, or VPN configuration was found in the tracked tree at base `2db0b3d02b42e9cea1ab761e981cf7dab8e79ad1`. There is no existing leak reproduction to replay and no OpenAI traffic path in the current core. The suspected leak was **not reproduced**; the network acceptance remains untested.
- The approved [design §1](../../docs/technical-design.md#1-parts) separates core traffic from gateway and watcher traffic. [Design §11](../../docs/technical-design.md#11-installation) already chooses the mechanism: a Compose layout, the VPN container owning the shared network namespace of the core and its future tunnel client, and rules installed before the core starts. [ADR 0002](../../docs/adr/0002-keep-sources-and-scripts-out-of-the-core-process.md) separates core from scripts and Docker access; [ADR 0003](../../docs/adr/0003-allow-any-public-address-as-a-source.md) is about watcher sources, not permission for direct core egress. The [glossary](../../GLOSSARY.md) needs no new domain term; the existing architecture needs no new ADR for Prepare.
- The [manifest](../../package.json#L7-L25) targets Node 24 and the `dist/cli.js` entry point. The [CLI](../../src/cli.ts#L5-L23) connects stdin, stdout, stderr and stop signals to the command; the [command](../../src/command.ts#L52-L81) creates the stdio transport. The [server](../../src/server.ts#L18-L59) serves one local MCP connection and closes it on EOF or a stop request. The [packed-module tests](../../tests/e2e/package.test.ts#L61-L107) and [SNT-4 installed-product receipt](../snt-4/task.md#installed-product-check) supply the stdio discovery, stream separation and shutdown seams. They are not network tests. The Claim check passed 150 unit/integration and 8 distribution tests on this base; Prepare changed no product inputs.
- The prescribed SNT-11 access check previously exited `0` with no output. Prepare found Docker and Compose on the workflow path and received a Linux/amd64 server response from the local Docker API with a read-only version query, without `sudo`. No stand was available to replay from the Task artifacts. Nothing was built, pulled, started or reconfigured; the query establishes tooling access, not network-policy enforcement or stand readiness.

## Prepare: decisions

- **Owner-approved boundary:** apply §11 to the current stdio core only. The VPN service alone owns network changes within its namespace. The intended policy allows loopback, traffic carried inside the VPN and only the owner's encrypted peer transport. No direct app traffic may reach the peer exception, the host, another container or any other destination outside the tunnel, including DNS and IPv6. No fallback on VPN loss and no published ports. For SNT-11 the app uses ordinary provider readiness for start, with no second policy signal, provider changes or custom replacement sequence. SNT-12 owns live verification of containment and safe operation, including replacement before use.
- **Image and operation:** keep the existing Node 24 stdio entry point, pin image inputs by digest and use the locked dependencies. Require non-root, read-only root, no Linux capabilities, no privilege escalation or Docker socket, and explicit CPU, memory and process limits. Keep the provisional core budget from section 11 (256 MiB and half a CPU) and a finite process limit appropriate for stdio. Check the Sentinel declarations and distinguish them from effective observations. HTTP and sign-in belong to SNT-10; [live tunnel, live VPN failure and deployment checks](../../docs/technical-design.md#13-what-has-to-be-proven-live) belong to SNT-12 and are not run here.
- **Owner decisions carried forward:** automatic mode and parallel cap remain as recorded below. Use the approved architecture and the scope in the owner correction. The earlier request for a separate stand and runnable local base image for that fixture is withdrawn; neither its absence nor permission to reproduce it gates this Task.

## Prepare: verification scope after owner correction

1. **Image and process:** preserve the verified ticket 01 receipt and independently obtain the current image identity through the existing pinned build and no-network stdio seam. Use established package and image tooling, cached inputs first, and normal acquisition of approved pinned artifacts from trusted registries only when needed and permitted. Record the current revision, inputs and verified local application manifest, or the exact build limitation. No product external traffic. A resolved declaration is not a runtime measurement, and the historical digest is not a current artifact.
2. **Sentinel declarations and lifecycle:** review Sentinel's resolved Compose for the existing provider attachment and its ordinary interface-ready dependency, runtime restrictions, no published ports or alternate network, and normal reverse stop ordering. Use existing offline configuration and no-network process checks as applicable. A missing provider must not create a fallback; a placeholder service or a healthy interface does not verify active guard rules. Do not start a VPN, add an evidence mechanism or claim a live replacement sequence was shown.
3. **Evidence and CI:** record actual results, revisions and exit statuses for Sentinel-owned checks. Keep the earlier static model and loopback results as historical evidence, not network proof. Live fail-closed behavior and safe deployment remain an unpassed SNT-12 gate. Required repository checks and the mandatory CI gate before any merge remain in force.

## Cut: ticket map

Source: [specification as corrected](spec.md); the prior division was based on `ec65ebc9e625217e3f72f9816a2ebc0e866d4e32`. Groups run in order. Blockers below are direct; earlier prerequisites are inherited.

- **Group 1 — [01: Run the pinned stdio image](issues/01-pinned-stdio-image.md).** Resolved. Stories 1–3: pinned build and unchanged stdio behavior at the image boundary.
- **Group 1 — [02: Define Sentinel configuration conformance](issues/02-synthetic-stand-controls.md).** Resolved. Stories 8, 14 and 16: conformance checklist, reuse boundary and evidence limits. The historical fixture is not a dependency or a certification target.
- **Group 2 — [03: Integrate the restricted core with the approved VPN owner](issues/03-guarded-core-start.md#resumed-group-2-acceptance).** Resolved. Stories 4–13: Sentinel declarations, ordinary provider readiness and the confidentiality boundary; current pinned image evidence is independent.
- **Group 3 — [04: Verify Sentinel's application integration](issues/04-vpn-failure-proof.md#group-3-integration-readback).** Resolved. Stories 7–14 and 16: resolved Sentinel configuration and bounded lifecycle integration, with ordinary readiness distinct from unverified fail-closed behavior.
- **Group 4 — [05: Document the restricted setup](issues/05-guarded-operations-guide.md#whole-task-correction-acceptance).** Resolved after the current-base correction and both rechecks. Stories 15–16: pinned build, application start/stop, verification and evidence traceability; live operation remains SNT-12.

Current implementation progress: **5/5**. The current-base image and bounded application evidence were refreshed. The separate product check and hosted CI remain pending; live protection, safe replacement and deployment readiness remain with SNT-12.

## Group 1 implementation: 1/5 resolved

- Integrated current `main` at `194728a63ca0c41d0ed330510a5848c505325415` (preserved the five-run cap), then the two local ticket branches at `96ddc7a26f0849e251564639ab596a536215868f` and `f47f56ed3bbc07806349d66473614e75ba227cd2`. First integrated and published head: `9bf00e1c19972fb01c90e4e64087249782a85956`. Applied the joint correction `2270baa0d43174339f935e676cd43470cb4f6b5d`; corrected product and check revision: `3195fee9d3d976055bb61ac85c794282cbce4a2c`. The checked image inputs and fixture match correction test tree `9a6e4cb56d0302745bf7b26f60eefe92eb14a986`.
- [01 resolved](issues/01-pinned-stdio-image.md#group-1-review-correction-receipt). The corrected pinned Node 24 image passed the synthetic context exclusion check, non-root and no-port checks, genuine MCP identity and capability checks, protocol-only stdout, sanitized diagnostics, EOF and SIGTERM with input still open (both exit `0`), with application networking disabled. No guarded runtime limits, actual VPN behavior, or live acceptance were proved by this check.
- [02 remains open](issues/02-synthetic-stand-controls.md#group-1-review-correction-receipt). The historical fixture's static Compose configuration and four loopback tests passed: separate IPv4/IPv6 request and UDP/TCP DNS observations, wrong-side versus absent control, and partial-bind rollback. No stand containers or bridges were started; independent observation across Compose networks and healthy tunnel-side traffic were not demonstrated. That runtime evidence was pending at Group 1 review and is no longer required after the owner correction. It is not a pass for the prior criterion or for the revised checklist.
- **Standards review:** 1 major and 3 minor initially (recorded resource ownership/start, context filtering, exact image pin, partial-bind rollback). The same reviewer confirmed all four closed. **Spec review:** 1 major and 1 minor initially (context filtering and failure-to-cleanup procedure). The same reviewer confirmed both closed and 01 ready to resolve. No reviewed defect remained open; the missing fixture runtime evidence was an acceptance blocker under the original scope, not a pass.
- Both integration attempts passed `npm run check` (152 unit/integration and 8 distribution), `git diff --check`, Conventional Commit validation, and static Compose config (`0` each); focused loopback passed first with three tests and again with four after correction. The npm dependency manifests and CI/workflow files did not change in Group 1, so the conditional audit and workflow lint were not rerun. Ticket receipts retain failed attempts and corrective results. The implementers stopped and removed their verified image-check containers, tagged test images, and loopback listeners; there were no stand Docker resources to remove. Sanitized QA copies were verified by hash in the approved local evidence area.

## Group 3 application verification: 4/5 resolved

- [04 receipt](issues/04-vpn-failure-proof.md#group-3-integration-readback) and [bounded procedure](../../tests/fixtures/snt-11/guarded-config-check.md) are complete. Current `main` base was `8c85033924ce5923e2a37439d02c478fdf17680d`; checked corrected integration was `3d1d21b11542df693612e64ebeaf21951187e979` (corrected candidate `f0aabffa50e4057dd0e83707f3570106238e3cde`). Both reviewer axes rechecked their findings and closed them. No app declaration defect required a 03 follow-up.
- The exact offline procedure and local repository gate each exited `0` (187 unit/integration and 8 distribution). The complete 03 evidence manifest and 14 unchanged build inputs matched. The actual prior no-network stdio observations were reused for the same verified image; no duplicate image build, pull or run. Missing/wrong owner and absent/empty digest gave expected parser refusals. Ordinary readiness and reverse stop remain declarations, not live observations.
- No live fail-closed, replacement or deployment result is claimed; SNT-12 and required hosted CI remain pending. The app, provider and retained image were unchanged. Group 4 was not started and no PR, main merge or deployment occurred.

## Group 4 documentation: current-base acceptance pending

- The [guide](../../docs/stdio-container.md) and [traceability](../../docs/engineering/test-traceability.md#snt-11-application-container) passed documentation checks and both reviewer rechecks in scope. Current `main` base was `1d79d38b90bde444d66f78045da18e0969e44485`; final checked candidate was `9412800bfec40ee6f1ee1fe596a222c019387875`. The integrated local repository check passed (`0`, 249 unit/integration and 11 distribution tests). The full review and evidence limits are in the [05 receipt](issues/05-guarded-operations-guide.md#group-4-integration-and-whole-task-review).
- Both whole-Task reviewers found that the current context filter excludes three source modules now required by the stdio build's import graph. The old image evidence does not cover these inputs. The Task stops at **4/5** pending the prior image-scope fix, a verified current no-network image result and refreshed configuration evidence. No product check, PR, merge to `main`, live VPN test, or deployment ran. Hosted CI and the SNT-12 gate remain pending.

## Whole-Task correction: 5/5 resolved

- The [focus correction](issues/01-pinned-stdio-image.md#current-base-build-context-and-stdio-receipt) added only the three required first-party paths to the build allowlist. Checked integration `ba529b5b4c79e0e16830dfdb6115d76e0c33f3e2` on `main` `1d79d38b90bde444d66f78045da18e0969e44485`; [03](issues/03-guarded-core-start.md#current-base-image-and-reference-verification) records the verified current manifest and no-network stdio results. [04](issues/04-vpn-failure-proof.md#current-base-offline-verification) authenticates the refreshed evidence before its static model check. No earlier receipt is credited against changed inputs.
- The integrated offline model and `npm run check` exited `0` (249 unit/integration and 11 distribution tests). Both prior reviewers closed the remaining Major, as recorded in [05](issues/05-guarded-operations-guide.md#whole-task-correction-acceptance). The separate product check, PR, merge and deployment were not started. The SNT-12 live and deployment gate remains pending.

## Comments

- 2027-01-01 20:40:30 UTC: The owner authorized taking the entire ready queue in automatic mode.
- 2027-01-01 20:42:17 UTC: The owner explicitly authorized five independent ready Tasks at once, overriding the written cap of one. Merges remain serialized, and an acceptance and its refactoring count as one run.
- 2027-01-01 20:54:57 UTC: The owner confirmed the cap of five as a permanent workflow change to be recorded separately. This Task does not edit the workflow.
- 2027-01-01 UTC: Verified on the owner’s board that SNT-11 was queued and open, with no blockers or separate start condition. Created `task-snt-11` from current `main` for the Claim.
- 2027-01-01 UTC: Prepared from the approved design, current stdio code and prior evidence. The complex route `openai-codex/gpt-6.2-sol` / `xhigh` was confirmed; no subagents were used. No new owner answer was needed. No stand, product change, PR, merge or deployment in this step.
- 2027-01-01 UTC: Cut the approved specification into five tickets in four groups. No new owner decision or evidence seam was needed. This step changed only the Task record and tickets.
- 2027-01-01 UTC: Published Group 1 implementation and review corrections to the Task branch. Progress is 1/5; retain 02 as unverified. No Group 2 work, PR, merge to `main`, or deployment.
- 2027-01-01 22:12:04 UTC: Owner corrected the verification scope. Reconciled the record, specification and tickets 02–05 only. Progress remains 1/5. No new build, runtime probe, implementation, PR, merge or deployment.
- 2027-01-01 23:04:01 UTC: Owner clarified that the ordinary reference readiness should be reused as-is, with no additional policy-ready or certification requirement. Reconciled the active scope and tickets before implementation. Progress remains 2/5; live verification and deployment readiness remain unverified in SNT-12. No build, product change, PR, merge or deployment in this correction.
- 2027-01-01 UTC: Closed 04 after the corrected offline procedure, required local check and both rechecks. Progress is 4/5; stopped before Group 4.
- 2027-01-02 UTC: Published reviewed 05 documentation and recorded the whole-Task image blocker on current `main`. Progress remains 4/5; stopped before the separate product check.
- 2027-01-02 UTC: Closed the current-base image finding after the bounded repair and both rechecks. Implementation is 5/5. Stopped before the separate product check.
