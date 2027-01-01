# 04: Verify Sentinel's guarded configuration

**What to build:** A verifier can repeat Sentinel-owned checks for the declared isolation boundary and guarded start, stop and replacement, while distinguishing verified integration from untested runtime VPN behavior.

**Group:** 3
**Blocked by:** [03, guarded core](03-guarded-core-start.md).
**Status:** ready-for-agent

## Inputs and test seam

- [Spec: expected outcomes and evidence](../spec.md#expected-outcomes-and-actual-status), [exclusions and live limits](../spec.md#out-of-scope).
- [Corrected verification scope](../task.md#prepare-verification-scope-after-owner-correction), [resolved image evidence](01-pinned-stdio-image.md#group-1-review-correction-receipt), [02 checklist](02-synthetic-stand-controls.md), and [required repository checks](../../../WORKFLOW.md#required-checks).
- Reuse the resolved Sentinel configuration and existing no-network stdio/lifecycle boundary. Report a configuration defect to the Task coordinator for correction in 03's file scope; do not weaken the invariant or modify the product configuration here. Do not run a VPN, substitute the old fixture, or perform a network probe.

## Expected file changes and ownership

- Own the bounded check procedure `tests/fixtures/snt-11/guarded-config-check.md` and this ticket's sanitized evidence. Keep per-run output in local QA. Read but do not modify product Compose/policy, the historical stand fixture, image inputs, the ordinary test suite, or the operator guide.

## Done when

- [ ] Check the resolved Sentinel configuration against 02: pinned image, runtime restrictions and limits, no published ports, only the VPN namespace attachment, no direct fallback and only the intended VPN peer exception. Review IPv4, IPv6 and DNS as policy declarations, not observed traffic.
- [ ] Check the missing/unready guard behavior and normal stop/replacement ordering through Sentinel's own declarations and the existing no-network process seam where applicable. Record what was actually observed; an unexercised transition is not a pass.
- [ ] Record expected/actual, revision and exit status for the Sentinel checks, and run and record the required local repository checks. Keep the standard required CI gate for the later PR; do not claim a CI pass before it runs or open a PR in this ticket.
- [ ] Preserve or remove only resources owned by any authorized no-network check, with sanitized evidence. Record real/live VPN, peer/route/network faults, and third-party VPN certification as not run; none is a Sentinel integration test result.
