# 01: Declare the supported Node.js range

**What to build:** A consumer can tell which released Node.js versions the packaged command supports before using its SQLite-backed HTTP mode.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

## Inputs and ownership

- [Specification: runtime decision and evidence](../spec.md#L39-L41), [range acceptance](../spec.md#L50-L54) and [design: SQLite and Node.js](../../../docs/technical-design.md#L55-L57).
- [Package metadata](../../../package.json#L1-L13), [lock root entry](../../../package-lock.json#L7-L44), [offline package harness](../../../tests/helpers/installed-package.ts#L25-L49), and [manifest-based CI selection](../../../docs/engineering/development.md#L45-L59).
- Expected changes: `package.json`, `package-lock.json` (root engines only), and new `tests/e2e/runtime-range.test.ts`. Do not edit the existing HTTP fixtures, runtime code or workflow files. G1 ticket 02 may run in parallel.

## Acceptance criteria

- [ ] The manifest, lock root and actual offline-packed package agree on `>=24.15.0 <25.0.0` without a dependency or toolchain upgrade.
- [ ] At the package boundary, the range rejects a version just below `24.15.0`, accepts the exact minimum and a stable Node 24 input just inside the upper range, and rejects `25.0.0`. Synthetic version comparisons are reported separately from the supported runtime actually used to install the package.
- [ ] Reuse the offline distribution harness on a supported runtime; the packed command can still run its version check. No external runtime download, new range library, registry access or testing against a live installation.
