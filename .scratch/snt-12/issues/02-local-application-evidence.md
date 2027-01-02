# 02: Interpret local application evidence

**What to build:** An application guide section that lets the operator interpret ordinary Sentinel health and access observations for the selected artifact and record a bounded result without implying live acceptance.

**Blocked by:** [01](01-application-artifact-prerequisites.md), which establishes the artifact, application mode and guide.

**Group:** G2.

**Status:** ready-for-agent

## Inputs and test seam

- [Specification: stories 6–7 and 11, decisions 4–5 and application behavior checks](../spec.md#L27-L52).
- [SNT-10 installed-package receipt](../../snt-10/task.md#L66-L84) and [existing SNT-10 local health and authorization seams](../../../docs/engineering/test-traceability.md#L24-L40); [diagnostic privacy rules](../../../docs/engineering/logging.md#L38-L47).
- Review the guide's stated outcomes against the existing receipts and use the [documentation checks](../../../tests/integration/documentation.test.ts#L7-L33). Walk through the recorded running and draining outcomes without starting a service or adding a test seam.

**Expected changes and ownership:** The documentation implementer owns the local application health and evidence section of `docs/deployment.md`; leave the artifact section, runtime and external access untouched.

## Done when

- [ ] The guide distinguishes separate local MCP and health listeners, liveness `200`, readiness `200` during admission and readiness `503` during drain, without equating any of them to downstream health or protection.
- [ ] The guide distinguishes unauthenticated MCP `401`, token-free protected-resource metadata and the absence of the health route on the MCP listener. None is presented as proof of health-port exclusion in the private integration or refusal of a real non-owner account.
- [ ] The guide can express an expected and observed result, its source, candidate and scope, status or exit where applicable, and a passed, failed or pending verdict. It says why checks that did not run remain pending and excludes raw logs, payloads, private identifiers and credentials.
- [ ] The SNT-10 local synthetic and SNT-11 image/declaration observations are attributed to their own inputs, and neither is promoted to a new or live result.
