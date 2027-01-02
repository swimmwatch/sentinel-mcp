# 05: Document the restricted setup

**What to build:** An operator can follow one guide for the pinned stdio image, normal application start and stop with the existing approved provider, and evidence limits. The guide makes clear why ordinary readiness is not a live deployment decision.

**Group:** 4
**Blocked by:** [04, Sentinel application integration verification](04-vpn-failure-proof.md), which consumes the image, checklist and configuration from 01–03.
**Status:** ready-for-agent

## Inputs and test seam

- [Spec: operator responsibilities](../spec.md#solution), [operation and evidence](../spec.md#testing-decisions), [limits](../spec.md#out-of-scope).
- [Approved start and stop order](../../../docs/technical-design.md#L318-L327), [separate live acceptance](../../../docs/technical-design.md#L335-L341), [traceability format](../../../docs/engineering/test-traceability.md#L1-L7).
- Read the delivered image, application declaration and Sentinel verification procedure from 01–04. Reuse existing documentation checks and compare the guide with actual configuration and bounded lifecycle evidence. Do not prescribe a live VPN start or replacement, the retired stand, or a new signal.

## Expected file changes and ownership

- Own `docs/stdio-container.md`, `docs/engineering/test-traceability.md`, and this ticket's evidence. No changes to product configuration, tests, stand assets, the specification, or deployment documentation.

## Done when

- [ ] The guide explains the pinned build and the normal application start and reverse stop relationship with the approved provider, without exposing a listener, copying private provider details, or inventing a new signal. It does not prescribe or certify live replacement.
- [ ] It links the delivered Sentinel checks and distinguishes expected configuration from actual results, failures, and unverified runtime behavior. It does not request the retired stand, disclose private inputs or imply missing cases passed.
- [ ] Traceability links the image/stdio checks, resolved configuration, guarded lifecycle and required repository/CI checks to the specification and their observing procedures, without treating coverage as a pass. The guide and links pass the existing documentation checks.
- [ ] The guide explicitly leaves HTTP and sign-in to SNT-10 and live tunnel, fail-closed verification, safe replacement, deployment and production sizing to SNT-12. Do not declare deployment ready on the strength of ordinary health, static configuration or app stdio. Its steps apply only to Task-owned resources with existing permissions.

## Implementation self-check

| Rule and source | Guide or traceability | Test, review or limit |
| --- | --- | --- |
| [Solution](../spec.md#solution) and [build decisions](../spec.md#implementation-decisions): explain the pinned Node base, lock, input allowlist and exact verified local app manifest, with no tag, build or pull fallback. | [Identify the application image](../../../docs/stdio-container.md#identify-the-application-image) and [story 1 traceability](../../../docs/engineering/test-traceability.md#snt-11-application-container). | Compared with the [recipe](../../../Dockerfile), [allowlist](../../../.dockerignore), [app fragment](../../../compose.yaml) and [verified 03 manifest](03-guarded-core-start.md#current-image-and-ordinary-readiness-verification). Absent or damaged evidence, changed inputs and a distinct manifest block reuse; 04 observes these boundaries, not current local availability. No image operation in 05. |
| [Build decisions](../spec.md#implementation-decisions) and [installation](../../../docs/technical-design.md#L318-L327): preserve stdio, non-root, read-only root, no capabilities, privilege escalation, socket, published ports or alternate attachment, and explicit limits. | [Normal application lifecycle](../../../docs/stdio-container.md#normal-application-lifecycle). | Compared with the [app fragment](../../../compose.yaml) and [02 checklist](02-synthetic-stand-controls.md#sentinel-conformance-checklist-for-0304). The guide describes declarations, not measured Compose restrictions. The [03 receipt](03-guarded-core-start.md#current-image-and-ordinary-readiness-verification) separately observes the process. |
| [Corrected Task](../task.md#owner-correction-2027-01-02-020401-msk), [installation order](../../../docs/technical-design.md#L318-L327) and [testing decisions](../spec.md#testing-decisions): ordinary readiness first, no fallback on missing or unready provider, dependent stops first on normal shutdown; no added attestation or replacement. | [Normal application lifecycle](../../../docs/stdio-container.md#normal-application-lifecycle). | Compared with the required healthy dependency and sole attachment in the [app fragment](../../../compose.yaml#L18-L22), with [04's parser refusals and repeated render](04-vpn-failure-proof.md#group-3-integration-readback). No real readiness, late or unready transition, cancellation or reverse service shutdown is claimed. EOF and `SIGTERM` cover only the image process. |
| [Testing decisions](../spec.md#testing-decisions): distinguish observed, declared, failed and not run; link the actual 01–04 receipts and bounded procedure; do not use the retired stand or infer a pass. | [Evidence and limits](../../../docs/stdio-container.md#evidence-and-limits). | Manually compared linked outcomes and their scope with 01–04. The [04 procedure](../../../tests/fixtures/snt-11/guarded-config-check.md#record-the-result) separates expected and actual outcomes, deliberate refusals, failures and unverified cases. This ticket did not repeat the model, image or product check. |
| [Traceability format](../../../docs/engineering/test-traceability.md#L1-L7) and [required checks](../../../WORKFLOW.md#required-checks): link spec to actual seams and distinguish local checks and hosted CI. | [SNT-11 traceability](../../../docs/engineering/test-traceability.md#snt-11-application-container). | Compared each row with its check or procedure; existing documentation and Markdown tests cover repository paths and npm scripts, not the truth of claims, anchor semantics or hosted CI. Local checks below record executions, not a coverage claim. |
| [Exclusions](../spec.md#out-of-scope) and [live acceptance](../../../docs/technical-design.md#L335-L341): only Task-owned resources with existing permissions; no private data, executable deployment or provider operations, or live readiness claim. | [Scope](../../../docs/stdio-container.md) and [Evidence and limits](../../../docs/stdio-container.md#evidence-and-limits). | Manual scoped diff and evidence review. HTTP and sign-in remain SNT-10; live tunnel, fail-closed behavior, replacement, sizing and safe deployment remain unverified in SNT-12. No runtime, provider or private input was required for the document checks. |

## Documentation check receipt

- Tested staged tree `f24f68b2397cde140a049f37573e49f6123af95e` on Task base `3286f571e29dd62b4a3203f988d5d80a64e099d3`, containing `main` at `8c85033924ce5923e2a37439d02c478fdf17680d`. Only this receipt changed after the check. No declaration, image input, source, test or workflow changed.
- Expected exit `0` for each successful check. With Node `v24.22.3` and npm `11.19.1`, `npm ci --offline --ignore-scripts --no-audit --no-fund` exited `0`. The initial focused Prettier check exited `1` for the new traceability table layout; formatting and the focused rerun each exited `0`. The existing documentation and Markdown suites exited `0` (76 tests); offline `npm run check` exited `0` (189 unit/integration and 8 distribution tests). The checked tree's staged Git whitespace check exited `0`.
- No separate product check for this documentation-only change. No model render, image lookup, build or run, provider or service check, traffic or deployment. Conditional security and workflow checks did not apply; the upstream-dependent repository scan was not run offline. Required hosted CI remains pending and distinct from the local gate.
- Sanitized commands, outcomes and logs including the initial format failure were copied to durable Task QA and verified by SHA-256. The check job was collected; generated dependencies, compiled output, and temporary check files were removed and verified absent. No app, provider or shared resources were modified.
