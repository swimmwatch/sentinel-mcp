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
