# 05: Operate the guarded setup from the guide

**What to build:** An operator can follow a single guide to build, start, verify, stop, and replace the guarded stdio setup, then distinguish a demonstrated local result from work reserved for live acceptance.

**Group:** 4
**Blocked by:** [04, Sentinel guarded-configuration verification](04-vpn-failure-proof.md), which consumes the image, checklist and configuration from 01–03.
**Status:** ready-for-agent

## Inputs and test seam

- [Spec: operator responsibilities](../spec.md#solution), [operation and evidence](../spec.md#testing-decisions), [limits](../spec.md#out-of-scope).
- [Approved start and stop order](../../../docs/technical-design.md#L318-L327), [separate live acceptance](../../../docs/technical-design.md#L335-L341), [traceability format](../../../docs/engineering/test-traceability.md#L1-L7).
- Read the delivered image, guarded Compose and Sentinel verification procedure from 01–04. Reuse existing documentation checks and compare the guide with the actual configuration and bounded lifecycle evidence. Do not prescribe or run the retired fixture or add a new evidence seam.

## Expected file changes and ownership

- Own `docs/stdio-container.md`, `docs/engineering/test-traceability.md`, and this ticket's evidence. No changes to product configuration, tests, stand assets, the specification, or deployment documentation.

## Done when

- [ ] The guide explains pinned build and how to start the policy before the restricted stdio core, without a listener or a live tunnel client. It explains reverse stop and replacement with dependents stopped until the replacement guard is active.
- [ ] It links the delivered Sentinel checks and distinguishes expected configuration from actual results, failures, and unverified runtime behavior. It does not request the retired stand, disclose private inputs or imply missing cases passed.
- [ ] Traceability links the image/stdio checks, resolved configuration, guarded lifecycle and required repository/CI checks to the specification and their observing procedures, without treating coverage as a pass. The guide and links pass the existing documentation checks.
- [ ] The guide explicitly leaves HTTP and sign-in to SNT-10 and actual tunnel, VPS deployment, live outage acceptance, and production sizing to SNT-12. Its steps apply only to Task-owned resources with existing permissions.
