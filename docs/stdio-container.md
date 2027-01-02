# Sentinel MCP stdio container

This guide covers the Sentinel application only, on Task-owned resources with existing permissions. The [Compose fragment](../compose.yaml) does not supply or configure a provider or define a deployment.

## Identify the application image

The [Dockerfile](../Dockerfile) uses the same digest-pinned Node.js 24 base for build and runtime. It builds with the [dependency lock](../package-lock.json) and installs only locked production dependencies for the final image. The [build context allowlist](../.dockerignore) limits the inputs to the files needed for the build.

Match the approved build revision and inputs to the [verified local application manifest](../.scratch/snt-11/issues/03-guarded-core-start.md#current-image-and-ordinary-readiness-verification). The fragment requires that exact application manifest digest, expressed as 64 lowercase hexadecimal characters without the `sha256:` prefix. A tag, the Node base digest, an image config digest, and the historical 01 image are not substitutes. There is no build or pull fallback. If the exact local image or matching evidence is unavailable, do not proceed. A resolved model alone confirms neither image identity nor current availability.

## Normal application lifecycle

The fragment retains the image's existing MCP stdio entry point, with stdin open and no TTY. Stdout carries only protocol messages; sanitized diagnostics use stderr. It declares a non-root user, a read-only root filesystem, all capabilities dropped, and no new privileges, Docker socket or published ports. The declared limits are 256 MiB of memory, half a CPU and 64 processes. These are not production sizing results.

The approved provider owns the shared network namespace. The core declares only that attachment, with no alternate network or resolver override. In normal startup the provider comes first: the core depends on its existing ordinary interface readiness. If the provider is missing or unready, the app has no alternate start path. Normal shutdown reverses that order: the core stops before the provider. These are the app's declared dependencies, not live start or stop observations. Ordinary readiness is not an attestation of active protection; there is no second signal or live replacement procedure here.

## Evidence and limits

- **Observed image process:** [01](../.scratch/snt-11/issues/01-pinned-stdio-image.md#group-1-review-correction-receipt) records the historical image check. [03](../.scratch/snt-11/issues/03-guarded-core-start.md#current-image-and-ordinary-readiness-verification) records the verified later manifest and its no-network process observation: non-root execution, MCP identity and capabilities, protocol-only stdout, sanitized diagnostics, and clean exit on EOF and on `SIGTERM` with input still open. Its failed offline build attempt is recorded separately.
- **Static application declarations:** [02](../.scratch/snt-11/issues/02-synthetic-stand-controls.md#sentinel-conformance-checklist-for-0304) defines the checklist. In [04](../.scratch/snt-11/issues/04-vpn-failure-proof.md#group-3-integration-readback) the [bounded offline procedure](../tests/fixtures/snt-11/guarded-config-check.md) matched the evidence and resolved app model with inert input. The parser refused missing or wrong owner and missing or empty digest as expected. A well-formed wrong digest parsed but failed the exact comparison. 04 reused 03's process evidence without repeating the image check. The model establishes no effective runtime limits, real provider compatibility, or actual readiness and service shutdown.
- **Repository gate:** The [04 receipt](../.scratch/snt-11/issues/04-vpn-failure-proof.md#group-3-integration-readback) records the local check on its tested revision. The [test traceability](engineering/test-traceability.md#snt-11-application-container) describes coverage, not results. Hosted `required` CI is separate and remains pending in these receipts.

No live containment was observed. Direct application traffic and name resolution must not escape, including IPv4, IPv6 and DNS; the off-tunnel encrypted peer exception belongs to the provider only. HTTP and sign-in are for SNT-10. The live tunnel, fail-closed verification, safe replacement, production sizing and safe deployment decision belong to SNT-12 and remain unverified. Do not treat ordinary readiness, a static match or successful stdio as deployment approval.
