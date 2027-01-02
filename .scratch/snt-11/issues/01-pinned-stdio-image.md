# 01: Run the pinned stdio image

**What to build:** An operator can build the current Node 24 core from pinned inputs and use its existing MCP stdio command in the resulting image. This slice is demonstrable without a VPN or an application network.

**Group:** 1
**Blocked by:** None (can start immediately).
**Status:** resolved

## Inputs and test seam

- [Spec: image and stdio contract](../spec.md#L17-L22), [build/runtime decisions and checks](../spec.md#L34-L45).
- [Package entry point and build](../../../package.json#L7-L37), [CLI signal and stdio wiring](../../../src/cli.ts#L5-L28).
- Reuse the [packed-module client and lifecycle cases](../../../tests/e2e/package.test.ts#L77-L107) and the [installed-product check](../../../docs/agents/workflow/commands.md#L92-L120) through the built image's stdio entry point. Run only a Task-owned image/process check with no application network. The package check alone is not image evidence.

## Expected file changes and ownership

- Write only the core image recipe `Dockerfile` and its build context filter `.dockerignore`, plus this ticket's completion evidence. Read the manifests, core source, and package tests; do not change them. No Compose, VPN policy, stand fixture, or shared test changes.

## Done when

- [x] A build records the exact build/runtime image digests and resolves dependencies from the existing lock; the build context excludes local artifacts and credentials.
- [x] The image launches the same Node 24 stdio command as a non-root user; an MCP client sees the same identity and current capabilities with no port publication.
- [x] With synthetic input, stdout stays protocol-only and diagnostics do not echo private input. EOF alone and `SIGTERM` with input open each exit cleanly.
- [x] Record the pinned inputs, expected/actual image-check results and exit status, then stop and remove only the check's owned disposable resources. Production runtime limits and VPN attachment are verified in [03](03-guarded-core-start.md), not inferred from this run.

## Implementation self-check

| Rule | Code | Test or direct check |
| --- | --- | --- |
| Pin Node 24 for build and runtime; use the existing dependency lock with scripts disabled | [Shared Node base and both locked installs](../../../Dockerfile#L1-L14) | Official index and Linux platform manifest verified; staged build exited `0` and ran both `npm ci` commands and `npm run build`. The manifest and lock were unchanged. |
| Build context excludes credentials and local artifacts | [Deny-by-default build context](../../../.dockerignore#L1-L8) | BuildKit admitted the lock and CLI source and excluded synthetic root and nested private-file canaries, generated output, dependencies, and local metadata; exit `0`. No private files were put in either build context. |
| Image supplies the existing Node CLI as non-root, without a listener or port publication | [Final image](../../../Dockerfile#L16-L20) and [existing CLI](../../../src/cli.ts#L5-L28) | Effective UID `1000`, Node `v24.24.0`; live container used `none` networking and no port bindings. The image declares no exposed port. No host files, socket, credentials, or external service were supplied. |
| Preserve MCP identity and existing capability/refusal behavior | [Exec entry point](../../../Dockerfile#L20) and [unchanged command wiring](../../../src/command.ts#L52-L81) | The locked SDK client discovered `sentinel-mcp` `0.0.0` and pinged. The raw modern discovery and list cases confirmed Events, an empty registry, and no tools; `tools/list` returned `-32601`. |
| Keep stdout protocol-only and diagnostics redacted; reject bad input without echoing it | [Direct entry point](../../../Dockerfile#L20), [CLI refusals](../../../src/command.ts#L52-L81) and [connection logging](../../../src/server.ts#L39-L44) | Both lifecycle cases allowed only JSON-RPC responses on stdout and allowlisted stderr fields. The malformed input marker was in neither stream; bad argument and bad setting returned `2` and `1`, with empty stdout and no marker in stderr. |
| Stop cleanly for EOF and for a signal with input open | [Direct entry point](../../../Dockerfile#L20), [CLI signal handling](../../../src/cli.ts#L5-L23) and [server cleanup](../../../src/server.ts#L37-L58) | EOF without signal: exit `0`, `client_disconnected`, then `server.stopped`. `SIGTERM` before ending stdin: exit `0`, `stop_requested`, then `server.stopped`. |
| Only the scoped files change; record and clean the owned image check without claiming guarded runtime or VPN proof | This receipt, the recipe and context filter only; [03](03-guarded-core-start.md) owns guarded runtime | Exact staged diff and archived input hashes checked. Every labeled container and the uniquely tagged local image were removed and their absence verified; no shared resources were removed. Runtime limits and VPN attachment were not tested here. |

## Build and image-check receipt

- Tested the staged product tree `7de917123fbf1275c73ea204605439b64c91e2a9` from Task base `ed9f18739efad7b988d2cd901e7152756573400a`; the build context was exported from that tree. Only this receipt was added afterward. Lock SHA-256: `aac3000f3d06efc52e58fb9eb0821514d4698b29e29f6483dbf3d8d1c7dae460`.
- Build and runtime use `docker.io/library/node:24.24.0-bookworm-slim` at index digest `sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202`. The checked platform, Linux amd64, resolved to `sha256:1e2a191da7ef812346099744c3eabe9206ad21fdde53e9c2f5d2eaa76aeb60e0`. The loaded application image matched the exported manifest `sha256:396779b5f6033bdd8174c93ccddaea2c91de456746b230278d0e9be7bf45df67` and the exporter recorded config `sha256:2054f4fc93982ebac6a78a0401a2be7dc71bd415d1c7450deb85e075b6085cf0`. Registry provenance and lock-resolved build downloads were separate from the application check. Application containers used `--pull never --network none`, with no published ports, supplied mounts, or credentials.
- Checks: missing-recipe baseline exited `1`; pinned build and synthetic context probe each exited `0`. Host `npm run check` exited `0` with 150 unit/integration and 8 distribution tests. On the built image, UID/version, SDK discovery/ping, EOF, and `SIGTERM` cases exited `0`; the two refusals exited with their expected `2` and `1`. The final image-check wrapper exited `0`.
- Failed attempts retained: the initial host install exited `1` because both empty npm config options pointed to the same file; a retry with separate empty files exited `0`. Image wrapper attempt 1 exited `1` before launch because it compared the BuildKit config digest to the loaded manifest ID. Attempt 2 exited `1` after the EOF process exited `0`: the wrapper incorrectly required the request-only protocol-version field in the discovery response metadata. After correcting the wrapper, attempt 3 passed on the same built image without product changes.
- Synthetic checks ran only on Linux amd64. No live endpoint, deployment, production limits, or VPN behavior was checked. The owned containers and image are gone; only sanitized evidence was retained under `.local/qa/snt-11/01/`.

## Group 1 review correction receipt

Tested staged product tree `9a6e4cb56d0302745bf7b26f60eefe92eb14a986` on integration base `9bf00e1c19972fb01c90e4e64087249782a85956`. The final correction adds only this receipt and the receipt in [02](02-synthetic-stand-controls.md) to that tested tree. The Dockerfile, lock and source were unchanged. The Linux amd64 build reused the verified Node 24 index and platform digests recorded above; no forced pull or application download. Both locked installs, source copy and compile used matching BuildKit cache entries. The rebuilt image's loaded manifest is `sha256:4b0037a7b56d1ebfabc377642ce4116542fec86f0ff2191be85f508778d2d0fd` and exporter config is `sha256:878a1e797aff68065a2e7ebe66217d7c998bd70d8d64f161720e5656aa87fc7c`.

| Rule | Code | Test or direct check |
| --- | --- | --- |
| Send only reviewed inputs, including exact source files; exclude local/generated files and credentials | [Exact allowlist](../../../.dockerignore#L1-L15) | An owned `FROM scratch` BuildKit `COPY` exported only the filtered inputs for inspection. The baseline erroneously included the synthetic `src/zz-review-canary.ts` and the input-set assertion exited `1`. The corrected probe exited `0`: all eight sources and the required manifests/configs were present, with no synthetic root or nested canaries, dependencies, generated output, or local metadata. No private file entered either context. |
| Build from the approved pin and existing lock; verify the new image, not just the host package | [Unchanged recipe](../../../Dockerfile#L1-L20) | Exported allowlisted staged inputs byte-compared against Git, then `docker buildx build` exited `0`. The prior digest evidence and wrapper were inspected; the wrapper copy matched its recorded SHA-256. `npm run check` also passed (152 unit/integration, 8 distribution), separately from the image. |
| Preserve effective user, stdio entry point, identity and current capabilities, with no published port or application network | [Runtime user and entry point](../../../Dockerfile#L19-L20) | Rebuilt image: UID `1000`, Node `v24.24.0`, no ports or mounts, network `none`. The locked SDK discovered `sentinel-mcp` `0.0.0` and pinged; raw discovery advertised Events, the registry was empty, and `tools/list` returned `-32601`. |
| EOF and `SIGTERM` with input still open exit cleanly; stdout stays protocol-only and diagnostics are redacted | [Existing CLI lifetime](../../../src/cli.ts#L5-L28) | EOF and `SIGTERM` exited `0` with `client_disconnected` and `stop_requested`, respectively, then `server.stopped`. Stdout carried only the expected JSON-RPC responses. The synthetic marker was absent from both streams and diagnostics used only allowed fields. Invalid argument and setting exited with expected `2` and `1`, with empty stdout. Wrapper exit `0`. |
| Keep the check owned and offline at the app boundary; preserve failures, verify cleanup and do not infer a production guard | Local Docker app wrapper used `--pull never --network none`; [03](03-guarded-core-start.md) owns guarded runtime | First read-only preflight exited `1` because this Buildx version lacks `inspect --format`; text driver verification exited `0`. Six checked containers and the owned tagged image were removed and verified absent; no cache was pruned. No stand, tunnel, deployment or application endpoint was used. |

Sanitized commands, exits, build-input hashes and check receipts were retained and hash-checked under `.local/qa/snt-11/g1-review-fix/`.

## Current-base build context and stdio receipt

Build product tree `fade832fe1ae6c8125d84f871af469b14431b0ce` on Task base `9239eae181d251ea9714f813cb0b74af1f83244a` includes `main` at `1d79d38b90bde444d66f78045da18e0969e44485`. The only product edit is the [three exact allowlist entries](../../../.dockerignore#L11-L13) for the [static HTTP imports](../../../src/command.ts#L11-L12) of the inherited command. The recipe compiles them even for default stdio. No recipe, image pin, package input, HTTP source, app declaration or entry point changed. Earlier receipts are historical.

| Rule | Code or seam | Actual check or limit |
| --- | --- | --- |
| Admit only reviewed build inputs and exclude unrelated files and credentials ([spec](../spec.md#testing-decisions)). | [Deny-by-default exact allowlist](../../../.dockerignore#L1-L18). | BuildKit scratch `COPY` and local export exited `0` on both trees. Exact-set comparison exited `1` on the base, missing just the three required sources. Corrected comparison and byte checks exited `0`: 15 admitted files, synthetic root/nested credentials and source, output, dependency and local metadata canaries excluded. |
| Build from the approved pin and lock; prove the new image's identity, not a parsed reference or host package. | [Pinned recipe and both locked installs](../../../Dockerfile#L1-L20); [03 manifest and input checks](03-guarded-core-start.md#current-base-image-and-reference-verification). | All 17 build inputs matched the Git tree. Cache-first build commands with `--network none`: `1` in 72 s, a locked npm artifact was not cached. Standard approved build: `0` in 13 s including both locked installs, compile and load. Verified Linux amd64 application manifest and separate exporter config; exact repository-qualified local lookup exited `0`. |
| Run the existing stdio command non-root, keep identity and capabilities, protocol-only stdout and redacted stderr, with no ports or app network. | [Image user and entry point](../../../Dockerfile#L19-L20), [default stdio](../../../src/command.ts#L85-L93) and [diagnostic logging](../../../src/server.ts#L37-L55). | Reused the hash-verified original image wrapper on the exact new manifest. Effective UID `1000`, Node `v24.24.0`; locked SDK discovered `sentinel-mcp` `0.0.0` and pinged. Events advertised, empty registry, tools unsupported (`-32601`). No synthetic marker in either stream; bad argument `2` and bad setting `1` with empty stdout. No ports, application network, mounts, supplied credentials or app endpoint. |
| Stop cleanly for EOF and for `SIGTERM` with input open, preserve only scoped proof, and clean owned resources. | [Signal and cleanup](../../../src/cli.ts#L5-L28); [03 image receipt](03-guarded-core-start.md#current-base-image-and-reference-verification). | EOF and `SIGTERM` exited `0` with `client_disconnected` and `stop_requested`, respectively, then `server.stopped`. Wrapper `0`; all six labeled containers removed and absence verified (`0`). One verified owned local image retained; earlier resources untouched. Compose declarations are separate and do not establish active guard or VPN attachment. |

See [03](03-guarded-core-start.md#current-base-image-and-reference-verification) for the input and durable proof pins and [05](05-guarded-operations-guide.md#current-base-image-follow-up) for the checked repository tree. No runtime HTTP check, provider, VPN, application traffic or deployment was run.
