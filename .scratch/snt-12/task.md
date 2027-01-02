# SNT-12: Task record

**Status:** claimed
**Mode:** automatic
**Route:** larger Task
**Card:** [SNT-12](https://github.com/swimmwatch/sentinel-mcp/issues/12)
**Base:** `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0`

## Claim

- The owner authorized the whole ready queue in automatic mode and confirmed the limit of five active runs.
- The complete 50-card board showed SNT-12 as its only ready card. SNT-10 and SNT-11 were closed, and no `Starts when` condition was present. SNT-13 was the only active run and was waiting for the owner.
- The clean main copy matched the fetched `origin/main`. The Task branch was absent locally and remotely, and the base contained no Task record. The Task worktree was created from `origin/main`.
- Claim changes only this record and the Task card. Live access preflight and deployment are deferred to their gated steps. ChatGPT sign-in is owner-only. No specification or implementation was started.

## Model routes

- Ordinary: `openai-codex/gpt-6.2-sol` / `high` (confirmed for Claim).
- Complex and reviewer: `openai-codex/gpt-6.2-sol` / `xhigh`.
- Implementer: `openai-codex/gpt-6.2-sol` / `high`.
- Researcher: `openai-codex/gpt-6.1-terra` / `medium`.
- Simple: `openai-codex/gpt-6-luna` / `low`.

All pairs were verified in the model catalog at Claim. No later route was invoked during Claim.

## Prepare: facts and evidence boundary

- **Card and scope.** The open [card](https://github.com/swimmwatch/sentinel-mcp/issues/12) had no owner-authored issue comments when read. It asks for a first Sentinel-only installation, a reusable route with one observed rollback, and [PS-01](../../docs/prd.md#acceptance-scenarios). Events, subscriptions, a public endpoint, and changes to other services are out. The card's statement that access is ready is not verified. This is a first-installation task, not a reported defect to reproduce.
- **Merged prerequisites.** [SNT-10 PR #63](https://github.com/swimmwatch/sentinel-mcp/pull/63) and [SNT-11 PR #64](https://github.com/swimmwatch/sentinel-mcp/pull/64) are merged and both hosted `required` checks succeeded. Git comparisons against the cited test revisions found the SNT-10 runtime and build inputs and the SNT-11 image and application declaration inputs unchanged at the Claim base. This makes the bounded receipts applicable, not a live test of the combined installation.
- **SNT-10 application evidence.** The [installed-package receipt](../snt-10/task.md#functional-check) passed 66/66 on Linux amd64, Node 24.22.3 and npm 11.19.1. On owned loopback with synthetic authorization, an allowed owner obtained MCP identity, missing authorization and a wrong subject returned `401`, and token-free protected-resource metadata was readable. Local liveness and readiness were both `200` during service; readiness became `503` during drain while liveness remained `200`. The MCP listener did not serve its health route. These results prove neither a real sign-in nor health-port nonexposure in the intended installation.
- **SNT-11 application evidence.** The [current image receipt](../snt-11/issues/03-guarded-core-start.md#current-base-image-and-reference-verification) verified the pinned Linux amd64 app manifest, Node 24.24.0, non-root stdio with networking disabled, clean diagnostics and normal EOF and `SIGTERM` exits. The [container guide](../../docs/stdio-container.md#evidence-and-limits) distinguishes that observation from the static application declaration: read-only root, no capabilities, no published ports, 256 MiB, half a CPU and 64 processes. Those ceilings are not sizing measurements. The approved provider's ordinary readiness is a dependency, not attestation of live containment or safe replacement. SNT-11 did not exercise the HTTP deployment.
- **Version and compatibility prerequisites.** The [manifest](../../package.json#L7-L11) requires Node 24; the [recipe](../../Dockerfile#L1-L20) pins Node 24.24.0 and uses the lock. Reuse an exact reviewed commit and independently identified application manifest for the target platform, not a tag, a base-image digest, or proof of historical local availability. [The manifest](../../package.json#L51-L78) pins MCP client/server 2.6.0, Node adapter 2.1.3 and `jose` 6.3.1. The target's platform and installed runtime tooling compatibility are not established; no new minimum Docker or Compose version is inferred. [Design §2](../../docs/technical-design.md#2-transport-and-protocol) and [ADR 0001](../../docs/adr/0001-publish-watcher-events-through-mcp-events.md) distinguish current modern discovery support (`2026-07-28`) from an older prototype's client observation. The actual ChatGPT revision for this server is unknown; an older-handshake bridge, if needed, is a separate Task, not a local fallback.
- **Current application versus future installation.** [The CLI](../../src/command.ts#L29-L62) defaults to stdio and opts into HTTP explicitly; the [Compose fragment](../../compose.yaml#L1-L22) keeps stdio and is not a deployment. HTTP takes separate loopback listener settings, permitted request headers, and OAuth resource/provider settings including issuer, signing-key source, scope and exact owner subject, as [configuration](../../src/configuration.ts#L125-L161) and [design §3](../../docs/technical-design.md#3-sign-in) require. The app verifies access; it does not sign the person in or issue tokens. [Current readiness](../../src/http.ts#L77-L118) measures only admission by the running app, not provider or path health, or the database and delivery checks in the target design. [The roadmap](../../docs/roadmap.md#who-owns-what) assigns database, migrations, data backup and revocation to SNT-13, with delivery readiness later. No deployment guide exists on the base, and neither the glossary nor the existing architecture decisions need changing in Prepare.

## Prepare: operating decisions and safe independent scope

- **Authorization and ownership.** Carry forward the owner's automatic mode and standing approval for routine Sentinel-only deployment, with prior notice of the exact change and its rollback under the [deployment workflow](../../WORKFLOW.md#deployment). This does not approve a new external service, dependence on unapproved access, shared-service change, data risk, new dependency or release. The later operator handles only Sentinel application artifacts and scoped checks; the owner retains control of credentials, sign-in, and decisions affecting access, other services or data. No notice for an actual deployment was sent in Prepare.
- **First-installation rollback.** Recommend recording the exact Sentinel-only baseline and rollback owner in the notice: prior version and app state, or absence if independently established. Retain the prior reviewed app artifact and a nonsecret configuration receipt if applicable. On failed checks or suspected impact, the operator restores only the known Sentinel app baseline, or removes only the candidate app if there was no prior installation. Do not copy or restore secrets or service data or assume a clean baseline. If the baseline cannot be established or rollback would affect data or anything shared, stop for the owner. The card requires one later observed rollback; none ran here.
- **Routine evidence for the future guide.** Document version and platform provenance, scope and responsibility, distinct local liveness/readiness, expected unauthenticated MCP `401`, the rollback criterion and observed outcome, and before/after aggregate capacity and Sentinel-owned resource totals against the provisional budget in [design §11](../../docs/technical-design.md#11-installation). Record only sanitized status, aggregate figures, revision and verdict under the [logging rules](../../docs/engineering/logging.md#privacy); do not read other services' data. The future guide can describe those application checks and evidence without any procedure for the surrounding network. If the measured budget does not fit, do not displace any other service; report it and leave deployment unaccepted.

## Prepare: pending live and owner acceptance

- **Gated live verification, not run.** The [card](https://github.com/swimmwatch/sentinel-mcp/issues/12), [design §13](../../docs/technical-design.md#13-what-has-to-be-proven-live) and [SNT-11 evidence boundary](../snt-11/task.md#owner-correction-2027-01-02-020401-msk) distinguish effective app readiness and authentication, health-port exclusion from private access, and fail-closed behavior on loss of the approved path, including safe operation and replacement. Aggregate sizing and one real rollback also remain unobserved. Record each separately from ordinary readiness. An unproved or failed protection gate means no ChatGPT connection or deployment acceptance. Prepare supplies no network or access procedure. The later deployment notice must precede any live step and describe rollback; any change to access, shared services, data, or scope needs the owner's separate decision.
- **Owner-only action, not run.** After the live safety gate is satisfied, the owner installs/connects the ChatGPT integration and signs in personally. Record only whether Dot sees `sentinel-mcp`, the observed protocol revision, and the acceptance outcome without account details. No real account has been used or tested in this Task.
- **Q1 — non-owner refusal, conditional and unverified.** The [card](https://github.com/swimmwatch/sentinel-mcp/issues/12) and [PS-01](../../docs/prd.md#acceptance-scenarios) already require refusal of another account. Dot read back `c73c44115d876de71ce4a5b7f24bc18baa668760` and recommends that, at gated acceptance, the owner alone performs the negative check if the owner confirms an existing, authorized non-owner test account under their control. Without that confirmation the criterion stays pending: do not create an account, request credentials, or credit the synthetic SNT-10 result as live evidence. This recommendation does not establish that an account exists, record owner approval, grant account access, or verify a result.

**Prepare complete for the application documentation scope.** No material design question remains for independent specification; Q1 is an owner-only acceptance action, not an open design choice. All live and owner acceptance gates remain pending. The confirmed Prepare route was `openai-codex/gpt-6.2-sol` / `xhigh`; no subagents were used. No access files, credentials, scripts, live connectivity, sign-in, deployment, specification or implementation were used or started.

## Cut: ticket map

Dot read [the specification](spec.md) at `2c17f8170e6831ae7dff054e12880ade6b23f53f` and approved its independent application documentation scope. The four slices below are for review before implementation. Each future documentation implementer owns one section of the same guide; the sequence also ensures later sections can use the earlier ones instead of duplicating their rules.

- **G1 — [01: Identify the application artifact and prerequisites](issues/01-application-artifact-prerequisites.md).** No direct blocker. Creates the guide and gives the operator a documented artifact and prerequisite decision. Covers stories 1–5.
- **G2 — [02: Interpret local application evidence](issues/02-local-application-evidence.md).** Direct blocker: 01, which provides the artifact, application mode and guide. Adds the local interpretation and evidence rules. Covers stories 6, 7 and 11.
- **G3 — [03: Decide whether to retain or roll back the application](issues/03-resource-and-rollback-decision.md).** Direct blocker: 02, whose application verdict and evidence rules feed the decision. Covers stories 8–11.
- **G4 — [04: Keep live acceptance explicitly pending](issues/04-pending-live-acceptance.md).** Direct blocker: 03, which supplies the measurements and rollback conditions that the final acceptance section references. Covers stories 12–13 and preserves the specification's live criteria as pending.

Progress at Cut was **0/4**. No documentation ticket requires live access or an owner answer. The intended installation's readiness, compatibility, protection, health-port exclusion, resource measurements and observed rollback remain external live criteria. The owner alone connects and signs in after the live safety gate and performs Q1 only if an existing authorized non-owner test account under the owner's control is confirmed. No criterion is waived or credited. No guide implementation, pull request or card change was part of Cut.

## Implementation: G1 resolved (1/4)

- [Ticket 01](issues/01-application-artifact-prerequisites.md#g1-integration-and-review) added only the [guide introduction and artifact/prerequisites](../../docs/deployment.md#application-artifact-and-prerequisites). The integration candidate was `06e507beb3f9f1b085cbff62905a9627f4583d46` on main `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0`.
- The focused documentation suite passed 77/77 and the text walkthrough distinguished exact provenance from a tag-only or mismatched digest. The required offline gate exited `0`: 251 unit/integration and 11 distribution tests passed. Both fresh review axes found zero issues, and no corrections were required. That evidence is application documentation evidence, not a live result.
- Roles: one implementer at `openai-codex/gpt-6.2-sol` / `high` and two reviewers at `openai-codex/gpt-6.2-sol` / `xhigh`. The verified implementer receipts were retained for Task cleanup. No PR, live acceptance or G2 work started.

## Implementation: G2 resolved (2/4)

- [Ticket 02](issues/02-local-application-evidence.md#g2-integration-and-review) added only [local application health and evidence interpretation](../../docs/deployment.md#local-application-health-and-evidence); the complete G1 guide prefix was preserved byte for byte. The checked candidate was `e6068283be9a1fa3b2ed6c7dabf66b5f264b1012` on main `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0`.
- The focused documentation suite passed 77/77. The text walkthrough matched the recorded running, drain, refusal and metadata outcomes and kept SNT-10 synthetic HTTP, SNT-11 image and declaration evidence, and pending live results distinct. The required offline gate exited `0` (251 unit/integration and 11 distribution tests). Both fresh review axes found zero issues, and no corrections were required.
- Roles: one implementer at `openai-codex/gpt-6.2-sol` / `high` and two reviewers at `openai-codex/gpt-6.2-sol` / `xhigh`. The sanitized implementer receipts were preserved and verified for Task cleanup. No separate product test, PR, live acceptance or G3 work started.

## Implementation: G3 resolved (3/4)

- [Ticket 03](issues/03-resource-and-rollback-decision.md#g3-integration-and-review) added only [resource evidence and the application-only rollback decision](../../docs/deployment.md#resource-evidence-and-application-only-rollback-decision). The G1/G2 guide prefix was preserved byte for byte. The corrected candidate was `1597dd91d476e58c262cd076e3fc9d1e7717fbe2` on main `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0`.
- The focused documentation suite passed 77/77 and the text cases matched. The first and corrected required offline gates each exited `0` (251 unit/integration and 11 distribution tests). Standards raised one Minor about asking the owner after a permitted Sentinel-only rollback for a problem in another service; Spec found none. The same reviewers confirmed the correction and no regressions.
- Roles: one implementer at `openai-codex/gpt-6.2-sol` / `high` and two reviewers at `openai-codex/gpt-6.2-sol` / `xhigh`; the same agents handled the correction and rechecks. Sanitized receipts were preserved and verified for Task cleanup. No real measurement, rollback, external access, PR, live acceptance or G4 work started.

## Implementation: G4 resolved (4/4 documentation only)

- [Ticket 04](issues/04-pending-live-acceptance.md#g4-integration-and-whole-documentation-review) added only the [pending live and owner acceptance section](../../docs/deployment.md#pending-live-and-owner-acceptance); the G1–G3 prefix was preserved byte for byte. The corrected candidate was `f76eabe073a99e18d6f7d2ebb4626424c6c3c6b4` on main `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0`.
- Focused documentation checks passed 77/77 and the prose comparison passed. The initial and corrected required offline gates each exited `0` (251 unit/integration and 11 distribution tests). Fresh whole-documentation review against main found one Standards Minor and two Spec Minors; a G4-only correction closed all three on the original reviewers' readbacks, with no regressions.
- Roles: two implementers at `openai-codex/gpt-6.2-sol` / `high` for the initial and correction commits, and two reviewers at `openai-codex/gpt-6.2-sol` / `xhigh`, who also checked the correction. Sanitized receipts were preserved and verified for Task cleanup.
- The Task remains claimed. Live artifact and intended-platform compatibility, app readiness and applicable unauthenticated `401`, private access and protection, measured fit and observed rollback remain pending. The owner personally connects and signs in after the live safety gate; Dot visibility and the negotiated revision remain unobserved, and Q1 still requires the owner's personal check with the same existing authorized account if confirmed. No live operation, PR, merge to main, release or Task closure took place.

## Comments

- 2027-01-02: Recorded the automatic Claim on the larger Task route.
- 2027-01-02: Recorded Prepare from the reviewed local sources and merged prerequisite evidence. Live verification and the owner-only acceptance remain pending; stopped before Specify.
- 2027-01-02: Completed Prepare after Dot's readback. Recorded Q1 as a conditional owner-only acceptance action, not an approval or a passed check. Specify has not started.
- 2027-01-02: Cut the approved documentation scope into four sequential slices with existing test seams. All live and owner-only acceptance remains pending. No implementation started.
- 2027-01-02: Resolved ticket 01 after the focused checks, required offline gate and both zero-finding reviews. G1 is complete at 1/4; stopped before G2.
- 2027-01-02: Resolved ticket 02 after the focused checks, required offline gate and both zero-finding reviews. G2 is complete at 2/4; stopped before G3.
- 2027-01-02: Resolved ticket 03 after the focused checks, required offline gate rerun and both review readbacks. G3 is complete at 3/4; resource fit and observed rollback remain pending. Stopped before G4.
- 2027-01-02: Resolved ticket 04 after the focused checks, required offline gate rerun and both whole-documentation review readbacks. Documentation reached 4/4 only; the Task and all live acceptance remain open. Stopped after G4.
