# Sentinel MCP deployment

This guide covers the Sentinel MCP application only. It does not configure or validate the surrounding infrastructure, establish access to the intended installation, or accept a live deployment.

The operator identifies the candidate and the prior Sentinel state, limits changes and evidence to Sentinel and permitted aggregate capacity, and owns any Sentinel-only rollback and its receipt. Dot tells the owner the exact change and its rollback before any live step. The owner supplies the approved installation inputs out of band and controls access. Only the owner connects the integration in ChatGPT and signs in, after the live safety gate is satisfied. Do not record installation-specific values in the guide or its public evidence.

## Application artifact and prerequisites

### Artifact and provenance

1. Record the exact reviewed source commit, intended platform, locked build inputs and application version. Tie the [package version](../package.json) to that commit. Identify the [recipe](../Dockerfile) and its digest-pinned base for the selected platform; use only the [allowed build context](../.dockerignore) and [locked dependencies](../package-lock.json). An unchanged version does not identify a build.
2. Independently match the exact application manifest available to the installation to the reviewed evidence for that commit, platform and inputs. Compare the full selected reference (`sentinel-mcp@sha256:<manifest-hex>`) with that independently verified application manifest. A tag, a base-image digest, an image config digest, or a reference from mismatched inputs cannot qualify the candidate. A prior receipt does not establish current availability.
3. If using the [application fragment](../compose.yaml), the exact verified image must already be available locally where the fragment will run. `SENTINEL_IMAGE_DIGEST` takes the 64 lowercase hexadecimal characters of the verified application manifest digest, without the `sha256:` prefix. The fragment requires that input and has no default, build or pull fallback. A successful Compose render proves neither a manifest match nor current availability; compare the resolved full reference independently. If the artifact or required target compatibility cannot be established, leave installation readiness unverified.

