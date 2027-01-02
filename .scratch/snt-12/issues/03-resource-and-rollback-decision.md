# 03: Decide whether to retain or roll back the application

**What to build:** An application guide section that lets the later operator document the resource decision and the limits of any Sentinel-only rollback, based on the bounded application evidence.

**Blocked by:** [02](02-local-application-evidence.md), which defines the application verdict and evidence used in the decision.

**Group:** G3.

**Status:** ready-for-agent

## Inputs and test seam

- [Specification: stories 8–11, decisions 5–6 and evidence review](../spec.md#L29-L52).
- [Prepare: operating decisions](../task.md#L35-L39); [technical design: provisional budget](../../../docs/technical-design.md#L325-L327); [deployment workflow: scope and rollback](../../../WORKFLOW.md#L206-L214).
- Use the existing [documentation checks](../../../tests/integration/documentation.test.ts#L7-L33) and compare the prose with the specification. Review fit, insufficient capacity, verified previous app, verified absence and unknown baseline as text cases. Do not collect real measurements or execute a rollback.

**Expected changes and ownership:** The documentation implementer owns the resource and rollback decision section of `docs/deployment.md`. The later deployment operator owns the actual Sentinel-only measurements and rollback, not the documentation implementer.

## Done when

- [ ] The guide calls for comparable before/after aggregate capacity figures and Sentinel-only usage with units, distinguishes declared ceilings from observations, and leaves installation unaccepted if capacity is inadequate without inspecting or changing other services.
- [ ] The later notice identifies the exact candidate, the verified Sentinel baseline or verified absence, and rollback ownership; reports carry only the allowed nonsecret evidence.
- [ ] Failed checks or suspected impact lead only to restoring the known Sentinel app baseline, or removing only the candidate app after verified prior absence. An unknown baseline or impact on data, access or shared resources requires an owner decision instead.
- [ ] The guide preserves the requirement for one later observed rollback with its outcome; it neither claims that rollback occurred nor introduces a data restore, operational procedure or real evidence capture.
