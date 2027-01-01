# 05: Operate the guarded setup from the guide

**What to build:** An operator can follow a single guide to build, start, verify, stop, and replace the guarded stdio setup, then distinguish a demonstrated local result from work reserved for live acceptance.

**Group:** 4
**Blocked by:** [04, repeatable failure proof](04-vpn-failure-proof.md), which consumes the product and fixture from 01–03.
**Status:** ready-for-agent

## Inputs and test seam

- [Spec: operator responsibilities](../spec.md#L9-L13), [operation, evidence and limits](../spec.md#L36-L64).
- [Approved start and stop order](../../../docs/technical-design.md#L318-L327), [separate live acceptance](../../../docs/technical-design.md#L335-L341), [traceability format](../../../docs/engineering/test-traceability.md#L1-L7).
- Read the delivered image, guarded Compose and local fixture procedures from 01–04. Reuse the existing documentation checks for links and script names; cross-check the actual operator procedure against the guarded stdio and synthetic verification evidence. Do not add a third test seam.

## Expected file changes and ownership

- Own `docs/stdio-container.md`, `docs/engineering/test-traceability.md`, and this ticket's evidence. No changes to product configuration, tests, stand assets, the specification, or deployment documentation.

## Done when

- [ ] The guide explains pinned build and how to start the policy before the restricted stdio core, without a listener or a live tunnel client. It explains reverse stop and replacement with dependents stopped until the replacement guard is active.
- [ ] It links the delivered local checks and shows how to read their healthy, failed, and unverified outcomes, plus what to do if a suitable isolated environment is unavailable. It does not disclose private inputs or imply missing cases passed.
- [ ] Traceability links the image/stdio checks, guarded lifecycle, and local networking cases to the specification and their observing procedures, without treating coverage as a pass. The guide and links pass the existing documentation checks.
- [ ] The guide explicitly leaves HTTP and sign-in to SNT-10 and actual tunnel, VPS deployment, live outage acceptance, and production sizing to SNT-12. Its steps apply only to Task-owned resources with existing permissions.
