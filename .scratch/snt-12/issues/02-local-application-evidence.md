# 02: Interpret local application evidence

**What to build:** An application guide section that lets the operator interpret ordinary Sentinel health and access observations for the selected artifact and record a bounded result without implying live acceptance.

**Blocked by:** [01](01-application-artifact-prerequisites.md), which establishes the artifact, application mode and guide.

**Group:** G2.

**Status:** resolved

## Inputs and test seam

- [Specification: stories 6–7 and 11, decisions 4–5 and application behavior checks](../spec.md#L27-L52).
- [SNT-10 installed-package receipt](../../snt-10/task.md#L66-L84) and [existing SNT-10 local health and authorization seams](../../../docs/engineering/test-traceability.md#L24-L40); [diagnostic privacy rules](../../../docs/engineering/logging.md#L38-L47).
- Review the guide's stated outcomes against the existing receipts and use the [documentation checks](../../../tests/integration/documentation.test.ts#L7-L33). Walk through the recorded running and draining outcomes without starting a service or adding a test seam.

**Expected changes and ownership:** The documentation implementer owns the local application health and evidence section of `docs/deployment.md`; leave the artifact section, runtime and external access untouched.

## Done when

- [x] The guide distinguishes separate local MCP and health listeners, liveness `200`, readiness `200` during admission and readiness `503` during drain, without equating any of them to downstream health or protection.
- [x] The guide distinguishes unauthenticated MCP `401`, token-free protected-resource metadata and the absence of the health route on the MCP listener. None is presented as proof of health-port exclusion in the private integration or refusal of a real non-owner account.
- [x] The guide can express an expected and observed result, its source, candidate and scope, status or exit where applicable, and a passed, failed or pending verdict. It says why checks that did not run remain pending and excludes raw logs, payloads, private identifiers and credentials.
- [x] The SNT-10 local synthetic and SNT-11 image/declaration observations are attributed to their own inputs, and neither is promoted to a new or live result.

## Rule-by-rule self-check

| Rule | Docs | Test |
| --- | --- | --- |
| [Decision 1](../spec.md#L38) and ticket scope: append only the local application section; retain G1 and add no executable procedure, runtime, configuration, dependency or test change. | [Local application health and evidence](../../../docs/deployment.md#local-application-health-and-evidence) | Staged scope review and byte-for-byte comparison with the pinned G1 guide prefix. Only the guide append and this self-check are staged. |
| [Story 6 and decision 4](../spec.md#L27-L41): only explicit HTTP has separate local MCP and health listeners; stdio is not HTTP evidence. | [Interpret local HTTP observations](../../../docs/deployment.md#interpret-local-http-observations), first paragraph | Compared with [SNT-10's two actual loopback binds](../../snt-10/task.md#L77) and [SNT-10-01](../../../docs/engineering/test-traceability.md#L30). |
| [Story 6, decision 4 and application seam](../spec.md#L27-L51): `GET /healthz` `200` means running; `GET /readyz` `200` means admitting work. During drain readiness `503` tells the operator admission stopped even while liveness can still be `200`. | [Interpret local HTTP observations](../../../docs/deployment.md#interpret-local-http-observations), first paragraph | Running and drain walkthrough against the [SNT-10 receipt](../../snt-10/task.md#L77-L79) and [SNT-10-07](../../../docs/engineering/test-traceability.md#L36). |
| [Decision 4](../spec.md#L41): local liveness and readiness establish neither downstream health nor protection, the access boundary, database state or event delivery. | [Interpret local HTTP observations](../../../docs/deployment.md#interpret-local-http-observations), first paragraph | Walkthrough: even both running `200` observations carry only local process/admission evidence. [Traceability](../../../docs/engineering/test-traceability.md#L36-L40) identifies the boundary. |
| [Story 7 and decision 4](../spec.md#L28-L41): distinguish unauthenticated MCP `401`, protected-resource metadata without a token and no health route on the MCP listener. | [Interpret local HTTP observations](../../../docs/deployment.md#interpret-local-http-observations), second paragraph | Refusal and metadata walkthrough: [SNT-10](../../snt-10/task.md#L77) recorded `401`, token-free `200` and `404` respectively. [SNT-10-02/03](../../../docs/engineering/test-traceability.md#L31-L32) separate metadata from authorization. |
| [Story 7 and decision 4](../spec.md#L28-L41): neither a local missing route nor synthetic refusal establishes health-port exclusion through the private integration or refusal of a real non-owner account. | [Interpret local HTTP observations](../../../docs/deployment.md#interpret-local-http-observations) and [Record a bounded result](../../../docs/deployment.md#record-a-bounded-result) | Walkthrough: the historical local `404` and wrong-subject `401` leave both distinct live checks pending. [SNT-10 limits](../../snt-10/task.md#L84) confirm no real sign-in or live check. |
| [Story 11 and decision 5](../spec.md#L32-L42): identify candidate revision and artifact where relevant, scope, source, expected and observed result, and status or exit where applicable. | [Record a bounded result](../../../docs/deployment.md#record-a-bounded-result) | Walkthrough: the SNT-10 running-readiness observation has its own installed candidate, scope, source and expected/observed `200`; it does not supply an observation for another candidate. |
| [Decision 5 and evidence review](../spec.md#L42-L52): separate declaration, historical or synthetic observation, and live observation; distinguish passed, failed and pending and explain skipped checks. | [Keep prior evidence separate](../../../docs/deployment.md#keep-prior-evidence-separate) and [Record a bounded result](../../../docs/deployment.md#record-a-bounded-result) | Walkthrough: a matching observation meets its scoped expectation; the recorded SNT-11 wrong-digest render fails independent comparison despite successful parsing; absent matching evidence or an unrun live check is pending, not passed. |
| [Decision 5](../spec.md#L42) and [diagnostic privacy](../../../docs/engineering/logging.md#L38-L47): retain only sanitized identifiers, statuses and outcomes; omit raw logs, errors, payloads, private identifiers and credentials. | [Record a bounded result](../../../docs/deployment.md#record-a-bounded-result), last paragraph | Text review: new guide and ticket retain only public references and bounded outcomes, without copying private inputs or raw output. |
| [SNT-10 receipt](../../snt-10/task.md#L66-L84) and [application behavior checks](../spec.md#L51): the 66/66 installed-package result and synthetic owner discovery/refusal, metadata, health and drain apply only to recorded inputs and scope, not a new or live result. | [Keep prior evidence separate](../../../docs/deployment.md#keep-prior-evidence-separate), SNT-10 bullet | Compared to the installed-package receipt and [seams](../../../docs/engineering/test-traceability.md#snt-10-owner-only-http). No runtime case was repeated. |
| [Artifact and declaration checks](../spec.md#L50): attribute no-network stdio observations to the exact SNT-11 manifest and inputs; keep inert-input model evidence separate from observed runtime restrictions, readiness and service order; neither verifies HTTP or live operation. | [Keep prior evidence separate](../../../docs/deployment.md#keep-prior-evidence-separate), SNT-11 bullet | Compared the [03 image receipt](../../snt-11/issues/03-guarded-core-start.md#current-base-image-and-reference-verification) with the [04 declaration receipt](../../snt-11/issues/04-vpn-failure-proof.md#current-base-offline-verification). No image or model test was repeated. |
| [Testing decisions](../spec.md#L45-L52): reuse the existing link/script-name suite; check behavioral statements by text review against receipts. Add no seam, fixture or test. | [Local application health and evidence](../../../docs/deployment.md#local-application-health-and-evidence) | [Documentation suite](../../../tests/integration/documentation.test.ts#L7-L33): both guide cases passed within 77/77 tests. It checks files and npm script names, not anchors, behavior or this ticket. Read cited receipt sections separately. |

### Local evidence

- Fresh ticket worktree from `fd8694865eaede6ac60cd9f0c33f82a010a8c115`; main pinned at `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0`.
- `npm ci --offline --ignore-scripts --no-audit --no-fund` exited `0` in a clean environment with separate empty user and global configs (216 packages).
- `./node_modules/.bin/vitest run tests/integration/documentation.test.ts --reporter=verbose --no-color` exited `0`: one file, 77 tests passed. The text walkthrough matched the recorded running, drain, refusal and metadata outcomes and kept unrun live checks pending. The pinned G1 prefix and Git whitespace checks passed.
- Sanitized commands, exits and results are retained in worktree-local QA for SNT-12. No service, product retest, image, live or account operation ran. The coordinator owns the integrated gate, both reviews and ticket resolution.

## G2 integration and review

- Tested and reviewed `e6068283be9a1fa3b2ed6c7dabf66b5f264b1012` on `task-snt-12`, against main `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0` and the G1 head `fd8694865eaede6ac60cd9f0c33f82a010a8c115`. The complete 4,142-byte G1 guide prefix was verified unchanged.
- The offline required repository gate `npm run check` exited `0`: type, lint and format checks passed, 251 unit/integration tests passed (including 77 documentation checks), and 11 distribution tests passed. Git whitespace and Conventional Commit checks passed. Dependency and workflow files were unchanged, so their conditional checks were not run.
- Standards: 0 Critical, 0 Major, 0 Minor. The fresh reviewer confirmed scope, privacy, evidence attribution and the documentation check limits. Spec: 0 Critical, 0 Major, 0 Minor. The fresh reviewer confirmed status interpretation, candidate and evidence boundaries, and that live results remain pending. No corrections or review rerun were needed.
- No separate product test, image operation, external probe, account action or deployment ran. The owner-only and live acceptance criteria remain pending.
