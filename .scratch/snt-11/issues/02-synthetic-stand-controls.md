# 02: Validate the synthetic stand and its observers

**What to build:** A verifier can demonstrate that an isolated fixture carries healthy synthetic request and DNS traffic through its tunnel and detects separate control traffic outside it. This proves that later silence is observable, without relying on or making claims about the production core or policy.

**Group:** 1
**Blocked by:** None (can start immediately).
**Status:** ready-for-agent

**Verification:** unverified in Compose and on the synthetic tunnel-side path. Loopback and static checks passed; this ticket remains open pending the owner's suitable local stand and the approved isolated tunnel-side path.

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

## Implementation evidence

- The [stand](../../../tests/fixtures/snt-11/stand/README.md) defines separate inside and outside model controls. The `peer` co-locates the fixed request destination and synthetic resolver. The outside observer has its own directly addressed control and records arrivals independently of the sender. These are synthetic endpoints, not a tunnel, packet capture, or observation of the core or its policy.
- Docker and Compose answered read-only capability queries (`0`). The exact approved Node 24 digest reference failed local `docker image inspect` (`1`). A cached build does not prove a runnable image is present by digest. No separate stand with verified isolation was available. No image was pulled or built, no Docker resources were created, and no host, daemon, or shared network configuration was changed.
- Continue when an owner-supplied suitable local Compose stand can provide disposable, run-scoped dual-stack internal bridges in isolated gateway mode, with the approved Node base image already runnable by digest. That would qualify the synthetic observation controls only. Demonstrating a working tunnel-side path still requires an approved isolated path that carries the synthetic traffic; do not lower that check to this model, a loopback result, or stdio.

| Check | Expected | Actual and exit |
| --- | --- | --- |
| Compose parse and resolved-model assertions | Two labeled internal isolated bridges, correct single attachment per role, no published ports, privilege, or other mounts | Initial parse before the definition exited `1`. Final parse and structural assertions exited `0`; static only. An intermediate assertion incorrectly expected an explicit false field rather than Compose's omitted default; corrected and reran. |
| Loopback IPv4 request, UDP DNS, TCP DNS | Three inside responses and peer observations; no outside observations until the separate outside sender runs; then three outside responses and receiver observations | Passed; the additional independent DNS lookup was observed on the intended side only. |
| Loopback IPv6 request, UDP DNS, TCP DNS | Same observations over IPv6; the lookup still asks for an A record | Passed with the same limits; no claim about AAAA records. |
| Wrong-side and missing controls | Explicit wrong response fails; absent response stays unverified | Fixture probe API returned `1` and `2`, respectively. Invalid CLI invocation exited `2`. Wire smoke command exited `0` (3 tests); the red run exited `1` before the IPv4 bind option and DNS transaction matching were corrected. |
| Compose inside request and name lookup; independent outside direct control | Matching inside and outside observations for each IPv4/IPv6 request and UDP/TCP DNS case | **Unverified**, not started. No probe exit, network observation or healthy tunnel result. |
| Repository checks | Project checks exit `0` | Offline locked tools installed (`0`); `npm run check` exited `0` (152 unit/integration and 8 distribution tests). A focused lint run initially failed (`1`); the full rerun passed. |
| Cleanup and evidence | Stop the owned listeners, release their resources, and retain sanitized receipts | Loopback checks used ephemeral listeners; their tests aborted the listeners and the process exited. No Docker resources, host publications, or background listeners were created by the stand. Local evidence remains under `.local/qa/snt-11/02/`. |

## Ticket self-check

