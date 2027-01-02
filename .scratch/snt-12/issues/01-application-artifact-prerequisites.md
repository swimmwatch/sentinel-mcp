# 01: Identify the application artifact and prerequisites

**What to build:** An application guide section that lets the operator determine whether a candidate is identifiable and meets the documented prerequisites, without inferring readiness on the intended installation.

**Blocked by:** None.

**Group:** G1.

**Status:** ready-for-agent

## Inputs and test seam

- [Specification: solution, stories 1–5 and decisions 1–3](../spec.md#L7-L40).
- [SNT-11 application guide: image identity, declaration and evidence limits](../../../docs/stdio-container.md#L3-L26); [SNT-11 existing evidence seams](../../../docs/engineering/test-traceability.md#L42-L54).
- Review the section against the recorded manifest and declaration checks. Use the existing [documentation link and script-name checks](../../../tests/integration/documentation.test.ts#L7-L33) for the new guide. A text walkthrough with matching provenance and with a tag-only or mismatched reference is sufficient for the documentation decision; do not build, pull or run an image for this ticket.

**Expected changes and ownership:** The documentation implementer creates `docs/deployment.md` and owns its introduction and artifact/prerequisites section. The guide cites the existing evidence; no product, declaration or dependency changes.

## Done when

- [ ] The guide makes clear it covers Sentinel only, distinguishes the operator's work from owner-supplied inputs, and does not establish access to the intended installation.
- [ ] Candidate evidence names the exact reviewed commit, platform, locked inputs, application version and independently matched application manifest. A tag, base or config digest, historical availability, or mismatched inputs cannot qualify the candidate.
- [ ] The guide distinguishes Node 24, the pinned Node 24.24.0 image base and the observed Linux amd64 result from unverified target compatibility, without inventing Docker or Compose minima.
- [ ] The guide states the existing app restrictions and ceilings, default stdio versus explicit HTTP and its setting categories without private values, and ordinary dependency readiness without treating it as protection or adding any alternate exposure or configuration procedure.
