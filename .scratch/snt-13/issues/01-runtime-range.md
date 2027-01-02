# 01: Declare the supported Node.js range

**What to build:** A consumer can tell which released Node.js versions the packaged command supports before using its SQLite-backed HTTP mode.

**Blocked by:** None (can start immediately).

**Status:** resolved

## Inputs and ownership

- [Specification: runtime decision and evidence](../spec.md#L39-L41), [range acceptance](../spec.md#L50-L54) and [design: SQLite and Node.js](../../../docs/technical-design.md#L55-L57).
- [Package metadata](../../../package.json#L1-L13), [lock root entry](../../../package-lock.json#L7-L44), [offline package harness](../../../tests/helpers/installed-package.ts#L25-L49), and [manifest-based CI selection](../../../docs/engineering/development.md#L45-L59).
- Expected changes: `package.json`, `package-lock.json` (root engines only), and new `tests/e2e/runtime-range.test.ts`. Do not edit the existing HTTP fixtures, runtime code or workflow files. G1 ticket 02 may run in parallel.

## Acceptance criteria

- [x] The manifest, lock root and actual offline-packed package agree on `>=24.15.0 <25.0.0` without a dependency or toolchain upgrade.
- [x] At the package boundary, the range rejects a version just below `24.15.0`, accepts the exact minimum and a stable Node 24 input just inside the upper range, and rejects `25.0.0`. Synthetic version comparisons are reported separately from the supported runtime actually used to install the package.
- [x] Reuse the offline distribution harness on a supported runtime; the packed command can still run its version check. No external runtime download, new range library, registry access or testing against a live installation.

## Focused evidence and self-check

Implementation `75394eb4daf2da84fcb1d0b1e826e85041dd9932`, based on `d3bb1ab3e9bb100fb9fbba75473147bdfa5d9cdf`. Offline install, types, scoped lint, formatting and Git checks passed; the focused distribution suite passed 6/6. Before the change the old declaration and lower-bound comparison failed as expected. Preliminary npm selectors did not express the check; the final suite uses the existing npm query engine. A first formatting failure was corrected and rechecked.

| Rule | Code | Test or observation |
| --- | --- | --- |
| The approved complete Node 24 range is declared in source, lock root and the actual packed module. | [Manifest](../../../package.json#L7-L9) and [lock root](../../../package-lock.json#L41-L43). | [Installed metadata](../../../tests/e2e/runtime-range.test.ts#L46-L53) compares all three independently. |
| Check both bounds; do not present synthetic version strings as executed runtimes. | The packed manifest drives npm's engine selector. | [Four synthetic inputs](../../../tests/e2e/runtime-range.test.ts#L55-L66): `24.14.9` and `25.0.0` fail; `24.15.0` and `24.99.99` pass. |
| Use the real packed command offline on a supported runtime. | [Existing package harness](../../../tests/helpers/installed-package.ts#L25-L49). | [Installed command test](../../../tests/e2e/runtime-range.test.ts#L68-L78) ran on Node `24.22.3`: exit 0, version `0.0.0`, empty diagnostics. |
| Retain dependency and CI ownership. | Only root engine metadata changes; CI still uses the manifest. | Reviewed the exact package/lock diff and unchanged CI selection; no separate hosted CI or dependency test is claimed. |

## Integration and review

The final [G1 receipt](../task.md#g1-runtime-range-and-exclusive-sqlite-ownership) records the verified combined gate. Spec review found the development guide still said Node 24 without the minimum. The guide now agrees with the manifest, and the same reviewer verified the correction. No open finding remains for this ticket.
