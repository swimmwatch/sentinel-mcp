# 04: Keep live acceptance explicitly pending

**What to build:** A final guide section that lets the reviewer tell exactly which original acceptance criteria require a later gated observation or the owner's personal action, without treating any of them as documentation ticket work.

**Blocked by:** [03](03-resource-and-rollback-decision.md), which supplies the measurement, notice and rollback conditions for the acceptance section.

**Group:** G4.

**Status:** ready-for-agent

## Inputs and test seam

- [Specification: responsibilities and live acceptance boundary](../spec.md#L11-L18), [pending criteria and exclusions](../spec.md#L54-L67).
- [Prepare: owner-only action and Q1](../task.md#L41-L47); [PS-01](../../../docs/prd.md#L143-L150) and [live design requirements](../../../docs/technical-design.md#L335-L341).
- Compare the final guide to the approved acceptance list and [card](https://github.com/swimmwatch/sentinel-mcp/issues/12) using the existing [documentation checks](../../../tests/integration/documentation.test.ts#L7-L33) and manual evidence review. Verify the guide marks each gate as pending, not passed or replaced by an example. No live or account test is part of this ticket.

**Expected changes and ownership:** The documentation implementer owns only the pending-acceptance section of `docs/deployment.md`. The later operator owns the live application's evidence within its separate authorization; the owner alone performs personal sign-in and the conditional non-owner check.

## Done when

- [ ] The guide lists intended-platform and artifact compatibility, preconnection local app readiness and `401`, the approved access path, health-port exclusion, fail-closed behavior on loss of that path, and safe operation or replacement as pending live criteria. If safety is unproved or failed, do not connect ChatGPT or accept deployment. There is no operational procedure for these checks.
- [ ] The guide refers to the pending before/after measurements and one observed rollback, and does not substitute any earlier local or synthetic result for them.
- [ ] The guide assigns personal connection and sign-in after the safety gate to the owner, and leaves both Dot seeing Sentinel and the observed ChatGPT protocol revision pending. No fallback or bridge is added or assumed.
- [ ] The guide leaves PS-01 refusal pending unless the owner confirms and personally uses an existing authorized non-owner test account under the owner's control later. It does not assert such an account exists, authorize access or request credentials or account creation. Finishing the guide is not live acceptance.

## Rule-by-rule self-check

| Rule | Docs | Test |
| --- | --- | --- |
| [Ticket scope](#inputs-and-test-seam) and [specification exclusions](../spec.md#L63-L67): append only the pending section. Conditions are not procedures, authorization, a waiver, or acceptance. | [Pending live and owner acceptance](../../../docs/deployment.md#L62-L64) | The pinned 11,753-byte prefix is unchanged, and the append contains conditions and responsibilities only. The guide and this ticket are the only changed files. |
| [Responsibilities](../spec.md#L11-L18) and [Prepare](../task.md#L41-L47): the later operator owns application evidence within separate authorization, after Dot's prior notice. The owner supplies approved inputs out of band and controls access; the implementer does not access the installation or accounts. | [Guide responsibilities](../../../docs/deployment.md#L3-L5) and [pending scope](../../../docs/deployment.md#L62-L64) | The wording keeps documentation, operator evidence, and owner action separate. A missing input, notice, or authorization is not supplied by the guide. No live or account test is in scope. |
| [Approved list](../spec.md#L54-L58) and [installation design](../../../docs/technical-design.md#11-installation): verify the exact approved candidate and intended-platform compatibility. | [Candidate and preconnection readiness](../../../docs/deployment.md#L66) | Manual comparison: a matched artifact for different inputs or platform does not qualify, and compatibility remains pending. |
| [Approved list](../spec.md#L58) and [Prepare](../task.md#L43): effective application readiness, well-formed unauthenticated MCP `401`, and the already approved access path in effect precede opening the private integration. | [Candidate and preconnection readiness](../../../docs/deployment.md#L66) | Text walkthrough: process liveness, local synthetic refusal, or an approval without evidence that the path is in effect does not establish preconnection readiness. |
| [Approved list](../spec.md#L58) and [Prepare](../task.md#L43): the health port stays inaccessible through the private integration. | [Live protection](../../../docs/deployment.md#L67) | Text walkthrough: a local MCP listener's `404` does not demonstrate health-port exclusion through the integration. |
| [Approved list](../spec.md#L58) and [live design](../../../docs/technical-design.md#13-what-has-to-be-proven-live): require fail-closed behavior on loss of the approved path and safety in operation and replacement. If protection fails or is unproved, neither connection nor deployment acceptance proceeds. | [Live protection](../../../docs/deployment.md#L67) | Text walkthrough: path loss, missing proof of safety, and failed protection are distinct from ordinary dependency readiness. Unproved and failed protection both block connection and acceptance. |
| [Ticket 03](03-resource-and-rollback-decision.md#done-when) and [approved list](../spec.md#L59): comparable aggregate and Sentinel-only figures must show budget fit. | [Capacity and rollback](../../../docs/deployment.md#L68) and [resource decision](../../../docs/deployment.md#decide-whether-the-application-fits) | Walkthrough: declarations and missing or incomparable figures do not prove fit; inadequate capacity leaves installation unaccepted. |
| [Ticket 03](03-resource-and-rollback-decision.md#done-when) and [approved list](../spec.md#L59): require one observed Sentinel-only rollback to a verified baseline. | [Capacity and rollback](../../../docs/deployment.md#L68) and [rollback decision](../../../docs/deployment.md#decide-when-rollback-is-within-scope) | Walkthrough: a plan or absent observation cannot pass; an observed return must match the verified baseline. No rollback or measurement ran. |
| [Approved list](../spec.md#L60), [Prepare](../task.md#L44), and [PS-01](../../../docs/prd.md#L143-L150): the owner personally connects in ChatGPT and signs in only after the safety gate. | [Owner connection and sign-in](../../../docs/deployment.md#L69) and [guide responsibilities](../../../docs/deployment.md#L5) | Manual comparison: neither an implementer nor an operator can stand in for the owner, and the guide records no sign-in. |
| [Approved list](../spec.md#L60) and [live design](../../../docs/technical-design.md#L335-L341): Dot seeing Sentinel and the actual ChatGPT revision are separate pending observations. Report mismatches without private account data or a fallback or bridge. | [Owner connection and sign-in](../../../docs/deployment.md#L69) | Text walkthrough: Dot visibility does not establish a revision, and local modern discovery does not show what ChatGPT negotiated. A mismatch is recorded, not silently handled by a substitute. |
| [Q1](../task.md#L45), [approved list](../spec.md#L61), and [PS-01](../../../docs/prd.md#L143-L150): only the owner personally checks refusal after confirming an existing authorized non-owner test account under the owner's control. No account existence, permission, creation or credentials are assumed or requested. | [PS-01 refusal](../../../docs/deployment.md#L70) | Walkthrough: an unconfirmed, unauthorized, or uncontrolled account does not qualify; confirmation alone, an owner sign-in, or a synthetic refusal does not establish real refusal. A missing owner check leaves it pending. |
| [Evidence boundaries](../spec.md#L49-L52) and [Prepare](../task.md#L43-L47): do not credit SNT-10 synthetic HTTP or SNT-11 declarations or stdio as live results. | [Pending scope](../../../docs/deployment.md#L62-L64) and [prior evidence](../../../docs/deployment.md#keep-prior-evidence-separate) | Manual comparison: historical results retain their original scope; no live condition is reported passed or replaced by an example. |
| [Approved documentation seam](#inputs-and-test-seam): reuse link and npm script-name checks and manual comparison; no new tests or access. | [Pending live and owner acceptance](../../../docs/deployment.md#pending-live-and-owner-acceptance) | [Existing documentation checks](../../../tests/integration/documentation.test.ts#L7-L33) passed 77/77. They do not check anchors, guide meaning, or this ticket. Anchor targets and criteria were checked separately against the local sources. |

### Local evidence

- Ticket base: `8de0f79534595b7de57df6b28637f1dcacb3fdc8`; main: `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0`.
- `npm ci --offline --ignore-scripts --no-audit --no-fund --logs-max=0` exited `0` with separate absent user and global configs; 216 packages installed.
- `vitest run tests/integration/documentation.test.ts --reporter=default --no-color` exited `0`: one file, 77 tests passed. `prettier --check docs/deployment.md`, the pinned G1–G3 byte comparison, and Git whitespace checks passed.
- The manual comparison matched all gates in the locally approved list and Prepare. No deployment, live verification, separate product test, account action, measurement or rollback ran. The coordinator owns the integrated gate, both fresh whole-documentation reviews, and ticket resolution.
