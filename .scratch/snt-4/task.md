# Update development tools

**Issue:** [SNT-4](https://github.com/swimmwatch/sentinel-mcp/issues/4)
**Status:** resolved
**Mode:** automatic

The owner ordered the trial and confirmed automatic mode on 2026-12-31 at 15:09:45 MSK. This is a small Task on the short route.

## Approved models and reasoning

| Role | Model | Effort | Verification |
| --- | --- | --- | --- |
| Ordinary | `openai-codex/gpt-6.2-sol` | `high` | Confirmed for the native claim; `lastUsed` and `next` confirmed for facts and implementation |
| Complex | `openai-codex/gpt-6.2-sol` | `xhigh` | Approved, not applied in this step |
| Implementer | `openai-codex/gpt-6.2-sol` | `high` | Catalog verified; effort requested only |
| Reviewer | `openai-codex/gpt-6.2-sol` | `xhigh` | Catalog verified; effort requested only |
| Researcher | `openai-codex/gpt-6.1-terra` | `medium` | Catalog verified; effort requested only |
| Simple | `openai-codex/gpt-6-luna` | `low` | Catalog verified; effort requested only |

No subagents were requested for claim or research. Requested counts: implementer 0, researcher 0, reviewer 0, simple 0.

## Facts and intended change

- [Issue #4](https://github.com/swimmwatch/sentinel-mcp/issues/4) asks for one verified change; the only owner-authored issue comment at the time was the claim notice. [PR #1](https://github.com/swimmwatch/sentinel-mcp/pull/1) and [PR #2](https://github.com/swimmwatch/sentinel-mcp/pull/2) are the only open proposals. Their heads are `45c9a9ec5e59154d2152155d70e45f9510949778` and `654362ae501f614549ba5cfd23a9e269005078ce`; both are behind `main` and their recorded `required` checks passed. Do not edit or close them. At finish, report if PR #2 stays open because of the rejected `@types/node` update.
- [CI](../../.github/workflows/ci.yml#L22-L33) takes Node `24.x` from [`package.json`](../../package.json#L7-L10), not from the action's own runtime. Update both `actions/setup-node` pins (lines 25 and 53) from `v7.1.0` (`949feb2413d6458794dcd2491c4babbbce0c15c1`) to [`v7.2.0`](https://github.com/actions/setup-node/releases/tag/v7.2.0) (`8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce`). The release was the upstream latest, both tag commits matched, and the [new action manifest](https://github.com/actions/setup-node/blob/v7.2.0/action.yml) still uses `node24`. Keep the runner matrix, read-only permissions, install command, caching, other pins and `required` gate unchanged.
- [Manifest](../../package.json#L51-L75), [lockfile root](../../package-lock.json#L6-L41), installed `npm ls --depth=0`, PR #2 manifest and lock, and npm registry metadata agree on these current versions and targets:

| Dependency | Current lock | PR #2 lock | Target |
| --- | --- | --- | --- |
| `@types/node` | `24.19.5` | `26.6.12` | Keep `^24.0.0` and `24.19.5` |
| `@vitest/coverage-v8` | `5.0.5` | `5.1.2` | `5.1.2` |
| `@vitest/eslint-plugin` | `1.6.27` | `1.6.28` | `1.6.28` |
| `eslint-config-prettier` | `10.1.8` | `10.2.0` | `10.2.0` |
| `eslint-plugin-regexp` | `3.2.0` | `3.3.3` | `3.3.3` |
| `prettier` | `3.9.10` | `3.10.3` | `3.10.3` |
| `vitest` | `5.0.5` | `5.1.2` | `5.1.2` |

- Use the current compatible Dependabot proposals, not the registry's `latest` tag. The official npm registry listed `24.19.5` as the newest `@types/node` satisfying `^24.0.0`. Newer `@vitest/eslint-plugin` (`1.6.29`, `1.6.30`) and `eslint-config-prettier` (`10.3.0`) were not in any proposal and were inside the [configured seven-day cooldown](../../.github/dependabot.yml#L3-L11) at this check. Refresh the actual proposals before editing if they change; do not jump ahead of them.
- npm metadata for `vitest@5.1.2` allows Node 24 and requires its `@vitest/coverage-v8` peer at `5.1.2`; the coverage package also peers on `vitest@5.1.2`. The proposed `@vitest/eslint-plugin` accepts ESLint `>=8.57.0` and TypeScript `>=6.0.0`; `eslint-config-prettier` and `eslint-plugin-regexp` accept the locked ESLint `10.17.0`. The proposed tools' declared Node engines are compatible with 24 where specified. `typescript-eslint` and its parser `8.79.0` require TypeScript `>=4.8.4 <6.1.0` ([lockfile](../../package-lock.json#L3732-L3754), confirmed by `npm view`); keep the manifest alias `npm:@typescript/typescript6@6.0.2` and locked compiler `6.0.3` ([lockfile](../../package-lock.json#L1149-L1159)) unchanged. Keep both MCP SDK packages at `2.6.0` and leave the runtime dependency graph and server source untouched.

## Reproduction and Dependabot rule

[`tsconfig.json`](../../tsconfig.json#L20-L24) selects the Node declarations. With the locked compiler, check this synthetic snippet of TypeScript with strict NodeNext, ES2024, `skipLibCheck` and `noEmit`, changing only the Node declaration root between the installed `24.19.5` and the official npm tarball for `26.6.12` from PR #2:

```ts
import process from 'node:process';
process.addUncaughtExceptionCaptureCallback(() => true);
```

`24.19.5` rejected the call with `TS2551`; `26.6.12` accepted it without diagnostics. Executing the same snippet as JavaScript with `node --input-type=module -e` on Node `v24.22.3` (npm `11.19.1`) exited `1`: `TypeError: process.addUncaughtExceptionCaptureCallback is not a function`. The [Node API history](https://github.com/nodejs/node/blob/v26.6.0/doc/api/process.md#processadduncaughtexceptioncapturecallbackfn) lists it as added in `v25.9.0`, and the [v24.24.0 reference](https://github.com/nodejs/node/blob/v24.24.0/doc/api/process.md) does not list it. This is a type/runtime mismatch, not a bug in the server. No test or fixture for this external API belongs in the repository.

The caret range already excludes higher majors from npm resolution, but PR #2 shows that Dependabot can propose changing the range itself. Add only this rule under the root `npm` entry in [`.github/dependabot.yml`](../../.github/dependabot.yml#L1-L13), preserving the schedules, groups, and cooldown:

```yaml
ignore:
  - dependency-name: '@types/node'
    versions: ['>=25.0.0']
```

Use the [documented version range filter](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference#versions-ignore) rather than ignoring all updates to the package or changing the update strategy for other dependencies. The range leaves future 24.x fixes eligible and excludes all newer stable majors. Existing `semver` matched `25.0.0`, `26.6.12` and `27.0.0` but not `24.19.5` or `24.20.0` (sample). This verifies the range, not a hosted Dependabot run; do not trigger one or change repository settings. Revisit the boundary when the supported Node major changes.

## Acceptance and existing test seams

1. The implementation diff apart from this record is limited to `package.json`, `package-lock.json`, `.github/workflows/ci.yml` and `.github/dependabot.yml`. The six exact development package versions and both action pins match the table; a locked `npm ci --ignore-scripts --no-audit --no-fund` and `npm ls --depth=0` succeed on Node 24. Verify `@types/node` stays 24, the Vitest pair matches, and the TypeScript and MCP SDK pins and resolved entries remain unchanged. Review the lock diff for unrelated runtime changes.
2. The root npm entry has the targeted ignore range; verify 24.x remains eligible and 25+ stable releases are filtered. Keep the GitHub Actions entry and grouping untouched. Validate the rule against the documented schema, not by opening or closing bot PRs.
3. `npm run check`, `npm run security` and `npm run lint:workflows` pass on the combined change. Use `npm run test:coverage` locally or the existing Linux `check:ci` job to exercise the exact Vitest/V8 pairing. Leave the 85% lines/statements/functions and 75% branches thresholds ([Vitest config](../../vitest.config.ts#L21-L27)) and [ESLint policy](../../eslint.config.js) untouched. The combined PR must pass the existing `required` job; the two older green runs are not evidence for the combined change.
4. Use the existing [packed-module suite](../../tests/e2e/package.test.ts) and the [installed-product check](../../docs/agents/workflow/commands.md#product-check) on Node 24, with synthetic input: MCP client connects and reads name/version and existing capabilities; EOF and SIGTERM stop cleanly; stdout stays protocol-only; invalid argument and invalid setting are rejected without echoing the supplied value. Reuse the [command integration tests](../../tests/integration/command.test.ts#L48-L64) as the seam for redaction. No new tests, runtime dependencies, lint rules, or server changes are needed.

The trial exposed two evidence gaps: a green Dependabot PR did not prove API compatibility, and the local workflow lint is not a hosted Dependabot run. Use the direct compiler/runtime probe and the documented range check respectively. An initial API candidate was already backported to Node 24, so the recorded reproduction uses the verified missing API instead. These are check choices for this Task, not changes to project rules.

## Implementation self-check

| Rule | Code | Test or direct check |
| --- | --- | --- |
| Acceptance 1: change only the four planned files; use the six exact dev releases; keep Vitest and its V8 provider aligned | [Manifest](../../package.json#L51-L74) and [lockfile](../../package-lock.json#L17-L37); six direct entries and four required Vitest transitives changed | Staged diff and comparison with PR #2; locked `npm ci`; `npm ls --depth=0`; peer ranges checked; existing `npm run test:coverage` runs the pair |
| Acceptance 1: keep Node 24 types, the locked TypeScript alias/compiler, MCP SDKs, the production dependency graph and source | [Node types](../../package-lock.json#L887-L895), [compiler](../../package-lock.json#L1149-L1159), [TypeScript alias and ESLint peer](../../package-lock.json#L3718-L3754), and [MCP pins](../../package.json#L51-L75) unchanged | Exact comparison of protected lock entries and all four production lock entries to `origin/main`; no server or runtime files in the diff |
| Facts and acceptance 1: replace only the two setup-node pins; preserve the supported Node version, job policy and other action pins | [Matrix job](../../.github/workflows/ci.yml#L22-L33) and [repository job](../../.github/workflows/ci.yml#L50-L59) | Exact workflow comparison after substituting the two official tag SHAs; `npm run lint:workflows` |
| Acceptance 2: filter only `@types/node` stable majors 25 and higher for the root npm entry; preserve 24.x eligibility, grouping and schedules | [Dependabot rule](../../.github/dependabot.yml#L3-L24) | Parsed YAML matches the base plus one documented rule. Range probe: `24.19.5` and `24.20.0` eligible; `25.0.0`, `26.6.12` and `27.0.0` filtered. No hosted Dependabot run was triggered |
| Acceptance 3: keep the current lint policy and coverage thresholds; install and run the local gates without weakening checks | [ESLint policy](../../eslint.config.js), [thresholds](../../vitest.config.ts#L21-L27), and npm scripts unchanged | `npm run check`, `npm run test:coverage`, `npm run security`, and `npm run lint:workflows`; the PR `required` job belongs to a later step |
| Acceptance 4: keep installed behavior and redaction, with no new tests for external dependencies | Existing [packed-module suite](../../tests/e2e/package.test.ts) and [command integration tests](../../tests/integration/command.test.ts#L48-L64) unchanged | `npm run check` exercises both suites. The separate installed-product check is next and was not run in this step |

## Implementation evidence

- The implementation commit is `bfc6a6deea4bcc85fdbf24d7b3cf9f4449c1e583`; the fixed review base was `origin/main` at `2c8af39a821bf65d6c4d33a26bcc65075f850d95`. Both referenced Dependabot heads were checked again and had not changed. Only the four planned implementation files changed.
- On Node `24.22.3` and npm `11.19.1`, `npm ci --ignore-scripts --no-audit --no-fund` installed 213 packages; `npm ls --depth=0` reported no problems. `npm run check` passed with 134 unit/integration tests and 8 distribution tests. `npm run test:coverage` passed with 98.72% lines, 96.13% statements, 97.29% functions and 87.5% branches. No thresholds or ESLint rules changed.
- `npm run security` passed: audit found 0 vulnerabilities; npm verified 213 registry signatures and 95 attestations. `npm run lint:workflows` passed both actionlint and zizmor. Staged diff checks, the production lock comparison, the Dependabot range probe and the Conventional Commit checks passed. First gate outputs are retained under `.local/qa/snt-4/coordinator/`.
- Requested for implementation: one implementer (`openai-codex/gpt-6.2-sol`, `high`) and two independent reviewers (`openai-codex/gpt-6.2-sol`, `xhigh`, one for Standards and one for Spec). Researcher and simple counts: 0. Child efforts are recorded as requested, not separately verified.
- Trial friction: npm's first lock regeneration also moved compatible Vite/Rolldown and `magic-string` releases. Kept their original compatible entries; a second package-lock-only pass stayed stable, and the locked install and full gates passed. The review also exposed that acceptance criteria are not a recorded self-check; the table above maps those criteria to the combined change and existing checks.
- The general development guide still accurately describes grouping and cooldown. Keep the package-specific cutoff in this record and the configuration rather than extending the agreed diff. Any future change to `engines.node` should update this `@types/node` ignore boundary in the same change; the documented SemVer probe shows how to verify it. No bot PR was changed or closed. The separate installed-product check, Task PR and CI are not part of this step.
- Standards: two minor findings (self-check evidence and where to document the cutoff) closed after one read-only follow-up by the same reviewer. Spec: no findings. No critical or major findings on either axis and no finding remains open.

## Installed-product check

**Result:** passed on Linux with Node `24.22.3` and npm `11.19.1`. Tested branch revision `c86e80a44e2ad422261b7ae0db60634258d2b260`, containing implementation `bfc6a6deea4bcc85fdbf24d7b3cf9f4449c1e583` on base `2c8af39a821bf65d6c4d33a26bcc65075f850d95`. Built, packed, and installed `sentinel-mcp-0.0.0.tgz` into `.local/qa/snt-4/stand` as [documented](../../docs/agents/workflow/commands.md#product-check), with package scripts disabled for pack and install. Archive SHA-256: `56e074bea0b14626e04892177e9da60aff4a8e6ba2c76cee04c1954227663c05`. The isolated install resolved the four expected runtime packages, and the invoked executable resolved to the archived CLI. All product requests were synthetic over stdio, without a port, a shared runtime service, or a watcher.

| Step | Expected | Actual |
| --- | --- | --- |
| Run `server/discover`, `events/list` and `tools/list` against the installed CLI | Discover identity and available capabilities; empty event registry; no tools | MCP `2026-07-28` returned `sentinel-mcp` `0.0.0`; Events advertised, `events: []`; tools not advertised, `tools/list` returned `-32601` (`Method not found`) |
| Close stdin after the requests | Normal exit after client disconnect and cleanup, with protocol only on stdout | Exit `0`; three valid JSON-RPC response lines and no other stdout; diagnostics recorded `client_disconnected`, then `server.stopped` |
| Discover on a separate connection and send `SIGTERM` while stdin is open | Normal exit after signal-driven cleanup, with protocol only on stdout | Exit `0` with no terminating signal; one valid JSON-RPC response line; diagnostics recorded `stop_requested`, then `server.stopped` |
| Include malformed synthetic input and inspect both streams | Input not echoed; logs limited to permitted fields, without input values or event contents | Marker absent from both streams and diagnostics contained only allowlisted lifecycle fields. No event payload could be emitted because no event types are registered |
| Pass a bad argument and a bad log-level setting in separate invocations | Refusals with empty stdout and no echo of either value | Exit `2` with `cli.arguments.rejected`; exit `1` with `cli.configuration.rejected`; stdout empty in both cases and only safe fields in diagnostics |

- Trial gap: the first EOF transcript validator exited `1` because it expected the legacy identity field. Modern discovery carries identity in `result._meta["io.modelcontextprotocol/serverInfo"]`. Corrected only the validator and rechecked the same captured transcript; the installed process had exited `0` and was not rerun. No server failure or source change was found.
- All four launched product processes finished and were reaped. Removed only the created `stand`. Retained `sentinel-mcp-0.0.0.tgz` and `product/` under `.local/qa/snt-4/` (synthetic transcripts, first-validator note, summaries and cleanup evidence). Live Dot and callback delivery, other operating systems and watcher isolation were not tested. No previous gates were rerun, and no new repository tests were added.
- Native ordinary `openai-codex/gpt-6.2-sol` at `high` was confirmed for this step. Requested subagents: simple 0, researcher 0, implementer 0, reviewer 0; no child effort was requested. No pull request was opened and no merge was performed.

## Main integration check

- Fetched current `origin/main`: `2c8af39a821bf65d6c4d33a26bcc65075f850d95`. From Task head `7f053dbe97d9db2a805937ead31afd6a1c24f2f3`, `git merge --no-edit origin/main` reported `Already up to date.` The base was already an ancestor; there was no merge commit, conflict, or behavior change.
- The exact diff against `origin/main` contains the four agreed implementation files and this record. Every commit after implementation `bfc6a6deea4bcc85fdbf24d7b3cf9f4449c1e583` touched only the record. All other tracked files match both that implementation and the installed-product source `c86e80a44e2ad422261b7ae0db60634258d2b260` exactly. Verified the retained local gate outputs, archive checksum, product evidence and cleanup. No review finding remains open.
- `git diff --check` and the Conventional Commit checks passed. The [record-only rule](../../WORKFLOW.md#required-checks) applies on the unchanged base, so the build, local gates and installed-product check were not repeated. The evidence comparison is retained under `.local/qa/snt-4/integration/`. Native ordinary `openai-codex/gpt-6.2-sol` at `high` was confirmed; no subagents were requested.
- Read-only board count: two open issue cards, including one other Task. No card was changed or reconciled. The separate reconciliation read, pull request and merge into `main` have not started.

## Open cards: reconciliation read

- [SNT-5](https://github.com/swimmwatch/sentinel-mcp/issues/5): `ok`. The captured card (`.local/qa/snt-4/cards/5.md`, lines 11–33 and 36–42) asks for repository-wide Trivy checks, including CI enforcement through `required`; GitHub showed no blockers or owner comments. Compared with `origin/main...62d62840941f853240d47f4bf813d304d2253509` on base `2c8af39a821bf65d6c4d33a26bcc65075f850d95` and the decisions above: SNT-4 updates development tools, setup-node pins and the Node types filter; it leaves the [npm security command](../../package.json#L45-L49), the [CI security checks and `required` gate](../../.github/workflows/ci.yml#L57-L70), and the pinned-tool mechanism unchanged. No card edit is proposed, and the comparison found no error in SNT-4.

Requested one researcher (`openai-codex/gpt-6.1-terra`, `medium`); the card and all scoped sources were read. Requested reviewers: 0, because there were no findings. Implementer and simple counts: 0. No card or pull request was changed.

## Final outcome for the pull request

- The six approved development packages and both `setup-node` pins were updated together. Node 24, `@types/node` 24, TypeScript, the MCP SDKs, the production dependency graph, and the server were preserved. The npm Dependabot rule excludes `@types/node` stable majors 25 and higher without blocking stable 24.x updates. The two Dependabot pull requests were left untouched.
- The pre-PR fetch confirmed `origin/main` at `2c8af39a821bf65d6c4d33a26bcc65075f850d95`. Outside this record the tree still matches implementation `bfc6a6deea4bcc85fdbf24d7b3cf9f4449c1e583` and the installed-product source `c86e80a44e2ad422261b7ae0db60634258d2b260` exactly. The record-only diff and commit checks apply; no duplicate local gates were needed. The required PR CI is separate and is not reported as passed here.
- Local checks passed: locked install of 213 packages, `npm run check` (134 unit/integration and 8 distribution tests), `npm run test:coverage` (98.72% lines, 87.5% branches), `npm run security` (0 vulnerabilities and verified package signatures), and `npm run lint:workflows` (actionlint and zizmor). The separate installed-package check passed on Node 24: modern MCP discovery, empty event registry/no tools, EOF and SIGTERM exit 0, protocol-only stdout, and both refusals without echoing input. Both review axes are closed; SNT-5 needed no correction.
- Trial decisions and gaps: kept compatible transitive versions instead of unrelated npm lock churn; documented the Node type boundary and its direct check because a green bot PR is not evidence that the APIs exist on Node 24; corrected the discovery transcript reader to use modern metadata and rechecked the same transcript without rerunning the package. Local syntax/range checks do not replace a hosted Dependabot run, and the product check did not exercise live callback delivery or watcher isolation. The retained evidence is described in the check sections above.
- This outcome is written before PR CI. The Task is not closed, and its resolved record takes effect on `main` only after a successful merge. Nothing here authorizes a release, deployment or publication.

## Comments

- 2026-12-31T12:13:16Z: Before the first push, issue #4 was open and in Queue on the owner’s board, with no GitHub blockers. The workflow matched `origin/main`, `task-snt-4` was free, and zero of one active runs were in use. The locked install with `npm ci --ignore-scripts --no-audit --no-fund` succeeded (213 packages). The GitHub CLI was not on the default search path; the documented search path was used for the commands without changing any settings.
- 2026-12-31T12:20:06Z: Recorded the facts, reproduction and acceptance criteria for the short route. The version and runtime probes ran; combined-change checks were not run because implementation has not started. No change was made to the card or the proposal PRs.
- 2026-12-31T12:31:11Z: Implemented the agreed development-tool update, reviewed the staged change and runtime graph, and passed all required local gates on the combined change. Added the implementation self-check without widening the implementation diff.
- 2026-12-31T12:38:20Z: Passed the separate installed-product check and removed its stand. Kept the archive and local evidence; no code or configuration changes.
- 2026-12-31T12:42:50Z: Confirmed that the current main base is already integrated and that the checked implementation and product evidence still apply. Counted the open cards without changing them.
- 2026-12-31T12:47:32Z: Completed the read-only reconciliation of the one other open card; no drift or correction was found.
- 2026-12-31T12:50:03Z: Recorded the final verified outcome for PR review. The base and implementation were unchanged; PR CI and merge are not part of this receipt.