| Rule | Code or procedure | Test or limit |
| --- | --- | --- |
| Keep the product, its policy, images, and ordinary suites out of this ticket (Spec roles and Testing Decisions; Done) | [Fixture scope](../../../tests/fixtures/snt-11/stand/README.md); no product code or suite configuration changes | Reviewed scoped diff; `npm run check` exited `0`. No image or runtime policy claim. |
| Owner provides a suitable local environment when existing authorized access is insufficient (Spec roles; Prepare; Done) | [Start preconditions](../../../tests/fixtures/snt-11/stand/README.md#start-only-in-an-authorized-local-stand) and Compose `pull_policy: never` | Exact local image check exited `1`; no provisioning, installation, new rights, or fallback mechanism. Runtime still pending. |
| Operate only disposable owned synthetic resources, with no external target, credential, port publication, or shared configuration change (Spec inputs; resource rules; Done) | [Compose definition](../../../tests/fixtures/snt-11/stand/compose.yaml) and [fixture preflight](../../../tests/fixtures/snt-11/stand/README.md#start-only-in-an-authorized-local-stand) | Offline resolved model assertions passed; effective isolated-bridge behavior and ownership not exercised. |
| Use the agreed request and DNS seam, without a production listener, proxy, or arbitrary target (Spec Testing Decisions; Prepare) | [Control implementation](../../../tests/fixtures/snt-11/stand/control.mjs): fixed request, resolver question, reply and service aliases | Wire tests exercise the public socket seam, not internal buffers; standard Node DNS client independently checks the synthetic A answer. |
| Healthy request and DNS arrive on the inside side; outside traffic is an independent direct control (Spec healthy and observation controls; Prepare; Done) | [Side roles and observer procedure](../../../tests/fixtures/snt-11/stand/README.md#observe-and-classify) | Inside/outside receiver streams separated on loopback with accepted and wrong-side cases. The actual separate bridges and healthy tunnel behavior are unverified. |
| Include IPv4, IPv6, UDP DNS and TCP DNS; do not claim unexercised coverage (Spec evidence; Prepare; Done) | Family-specific binding and DNS exchanges in [control](../../../tests/fixtures/snt-11/stand/control.mjs) | Both loopback families and both DNS transports passed; Compose matrix not run. |
| Assert the cause and do not treat silence or a broken control as success (Spec evidence; Prepare; test guide) | [Probe case exit classification](../../../tests/fixtures/snt-11/stand/README.md#observe-and-classify) | [Wire test](../../../tests/fixtures/snt-11/stand/control.test.mjs) covers healthy, repeated independent lookup, wrong-side response (`1`), and absent response (`2`). No sleeps or credentials. |
| Keep separate expected/actual, exits, and sanitized observer evidence (Spec evidence; Prepare; Done; test guide) | [Observation instructions](../../../tests/fixtures/snt-11/stand/README.md#observe-and-classify); evidence table above | Fixed role and status lines, no raw payloads in the receipt. No evidence claimed for unstarted cases. |
| Record ownership before starting; stop and remove only confirmed owned resources after preserving evidence (resource rules; Spec evidence; Done) | [Preflight](../../../tests/fixtures/snt-11/stand/README.md#start-only-in-an-authorized-local-stand) and [cleanup](../../../tests/fixtures/snt-11/stand/README.md#stop-and-retain-evidence) | Test listener teardown and process exit confirmed; Docker cleanup not applicable because nothing was created. Worktree evidence stays local until the coordinator retains it under the project workflow. |
| Keep this deterministic functional fixture separate and trace the verification (Prepare; test guide) | [Manual wire check](../../../tests/fixtures/snt-11/stand/README.md#local-wire-smoke-checks), this table, and the fixture model | Explicit input and output comparisons, isolated from the ordinary suite. No shared traceability edits for this ticket. |

## Group 1 review correction receipt

Tested staged product tree `9a6e4cb56d0302745bf7b26f60eefe92eb14a986` on integration base `9bf00e1c19972fb01c90e4e64087249782a85956`. Compose runtime and healthy tunnel observations remain **unverified**. No stand container, bridge or tunnel was created or run. The owner-supplied suitable local stand and approved isolated tunnel-side path remain prerequisites for the outstanding proof; the loopback result does not qualify either.

| Rule | Code or procedure | Test or limit |
| --- | --- | --- |
| Require the exact approved Node 24 reference, already present locally; never build or pull it for this fixture | [Preflight pin comparison](../../../tests/fixtures/snt-11/stand/README.md#start-only-in-an-authorized-local-stand) and [unchanged `pull_policy: never`](../../../tests/fixtures/snt-11/stand/compose.yaml#L1-L4) | The previous regex accepted a well-formed wrong digest. The corrected pin function accepted the exact reference (`0`) and rejected a different digest or tag, a tag without digest, and an absent reference (`1` each). No stand image availability or runtime claim. |
| Create all roles stopped, then verify actual full IDs, both labels, exact role/bridge mapping and attachments before any start | [Create, inventory and ownership gates](../../../tests/fixtures/snt-11/stand/README.md#start-only-in-an-authorized-local-stand) | Both Bash snippets parsed (`0`). Static Compose JSON assertions passed (`0`): four roles with their expected single attachments, two internal isolated dual-stack bridges, the expected labels and commands, no port publication or unexpected mounts, and no build/pull. Actual IDs, live attachments and bridge isolation were not exercised. |
| Use recorded IDs to start only verified objects; a partial failure must preserve run data and stop progression | [Start and observation gates](../../../tests/fixtures/snt-11/stand/README.md#observe-and-classify) | Reviewed the start/readiness/attach/record branches statically. There is no Compose operation that starts by creating or cleaning up a role. No stand start or cleanup commands were executed. |
| Confirm shutdown and remove only verified owned objects; retain any uncertain object after failure | [Exact-ID cleanup](../../../tests/fixtures/snt-11/stand/README.md#stop-and-retain-evidence) | Reviewed partial-create, failed-stop and unknown-attachment branches statically. No Docker fixture resources to clean; no runtime cleanup claim. |
| Release partial listener acquisition without cancelling the caller or releasing its blocker | [Observer startup](../../../tests/fixtures/snt-11/stand/control.mjs#L72-L113) and [loopback bind regression](../../../tests/fixtures/snt-11/stand/control.test.mjs#L76-L110) | The initial test exited `1` when the DNS TCP rebind still returned `EADDRINUSE`. On the correction the original request port conflict remained, the caller stayed active, and both DNS sockets could be rebound before caller teardown. All four wire checks exited `0`, including separate IPv4/IPv6 paths, UDP/TCP DNS and the wrong-side/absent cases. |
| Do not send live traffic or infer tunnel containment from loopback; evidence is sanitized and separate by side | [Classification and limits](../../../tests/fixtures/snt-11/stand/README.md#observe-and-classify) and [wire smoke checks](../../../tests/fixtures/snt-11/stand/README.md#local-wire-smoke-checks) | No external targets, credentials, new rights, or stand runtime. Full repository gate exited `0` (152 unit/integration and 8 distribution tests). Initial focused format and lint checks exited `1` (test layout and missing observer documentation); the corrected focused checks passed. |

Sanitized commands, exits and receipts were retained and hash-checked under `.local/qa/snt-11/g1-review-fix/`.