The project toolchain requires Node.js 24; the recipe pins Node.js 24.24.0 by digest for build and runtime and uses locked dependencies. The [SNT-11 manifest and process receipt](../.scratch/snt-11/issues/03-guarded-core-start.md#current-base-image-and-reference-verification) records a Linux amd64 observation for its exact inputs, not evidence for a new candidate or target. The [offline declaration receipt](../.scratch/snt-11/issues/04-vpn-failure-proof.md#current-base-offline-verification) separately checks the resolved model with inert input. Neither establishes Docker or Compose minimum versions, compatibility on the intended installation, or actual dependency readiness there.

### Application prerequisites

- Preserve the fragment's non-root user, read-only root filesystem, all capabilities dropped, and no new privileges, Docker socket or published ports. The declared ceilings are 256 MiB of memory, half a CPU and 64 processes. These are declarations, not measurements or sizing results.
- The application joins only the existing approved provider's namespace and requires the provider's ordinary interface readiness before starting. If the dependency is missing or unready, there is no alternate start path. Readiness is not proof of protection, and the dependency is not permission to change it. The fragment provides no alternate attachment, resolver override or exposure.
- The fragment leaves the image in default stdio mode; it is not a complete HTTP installation. HTTP is an explicit choice (`--http`). The [existing command settings](../src/command.ts#L29-L47) cover distinct loopback listeners for MCP and health, request `Host` and `Origin` allowlists, the resource identifier, trusted issuer and signing-key source, required scope and exact owner subject. A stdio result does not verify HTTP.

## Local application health and evidence

### Interpret local HTTP observations

Explicit HTTP mode serves MCP and health on separate local listeners. On the health listener, `GET /healthz` returning `200` means the process is running. `GET /readyz` returning `200` means the app is admitting work; during drain it returns `503` because the app no longer admits work, even while liveness can still return `200`. Neither response establishes downstream health, protection, the state of the access boundary or database, or event delivery.

A well-formed unauthenticated MCP request receives `401`. Protected-resource metadata is readable without a token; metadata access does not grant MCP access. The MCP listener does not serve the health route. These results establish neither that the health port is inaccessible through the private integration nor that a real non-owner account is refused.

### Keep prior evidence separate

- **SNT-10 — installed package, local synthetic authorization.** The [66/66 receipt](../.scratch/snt-10/task.md#functional-check) applies to its recorded build and test inputs. On owned loopback listeners, the synthetic owner obtained MCP identity, missing authorization and a wrong synthetic subject received `401`, protected-resource metadata returned `200` without a token, and the health route on the MCP listener returned `404`. The receipt recorded liveness and readiness at `200` while running, then readiness at `503` with liveness still at `200` during drain. This is not a real sign-in, a live access or protection check, or a new candidate result.
- **SNT-11 — exact image process and static declarations.** The [no-network stdio receipt](../.scratch/snt-11/issues/03-guarded-core-start.md#current-base-image-and-reference-verification) applies to its exact Linux amd64 manifest and build inputs. It records non-root execution, MCP identity and capabilities, protocol-only stdout, sanitized diagnostics and exit `0` on EOF and on `SIGTERM` with input still open. The [offline declaration receipt](../.scratch/snt-11/issues/04-vpn-failure-proof.md#current-base-offline-verification) compared the resolved application model with inert inputs and reused the matching process evidence without rerunning the image. The model records declared settings and order, not effective runtime restrictions or actual readiness and service order. Neither receipt verifies HTTP, the intended installation or live protection.

### Record a bounded result

For each check, identify the exact candidate revision and artifact where relevant, the scope, the evidence source, the expected result and the observed result with its status or exit code where applicable. Distinguish a declaration, a historical or synthetic observation, and a live observation. Mark the check **passed** only when matching evidence meets the expectation within that scope, **failed** when the observed result does not, and **pending** when the check did not run or applicable evidence is missing. For pending checks, say what was not observed and why. For example, a local `404` does not replace a private-integration health-port exclusion check, and a synthetic `401` does not replace a real non-owner refusal check. Both live checks remain pending here because they did not run.

Keep only sanitized identifiers, statuses and outcomes under the [diagnostic privacy rules](engineering/logging.md#privacy). Omit raw logs, errors and payloads, private names, paths and addresses, account identifiers, access values and credentials. This guide reports no new product or live result.

## Resource evidence and application-only rollback decision

### Decide whether the application fits

The later deployment operator records comparable before-and-after aggregate capacity, usage and remaining headroom for CPU and memory, alongside before-and-after usage attributable only to Sentinel. Use the same measurement scope, units, summary method, and comparable load and observation windows. Report memory in MiB, CPU in equivalent cores, and Sentinel process use as a count. If prior Sentinel absence is verified, record it as such rather than presenting it as a usage measurement. Retain only sanitized aggregates and Sentinel-only figures; do not collect per-service figures for neighbors or inspect their data.

Evaluate the observed Sentinel use and remaining aggregate capacity against the [provisional core budget](technical-design.md#11-installation). The declared ceilings of 256 MiB, half a CPU and 64 processes are context, not observed use or evidence of fit. Apply the [bounded result rules](#record-a-bounded-result) to the resource decision. Comparable observations that show the budget fits can pass only the resource check, not accept the installation. If the measured budget does not fit, report the failure and leave installation unaccepted; do not make room by changing other services. Missing or incomparable evidence leaves fit pending. Actual measurements and the fit verdict remain pending here because no live observations were made.

### Verify the baseline and ownership before any live step

In the later gated deployment, the operator distinguishes the exact candidate (reviewed source revision and application manifest for the intended platform) from the prior Sentinel app state. For a **verified prior app**, retain its reviewed artifact and a nonsecret receipt identifying its prior version, revision and Sentinel application state. Record **verified prior absence** only when evidence establishes there was no Sentinel app. Missing, stale or conflicting evidence leaves the baseline **unknown**; a first-installation label does not prove absence.

Before any live step, Dot tells the owner the exact candidate and change, the verified prior app or verified absence, what a Sentinel-only rollback would return to, and that the deployment operator owns the rollback and its receipt. If the baseline is unknown, report that and stop for the owner instead of treating it as absence. The notice and receipts follow the same [evidence and privacy rules](#record-a-bounded-result); none includes access values or private configuration. Standing approval for routine Sentinel-only deployment is not authority to act in this documentation step or make decisions on data, security, access, shared resources, expenditure, new dependencies or services, isolation, or public contracts.

### Decide when rollback is within scope

If the baseline is unknown, or rollback would affect data, access or shared resources, stop and ask the owner before any rollback. Otherwise, after a failed check, suspected Sentinel impact or an observed problem in another service, the operator rolls back only the Sentinel application to the verified prior app state, or removes only the candidate app if prior absence was verified. Report suspected impact to the owner. If another service shows a problem, ask the owner how to proceed after the permitted Sentinel-only rollback. Do not inspect or change the other service. Data backup, migration and restoration are outside application rollback.

Acceptance still requires one later **observed** Sentinel-only rollback. The operator's sanitized receipt identifies the candidate, the verified baseline, the rollback scope, the expected state, the actual outcome and the status or exit code where applicable. Confirm the observed return to the verified baseline, whether that is the prior app or prior absence, or report failure if the outcome differs. A plan or an unobserved outcome is not a pass. Rollback remains pending here because none was executed or observed.
