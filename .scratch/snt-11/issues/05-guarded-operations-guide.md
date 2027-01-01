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
