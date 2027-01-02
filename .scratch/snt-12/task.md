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

## Prepare: pending gates and owner question

- **Gated live verification, not run.** The [card](https://github.com/swimmwatch/sentinel-mcp/issues/12), [design §13](../../docs/technical-design.md#13-what-has-to-be-proven-live) and [SNT-11 evidence boundary](../snt-11/task.md#owner-correction-2027-01-02-020401-msk) distinguish effective app readiness and authentication, health-port exclusion from private access, and fail-closed behavior on loss of the approved path, including safe operation and replacement. Aggregate sizing and one real rollback also remain unobserved. Record each separately from ordinary readiness. An unproved or failed protection gate means no ChatGPT connection or deployment acceptance. Prepare supplies no network or access procedure. The later deployment notice must precede any live step and describe rollback; any change to access, shared services, data, or scope needs the owner's separate decision.
- **Owner-only action, not run.** After the live safety gate is satisfied, the owner installs/connects the ChatGPT integration and signs in personally. Record only whether Dot sees `sentinel-mcp`, the observed protocol revision, and the acceptance outcome without account details. No real account has been used or tested in this Task.
- **Q1 — live non-owner refusal (pending for the owner).** For the negative part of PS-01, confirm using only an existing, authorized non-owner test account under the owner's control in the same gated acceptance window. Recommendation: yes; if none is available, mark that part pending rather than request credentials, create an account, or substitute the synthetic SNT-10 result. No new access, secret, or other decision is requested now.

The confirmed Prepare route was `openai-codex/gpt-6.2-sol` / `xhigh`; no subagents were used. This step only records evidence, operating inputs and the pending question. No access files, credentials, scripts, live connectivity, sign-in, deployment, specification or implementation were used or started.

## Comments

- 2027-01-02: Recorded the automatic Claim on the larger Task route.
- 2027-01-02: Recorded Prepare from the reviewed local sources and merged prerequisite evidence. Live verification and the owner-only acceptance remain pending; stopped before Specify.
