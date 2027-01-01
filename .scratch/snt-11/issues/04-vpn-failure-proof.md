# 04: Verify Sentinel's application integration

**What to build:** A verifier can repeat Sentinel-owned checks for the declared isolation boundary, ordinary provider readiness and normal dependency order, while distinguishing application integration from unverified fail-closed behavior and safe deployment.

**Group:** 3
**Blocked by:** [03, restricted core and approved provider interface](03-guarded-core-start.md).
**Status:** ready-for-agent

## Inputs and test seam

- [Spec: expected outcomes and evidence](../spec.md#expected-outcomes-and-actual-status), [exclusions and live limits](../spec.md#out-of-scope).
- [Corrected verification scope](../task.md#prepare-verification-scope-after-owner-correction), [historical image evidence](01-pinned-stdio-image.md#group-1-review-correction-receipt), [clarified 02 checklist](02-synthetic-stand-controls.md), and [required repository checks](../../../WORKFLOW.md#required-checks).
- Reuse the resolved Sentinel configuration, current image evidence from 03 and existing no-network stdio/lifecycle boundary. Report a configuration defect for correction in 03's file scope. Do not change the provider, weaken confidentiality, restart or replace a VPN network, or use the old fixture as substitute evidence.

## Expected file changes and ownership

- Own the bounded check procedure `tests/fixtures/snt-11/guarded-config-check.md` and this ticket's sanitized evidence. Keep per-run output in local QA. Read but do not modify product Compose/policy, the historical stand fixture, image inputs, the ordinary test suite, or the operator guide.

## Done when

- [ ] Check resolved Sentinel declarations against clarified 02: current pinned image, runtime restrictions and limits, no published ports, only the approved VPN namespace and no alternate attachment or app exception. Keep IPv4, IPv6, DNS and the owner's peer exception as confidentiality requirements, not observed traffic results.
- [ ] Check the ordinary provider readiness dependency, missing/unready provider with no fallback, and normal reverse stop through Sentinel's declarations and the existing no-network process seam where observable. A parse-only model or healthy interface is not policy proof. Report live fail-closed behavior and safe replacement as unverified, not as requirements to reproduce here.
- [ ] Record expected/actual, revision and exit status for the Sentinel checks, and run and record the required local repository checks. Keep the standard required CI gate for the later PR; do not claim a CI pass before it runs or open a PR in this ticket.
- [ ] Preserve or remove only resources owned by any authorized no-network check, with sanitized evidence. Record live VPN, peer/route/network faults and safe deployment acceptance as not run here. The SNT-12 gate remains pending even if Sentinel's static and no-network checks pass.
