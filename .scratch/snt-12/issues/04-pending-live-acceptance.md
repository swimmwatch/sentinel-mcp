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
