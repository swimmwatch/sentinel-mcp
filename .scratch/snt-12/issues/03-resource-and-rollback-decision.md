# 03: Decide whether to retain or roll back the application

**What to build:** An application guide section that lets the later operator document the resource decision and the limits of any Sentinel-only rollback, based on the bounded application evidence.

**Blocked by:** [02](02-local-application-evidence.md), which defines the application verdict and evidence used in the decision.

**Group:** G3.

**Status:** resolved

## Inputs and test seam

- [Specification: stories 8–11, decisions 5–6 and evidence review](../spec.md#L29-L52).
- [Prepare: operating decisions](../task.md#L35-L39); [technical design: provisional budget](../../../docs/technical-design.md#L325-L327); [deployment workflow: scope and rollback](../../../WORKFLOW.md#L206-L214).
- Use the existing [documentation checks](../../../tests/integration/documentation.test.ts#L7-L33) and compare the prose with the specification. Review fit, insufficient capacity, verified previous app, verified absence and unknown baseline as text cases. Do not collect real measurements or execute a rollback.

**Expected changes and ownership:** The documentation implementer owns the resource and rollback decision section of `docs/deployment.md`. The later deployment operator owns the actual Sentinel-only measurements and rollback, not the documentation implementer.

## Done when

- [x] The guide calls for comparable before/after aggregate capacity figures and Sentinel-only usage with units, distinguishes declared ceilings from observations, and leaves installation unaccepted if capacity is inadequate without inspecting or changing other services.
- [x] The later notice identifies the exact candidate, the verified Sentinel baseline or verified absence, and rollback ownership; reports carry only the allowed nonsecret evidence.
- [x] Failed checks or suspected impact lead only to restoring the known Sentinel app baseline, or removing only the candidate app after verified prior absence. An unknown baseline or impact on data, access or shared resources requires an owner decision instead.
- [x] The guide preserves the requirement for one later observed rollback with its outcome; it neither claims that rollback occurred nor introduces a data restore, operational procedure or real evidence capture.

## Rule-by-rule self-check

| Rule | Docs | Test |
| --- | --- | --- |
| [Ticket scope](#inputs-and-test-seam) and [documentation-only decision](../spec.md#L38): append only resource and application rollback decisions; preserve G1/G2 and add no operational procedure, runtime, configuration, dependency or test change. | [Resource evidence and application-only rollback decision](../../../docs/deployment.md#resource-evidence-and-application-only-rollback-decision) | Byte-for-byte comparison with the pinned G1/G2 prefix and staged scope review. |
| [Story 8 and decision 5](../spec.md#L29-L42): compare like-for-like aggregate before/after capacity and Sentinel-only usage with units, without per-service figures or other services' data. | [Decide whether the application fits](../../../docs/deployment.md#decide-whether-the-application-fits), first paragraph | Fit walkthrough compared the scope, units, method and observation conditions; incomparable evidence leaves fit pending. |
| [Provisional budget](../../../docs/technical-design.md#L325-L327) and [decision 5](../spec.md#L42): distinguish declarations and the provisional core budget from actual measurements; inadequate fit leaves installation unaccepted and does not displace a neighboring service. | [Decide whether the application fits](../../../docs/deployment.md#decide-whether-the-application-fits), second paragraph | Adequate measurements would pass only the resource check; inadequate capacity fails it and leaves installation unaccepted. Ceilings alone, missing evidence and mismatched observations do not pass it. |
| [Story 9 and decision 6](../spec.md#L30-L43) and [Prepare](../task.md#L38): distinguish candidate from prior Sentinel state; retain the reviewed prior artifact and a nonsecret state receipt if present, verify absence if not, and do not assume absence from missing evidence. | [Verify the baseline and ownership before any live step](../../../docs/deployment.md#verify-the-baseline-and-ownership-before-any-live-step), first paragraph | Verified-prior, verified-absence and unknown walkthroughs; absence of evidence and a first-installation label do not qualify as verified absence. |
| [Story 10 and decision 6](../spec.md#L31-L43), [Prepare](../task.md#L35-L39) and [deployment workflow](../../../WORKFLOW.md#L206-L214): Dot notifies the owner before any live step, naming the exact candidate and change, verified baseline and rollback; the later operator owns the rollback and receipt. Standing approval does not authorize action here or expand the scope. | [Verify the baseline and ownership before any live step](../../../docs/deployment.md#verify-the-baseline-and-ownership-before-any-live-step), second paragraph | Verified-prior and verified-absence walkthroughs identify Dot as sender of the prior notice, the expected rollback state and the operator as responsible for the result. Unknown stops before a live step. No actual notice was sent. |
| [Story 11 and decision 5](../spec.md#L32-L42), [ticket 02](02-local-application-evidence.md#done-when) and [privacy rules](../../../docs/engineering/logging.md#privacy): record scope, source, expected and observed outcome, status or exit where applicable and scoped verdict; retain only sanitized identifiers, statuses, totals and outcomes. | [Record a bounded result](../../../docs/deployment.md#record-a-bounded-result) and its use for [fit](../../../docs/deployment.md#decide-whether-the-application-fits), [notice](../../../docs/deployment.md#verify-the-baseline-and-ownership-before-any-live-step) and [rollback](../../../docs/deployment.md#decide-when-rollback-is-within-scope) | Text review verified the block reuses the bounded verdict and privacy rules, omits private or raw evidence, and keeps unobserved fit and rollback pending. |
| [Decision 6](../spec.md#L43), [Prepare](../task.md#L38) and [deployment workflow](../../../WORKFLOW.md#L210-L214): a failed check, suspected impact or a problem in another service calls for returning to the verified prior app or removing only the candidate after verified absence, when rollback is permitted. Report suspected impact. If another service shows a problem, ask the owner how to proceed after a permitted Sentinel-only rollback; never inspect or change the other service. | [Decide when rollback is within scope](../../../docs/deployment.md#decide-when-rollback-is-within-scope), first paragraph | Failed check with verified prior state calls for app-only return; suspected impact after verified absence calls for candidate-only removal and a report. An observed problem in another service calls for permitted Sentinel-only rollback and then an owner decision; an unsafe rollback requires asking the owner before any rollback. |
| [Decision 6](../spec.md#L43) and [Prepare](../task.md#L37-L38): unknown baseline or impact on data, access or shared resources stops for the owner. No data backup, migration or restoration. | [Decide when rollback is within scope](../../../docs/deployment.md#decide-when-rollback-is-within-scope), first paragraph | An unknown baseline blocks either branch; even a verified baseline cannot authorize a rollback that touches data, access or shared resources. |
| [Decision 6, evidence review and live acceptance](../spec.md#L43-L59): one later observed rollback must evidence return to the verified baseline or record failure; a plan or fixture cannot satisfy it. | [Decide when rollback is within scope](../../../docs/deployment.md#decide-when-rollback-is-within-scope), second paragraph | Text walkthrough: expected baseline and observed outcome must match for success, a differing outcome fails, and absence of an observation stays pending. No rollback or measurement ran. |
| [Testing decisions](../spec.md#L45-L52): reuse documentation link and script-name checks and a text comparison; no new seam, fixture or test. | [Resource evidence and application-only rollback decision](../../../docs/deployment.md#resource-evidence-and-application-only-rollback-decision) | [Existing documentation checks](../../../tests/integration/documentation.test.ts#L7-L33) passed 77/77; they do not check link anchors or semantics and do not discover this ticket. Cited sections and decisions were read and compared separately. |

### Local evidence

- Fresh ticket worktree from `d96c10d6991127b67f6c614b6194d95fa3df2774`; main pinned at `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0`.
- `npm ci --offline --ignore-scripts --no-audit --no-fund` exited `0` with a clean environment and separate empty user/global configs (216 packages).
- `./node_modules/.bin/vitest run tests/integration/documentation.test.ts --reporter=verbose --no-color` exited `0`: one file, 77 tests passed. The text walkthrough matched fit, inadequate capacity, verified prior app, verified absence, unknown baseline, and data, access and shared-resource stop cases. The 7,723-byte G1/G2 prefix and Git whitespace checks passed.
- Sanitized commands, exits and results are retained in worktree-local QA for SNT-12. No actual measurement, rollback, product or image test, or external access ran. The coordinator owns the integrated gate, both reviews and ticket resolution.

### Review correction evidence

- Against `bbbe1142c614ca95468dfdae19573877fdc0d2e4`, offline `npm ci --offline --ignore-scripts --no-audit --no-fund` exited `0` with separate empty user/global configs (216 packages). The existing documentation suite rerun exited `0` with 77/77 tests passed. The 7,723-byte G1/G2 prefix and Git whitespace checks passed.
- The text walkthrough confirmed that an observed problem in another service calls for a permitted app-only rollback followed by asking the owner how to proceed. Unknown baseline or rollback affecting data, access or shared resources requires asking before any rollback. Suspected impact still calls for reporting without inspecting or changing the other service. No live action ran.

## G3 integration and review

- The first candidate `bbbe1142c614ca95468dfdae19573877fdc0d2e4` and corrected candidate `1597dd91d476e58c262cd076e3fc9d1e7717fbe2` were checked on `task-snt-12`, against main `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0` and the G2 head `d96c10d6991127b67f6c614b6194d95fa3df2774`. The complete 7,723-byte G1/G2 guide prefix remained unchanged.
- On both candidates, the offline required repository gate `npm run check` exited `0`: type, lint and format checks passed, 251 unit/integration tests passed (including 77 documentation checks), and 11 distribution tests passed. Git whitespace and Conventional Commit checks passed. Dependency and workflow files were unchanged, so their conditional checks were not run.
- Standards found one Minor: reporting an observed problem in another service did not explicitly require asking the owner after a permitted Sentinel-only rollback. Spec found no issues. The correction made that escalation explicit without relaxing the prior-baseline or shared-resource stops. Both original reviewers rechecked the exact correction: the Minor is closed and there are no regressions or open findings.
- No actual measurements, rollout, rollback, external access, separate product test or image operation ran. Resource fit and the required observed rollback remain pending, as do the other live and owner-only acceptance criteria.
