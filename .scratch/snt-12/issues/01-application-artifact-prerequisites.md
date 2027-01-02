# 01: Identify the application artifact and prerequisites

**What to build:** An application guide section that lets the operator determine whether a candidate is identifiable and meets the documented prerequisites, without inferring readiness on the intended installation.

**Blocked by:** None.

**Group:** G1.

**Status:** resolved

## Inputs and test seam

- [Specification: solution, stories 1–5 and decisions 1–3](../spec.md#L7-L40).
- [SNT-11 application guide: image identity, declaration and evidence limits](../../../docs/stdio-container.md#L3-L26); [SNT-11 existing evidence seams](../../../docs/engineering/test-traceability.md#L42-L54).
- Review the section against the recorded manifest and declaration checks. Use the existing [documentation link and script-name checks](../../../tests/integration/documentation.test.ts#L7-L33) for the new guide. A text walkthrough with matching provenance and with a tag-only or mismatched reference is sufficient for the documentation decision; do not build, pull or run an image for this ticket.

**Expected changes and ownership:** The documentation implementer creates `docs/deployment.md` and owns its introduction and artifact/prerequisites section. The guide cites the existing evidence; no product, declaration or dependency changes.

## Done when

- [x] The guide makes clear it covers Sentinel only, distinguishes the operator's work from owner-supplied inputs, and does not establish access to the intended installation.
- [x] Candidate evidence names the exact reviewed commit, platform, locked inputs, application version and independently matched application manifest. A tag, base or config digest, historical availability, or mismatched inputs cannot qualify the candidate.
- [x] The guide distinguishes Node 24, the pinned Node 24.24.0 image base and the observed Linux amd64 result from unverified target compatibility, without inventing Docker or Compose minima.
- [x] The guide states the existing app restrictions and ceilings, default stdio versus explicit HTTP and its setting categories without private values, and ordinary dependency readiness without treating it as protection or adding any alternate exposure or configuration procedure.

## Rule-by-rule self-check

| Rule | Docs | Test |
| --- | --- | --- |
| [Solution and story 1](../spec.md#L7-L22): cover Sentinel only; separate the operator and owner responsibilities without assuming access or accepting a live installation. | [Introduction](../../../docs/deployment.md#sentinel-mcp-deployment) | Text walkthrough: owner supplies inputs and controls access; the operator's candidate and rollback duties do not establish access or validate infrastructure. |
| [Decision 1](../spec.md#L38): change only documentation; consume the existing interfaces and add no alternative procedure or mechanism. | [Introduction and prerequisites](../../../docs/deployment.md) | Staged scope review: guide and this self-check only; no code, configuration, dependency or test change. |
| [Story 2](../spec.md#L23) and [decision 2](../spec.md#L39): bind an exact commit, platform, locked inputs and app version to an independently matched application manifest. | [Artifact and provenance](../../../docs/deployment.md#artifact-and-provenance), steps 1–2 | Text walkthrough: matching candidate qualifies for identification only. Read against the recorded [03 manifest and input comparison](../../snt-11/issues/03-guarded-core-start.md#current-base-image-and-reference-verification). |
| [Decision 2](../spec.md#L39) and [SNT-11 guide](../../../docs/stdio-container.md#identify-the-application-image): refuse substitutes, stale availability, missing or mismatched evidence, and a merely parsed reference. | [Artifact and provenance](../../../docs/deployment.md#artifact-and-provenance), steps 2–3 | Text walkthrough: tag-only, base/config digest, prior receipt alone and a well-formed mismatched pin do not qualify. Read against the [04 offline comparison](../../snt-11/issues/04-vpn-failure-proof.md#current-base-offline-verification). |
| [Story 3](../spec.md#L24) and [decision 2](../spec.md#L39): distinguish Node 24, the pinned Node 24.24.0 base and Linux amd64 evidence; invent no Docker or Compose minima and leave unknown target compatibility unverified. | [Artifact and provenance](../../../docs/deployment.md#artifact-and-provenance), step 3 and evidence paragraph | Compared the text to the [package](../../../package.json#L7-L9), [recipe](../../../Dockerfile) and recorded 03/04 results. Matching identity alone does not establish target readiness. |
| [Story 4](../spec.md#L25) and [decision 3](../spec.md#L40): preserve non-root, read-only root, dropped capabilities, no new privileges, socket or published ports and the declared 256 MiB / 0.5 CPU / 64-process ceilings. | [Application prerequisites](../../../docs/deployment.md#application-prerequisites), first bullet | Read against the [declaration](../../../compose.yaml#L9-L18) and 04 model receipt. No measurements claimed. |
| [Decision 3](../spec.md#L40): require ordinary readiness of only the approved dependency; no substitute, fallback, exposure or claim of protection. | [Application prerequisites](../../../docs/deployment.md#application-prerequisites), second bullet | Text walkthrough: missing or unready has no alternate start; healthy is not proof of protection. Read against the [required edge](../../../compose.yaml#L19-L22) and 04 model receipt. |
| [Story 5](../spec.md#L26) and [decision 3](../spec.md#L40): distinguish stdio from explicit HTTP and list only the existing setting categories without private values. | [Application prerequisites](../../../docs/deployment.md#application-prerequisites), third bullet | Read against [command help](../../../src/command.ts#L29-L47) and the [fragment](../../../compose.yaml#L4-L8); stdio does not validate HTTP. No listener check. |
| [SNT-11 evidence limits and test seam](../../../docs/engineering/test-traceability.md#snt-11-application-container): cite prior observations as prior; use existing checks for links and script names only. | [Artifact and provenance](../../../docs/deployment.md#artifact-and-provenance), evidence paragraph and guide links | Existing [documentation suite](../../../tests/integration/documentation.test.ts#L7-L33): both new-guide cases passed within 77/77 tests. No new test or image action. |

### Local evidence

- Fresh branch from `088dc58f7ed01eb8090dfeb96e6e3adf6d69c0d0`; main pin `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0`. Only the guide and this ticket changed.
- `npm ci --offline --ignore-scripts --no-audit --no-fund`: first attempt exited `1` before installation because npm rejected identical user and global config paths; retry with distinct paths exited `0` (216 packages).
- `./node_modules/.bin/vitest run tests/integration/documentation.test.ts --no-color` exited `0` with verbose output and again after wording clarifications with the default reporter: 1 file, 77 tests passed on each run. The text walkthrough accepted matching provenance for identity only and rejected tag-only or mismatched evidence; it left target compatibility and readiness unverified.
- Sanitized commands and outcomes are retained in worktree-local QA for SNT-12. The ticket-local run did not exercise an image, Compose render, provider, HTTP, account or live check. The coordinator owns integrated checks, both reviews and ticket resolution.

## G1 integration and review

- Tested and reviewed `06e507beb3f9f1b085cbff62905a9627f4583d46` on `task-snt-12`, against main `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0` and the approved division at `088dc58f7ed01eb8090dfeb96e6e3adf6d69c0d0`.
- The offline required repository gate `npm run check` exited `0`: type, lint and format checks passed, 251 unit/integration tests passed (including 77 documentation checks), and 11 distribution tests passed. Git whitespace and Conventional Commit checks passed. The guide did not change after those checks. Dependency and workflow files were unchanged, so their conditional checks were not run.
- Standards: 0 Critical, 0 Major, 0 Minor. The fresh reviewer confirmed scope, privacy, evidence attribution and the documentation check limits. Spec: 0 Critical, 0 Major, 0 Minor. The fresh reviewer confirmed the exact artifact and setting categories, the application restrictions, and no implication of live readiness. No corrections or review rerun were needed.
- No app image rebuild, external test, live access, account operation or deployment took place. Ordinary readiness is not proof of protection. The owner-only and live acceptance criteria remain pending.
