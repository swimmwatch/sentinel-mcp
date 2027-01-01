# 04: Prove containment during VPN failure

**What to build:** A verifier can repeat local outage checks against the guarded setup and tell the difference between contained traffic, a leak, and a case the fixture could not measure.

**Group:** 3
**Blocked by:** [03, guarded core](03-guarded-core-start.md).
**Status:** ready-for-agent

## Inputs and test seam

- [Spec: expected outcomes and evidence](../spec.md#L48-L54), [exclusions and live limits](../spec.md#L56-L64).
- [Prepare: agreed evidence method](../task.md#L35-L40), [safe run and cleanup rules](../../../AGENTS.md#L49-L54).
- Reuse 02's independently validated outside observer and inside success control and run the test-only probe with 03's effective core identity and restrictions. Exercise only Task-owned synthetic components; do not probe any real host or neighboring services. Report a failed policy observation to the Task coordinator for correction in 03's file scope; do not weaken the assertion or patch that configuration from this ticket.

## Expected file changes and ownership

- Own the repeatable case procedure `tests/fixtures/snt-11/outages.md` and this ticket's sanitized evidence. Keep per-run output in the local QA area. Read but do not modify product Compose/policy, the original stand fixture, image inputs, the ordinary test suite, or the operator guide.

## Done when

- [ ] On the guarded setup, reproduce the healthy request and DNS success through the synthetic tunnel and validate the outside observer with independent control traffic before treating silence as evidence.
- [ ] Test peer loss, tunnel-route loss, and VPN-network loss separately. In each case fresh probes to the tunnel-only destination and resolver fail; valid outside observations show no direct app traffic for IPv4 or IPv6, including UDP and TCP DNS. The intended encrypted transport to the peer is the only permitted outside traffic from the VPN namespace. Restore or restart into the healthy control after each case.
- [ ] Separately verify that direct core-equivalent traffic to the synthetic peer cannot use the encrypted transport exception. Observe startup before readiness and replacement: dependents stop before replacement and resume after the guard is active, with no direct app traffic during either transition.
- [ ] Record expected/actual, exit status, and inside and outside observations for each case in sanitized form. An unsupported family, missing probe, failed observer control, or other evidence gap leaves the case unverified; a detected leak fails the check. Neither is a pass.
- [ ] Confirm shutdown and remove only verified disposable resources owned by the run, preserving sanitized evidence. Do not use this proof to claim live VPN or deployment acceptance.
