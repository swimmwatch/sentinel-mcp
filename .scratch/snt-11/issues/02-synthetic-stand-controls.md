# 02: Validate the synthetic stand and its observers

**What to build:** A verifier can demonstrate that an isolated fixture carries healthy synthetic request and DNS traffic through its tunnel and detects separate control traffic outside it. This proves that later silence is observable, without relying on or making claims about the production core or policy.

**Group:** 1
**Blocked by:** None (can start immediately).
**Status:** ready-for-agent

## Inputs and test seam

- [Spec: roles and inputs](../spec.md#L9-L13), [synthetic local boundary and evidence](../spec.md#L41-L54), [agreed Prepare method](../task.md#L35-L40).
- [Project resource and cleanup rules](../../../AGENTS.md#L49-L54), [test guide on deterministic fixtures](../../../tests/README.md#L25-L32).
- Use only the agreed test-only request/DNS probe and inside/outside observations on Task-owned synthetic components. Fixture controls can run independently of the core image. Tickets 03 and 04 run the probe with the core's effective network identity and restrictions.

## Expected file changes and ownership

- Write the fixture definition `tests/fixtures/snt-11/stand/compose.yaml`, its local control and cleanup instructions `tests/fixtures/snt-11/stand/README.md`, and only necessary synthetic inputs under that same reserved stand directory. Record check evidence in this ticket and the local QA area. No application image, product Compose, policy, outage procedure, or ordinary test-suite changes.

## Done when

- [ ] The fixture uses only its own disposable synthetic peer, resolver, destination, and observations; it needs no real credentials, external targets, published ports, shared configuration changes, or extra rights.
- [ ] A healthy fixture request and name lookup succeed and are observed on the tunnel side.
- [ ] Independent synthetic control traffic makes the outside observer register a direct path; record which of IPv4, IPv6, UDP DNS, and TCP DNS the fixture and observer can exercise. Unexercisable coverage is explicitly unverified.
- [ ] The control run records sanitized expected/actual results, exit status, and separate inside/outside observations; verify shutdown and remove only the fixture's resources. If it cannot run within existing rights, ask for a suitable isolated environment and leave its proof pending.
