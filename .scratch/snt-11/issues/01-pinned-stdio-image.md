# 01: Run the pinned stdio image

**What to build:** An operator can build the current Node 24 core from pinned inputs and use its existing MCP stdio command in the resulting image. This slice is demonstrable without a VPN or an application network.

**Group:** 1
**Blocked by:** None (can start immediately).
**Status:** ready-for-agent

## Inputs and test seam

- [Spec: image and stdio contract](../spec.md#L17-L22), [build/runtime decisions and checks](../spec.md#L34-L45).
- [Package entry point and build](../../../package.json#L7-L37), [CLI signal and stdio wiring](../../../src/cli.ts#L5-L28).
- Reuse the [packed-module client and lifecycle cases](../../../tests/e2e/package.test.ts#L77-L107) and the [installed-product check](../../../docs/agents/workflow/commands.md#L92-L120) through the built image's stdio entry point. Run only a Task-owned image/process check with no application network. The package check alone is not image evidence.

## Expected file changes and ownership

- Write only the core image recipe `Dockerfile` and its build context filter `.dockerignore`, plus this ticket's completion evidence. Read the manifests, core source, and package tests; do not change them. No Compose, VPN policy, stand fixture, or shared test changes.

## Done when

- [ ] A build records the exact build/runtime image digests and resolves dependencies from the existing lock; the build context excludes local artifacts and credentials.
- [ ] The image launches the same Node 24 stdio command as a non-root user; an MCP client sees the same identity and current capabilities with no port publication.
- [ ] With synthetic input, stdout stays protocol-only and diagnostics do not echo private input. EOF alone and `SIGTERM` with input open each exit cleanly.
- [ ] Record the pinned inputs, expected/actual image-check results and exit status, then stop and remove only the check's owned disposable resources. Production runtime limits and VPN attachment are verified in [03](03-guarded-core-start.md), not inferred from this run.
