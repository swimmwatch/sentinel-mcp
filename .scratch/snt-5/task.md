# SNT-5: Check the repository with Trivy

**Status:** claimed
**Mode:** automatic
**Card:** [SNT-5](https://github.com/swimmwatch/sentinel-mcp/issues/5)
**Blocked by:** none
**Starts when:** no extra condition
**Claim base:** `2db0b3d02b42e9cea1ab761e981cf7dab8e79ad1`

## Facts and decisions

- The owner's private board showed the card in `Очередь`; the issue was open and described the purpose and acceptance criteria. The board and GitHub's issue dependencies showed no blockers. The complete board contained 50 cards. The remote had no active Task branches before the claim.
- The owner set automatic mode and named SNT-5 first. For this run only, his later correction supersedes the concurrency limit in the project workflow: at most five independent ready Tasks concurrently, with merges serialized. Board order and actual dependencies still apply, and an acceptance/refactoring pair counts as one run. The project workflow file is unchanged.
- Model and effort pairs read from the project workflow: `ordinary` and `implementer` — `openai-codex/gpt-6.2-sol` (`high`); `complex` and `reviewer` — `openai-codex/gpt-6.2-sol` (`xhigh`); `researcher` — `openai-codex/gpt-6.1-terra` (`medium`); `simple` — `openai-codex/gpt-6-luna` (`low`). Dot confirmed `ordinary` for the next step. No subagent was started.
- This claim covers the Task record only. SNT-5 concerns defensive repository and CI checks, with no deployment or release. Merge is authorized only after the workflow checks and review pass.

## Implementation inputs

- The issue asks for one local/CI command, with the Trivy release verified by checksum. `package.json` already runs npm advisory and signature checks with `npm run security`; this remains the npm vulnerability gate. `.github/workflows/ci.yml` already makes `required` depend on `repository`; run the new command there without changing actions, permissions, triggers or GitHub settings.
- `scripts/ci/pinned-tool.ts` verifies release archives before execution, and `scripts/ci/check-workflows.ts` uses it on Linux and macOS (x64 and ARM64). Reuse that boundary. Keep secret detection, misconfiguration and license results separate from npm advisories. Do not execute watcher scripts or scan images, untracked data, ignored local profiles, real credentials or paths outside the authorized Git snapshot. Never emit raw scanner findings or secret literals.
- Existing test seams: the npm command and its exit/diagnostic contract on a synthetic repository; the pinned-tool adapter boundary in `tests/unit/pinned-tool.test.ts`; the checked-in workflow at `repository` → `required`. Use synthetic secret, misconfiguration, benign and unavailable required-data cases, plus tracking and redaction regressions where needed. Keep automated tests offline; run the pinned scanner separately on the synthetic cases and repository snapshot. Update the development guide and test traceability.
- Baseline reproduction: `npm run scan:repository` exited 1 because the npm script did not exist. This is the absence of the repository scanner, not a Trivy finding. The sanitized baseline is in local SNT-5 evidence.
- The first scan of the exact claim base with the pinned scanner found no high or critical secrets or misconfigurations and two license findings (exit 1). Both were `LGPL-3.0-only` on exact development-only lint-tool versions in the lockfile. Use two narrowly matched, documented exceptions; keep the same gate for runtime, unknown and changed entries.

## Ticket self-check

| Rule | Code or artifact | Test or evidence |
| --- | --- | --- |
| One reproducible command, with the official binary pinned by archive checksum. | `package.json`, `scripts/ci/scan-repository.ts`, `scripts/ci/repository-scan.ts`, `scripts/ci/pinned-tool.ts` | `pinned-tool.test.ts` rejects a bad checksum and HTTP error, revalidates the cache and exercises the verified binary. The pinned scanner also ran from a cold cache on Linux x64. |
| Use only the current worktree's staged regular Git blobs, independent of ambient Git selectors; do not read protected paths, local profiles, unstaged or untracked content, or follow links. | `scripts/ci/tracked-snapshot.ts` | `repository-scan.test.ts` checks staged bytes, linked worktrees and ambient index selection, and refuses staged credential paths, private scratch and symlinks. Non-regular Git modes and unmerged entries share the snapshot rejection path. |
| Detect secrets and unsafe declarative configuration; benign inputs pass. Never publish secret matches or raw diagnostics. | `scripts/ci/repository-scan.ts` | The pinned scanner returned 1 for a synthetic secret and a synthetic Dockerfile misconfiguration, and 0 for benign data. `repository-scan.test.ts` checks category-only findings and refuses damaged, inconsistent or erroneous reports. |
| Fail when the required checks bundle is unavailable; embedded fallback is not sufficient. | `requireChecksBundle` in `scripts/ci/repository-scan.ts` | Offline tests reject missing or empty bundle data and embedded fallback. A separate pinned scanner probe confirmed the upstream fallback, and a disposable wrapper probe with an unavailable registry returned 2. |
| Keep npm advisories and signatures separate; reject unsuppressed high or critical license findings and document each exception. | `package.json`, Trivy arguments and exception handling in `scripts/ci/repository-scan.ts`, development guide | Offline tests limit exceptions to exact development-only matches and reject runtime references, changed versions and unknown packages. Neither secrets nor misconfigurations can be filtered by an exception. The original base scan found two high development license findings; with the exceptions, the exact base and staged implementation snapshot showed zero open findings. |
| A failed repository scan blocks `required`; keep read-only, pull-request-only CI without settings changes. | `.github/workflows/ci.yml` | `repository-workflow.test.ts` verifies the command and dependency wiring; the live PR gate is not run in this step. |
| Use bounded subprocesses; release task-owned snapshot, bundle cache and executable after completion or cancellation. | `scripts/ci/scan-repository.ts`, `scripts/ci/repository-scan.ts`, `scripts/ci/tracked-snapshot.ts`, `scripts/ci/pinned-tool.ts` | Integration cancellation checks the exit and empty temporary directory. Adapter tests check controlled extraction options and failed cache publication cleanup. Retain the verified archive only in the worktree's ignored cache while useful. |
| Document the local command, limits and tests; no runtime, service, image scan, CodeQL or autofix changes. | Development guide, test traceability and changed-file boundary | Documentation tests check links and commands; the staged diff limits the implementation to repository tooling and its tests. |

## Focused evidence

- Implementer candidate `b40328b09cb63368035727b0261c6132b79ebc7c` used the official Trivy 0.77.0 archive and verified its SHA-256 on Linux x64; the other pinned platform archives were not executed here. The exact base and implementation snapshot returned 0 with no open high or critical findings and two documented development-license exceptions.
- Pinned scanner probes returned 0 for a benign file, 1 for the synthetic secret (one secret), 1 for unsafe Dockerfile configuration (one misconfiguration), and 2 when the required bundle endpoint was unavailable in the disposable probe. Direct Trivy returned 0 with its embedded fallback under the latter condition; the wrapper rejected it. Neither stream contained the synthetic secret value or the configuration contents.
- The 29 focused tests, typecheck, scoped lint and formatting, and staged diff check passed. Expected test-first failures preceded the changes. An initial pinned scan returned 2 because the executable path was relative to the wrong working directory; the absolute extraction path and regression test fixed it. The initial base scan then returned 1 for the two development licenses above. A malformed synthetic report fixture, the cancellation fixture's compile cache, and conflicting empty npm fixture config files caused earlier attempts to fail; corrected fixture runs passed. Sanitized attempt logs are retained with local Task evidence.
- Before full checks, the claim-base guard stopped because `origin/main` had moved to `194728a63ca0c41d0ed330510a5848c505325415`. Its only change raised the configured active-run limit to five in a separate pull request. Checks and review use that new base; SNT-5 does not change `WORKFLOW.md` relative to it.

## First full check and reviews

- On `f47db5579f408c9698375ca93fa7d51b71ba9486`, `npm run check` passed (172 tests and 8 distribution tests), as did `npm run security`, `npm run lint:workflows` and `npm run scan:repository`. The repository scan reported zero open high or critical findings and two documented license exceptions. Diff and commit-message checks passed.
- `npm run test:report` failed (exit 1) despite passing all 172 tests. Coverage was 47.75% statements, 33.17% branches, 59.37% functions and 51.42% lines. The scanner tests ran copies in child processes outside the measured source modules. Correct the test seam rather than changing coverage thresholds or adding exclusions.
- Independent Standards review: zero critical, two major (coverage and ambient Git context in production/fixtures), two minor (cleanup diagnostics and duplicated test setup). Independent Spec review: zero critical, two major (ambient Git context and refusal of staged non-Task local scratch data). This step rechecks the corrected candidate with the same reviewers and full gates.

## Corrections and focused rechecks

- `92c79b20ea6d6dbfd0695dbad5818fe70ffa8a88` isolates the npm entry point from the same scanner operation used in tests, pins Git reads and fixture writes to their intended worktrees, refuses staged private scratch before reading it, and tightens archive staging and extraction cleanup.
- Red regressions reproduced wrong ambient index selection, acceptance of staged private scratch, a retained partial cache after failed publication, and inherited tar settings breaking extraction. All passed after correction. The scoped lint trial initially found three rule violations; the corrected run passed. The focused suite passed 40/40, with typecheck, scoped lint and formatting and staged diff checks green.
- `CI=true npm run test:report` passed 183/183 with the original coverage configuration: 90.09% statements, 83.82% branches, 97.26% functions and 95.04% lines. No exclusions or thresholds were changed. The thin CLI is still exercised through npm, including cancellation.
- A cold run of the pinned scanner passed on the corrected candidate tree and exact base `194728a63ca0c41d0ed330510a5848c505325415`; both reported zero open high or critical findings and two documented license exceptions. Real corrected-code probes again returned 0 for benign input, 1 for the synthetic secret, 1 for the unsafe Dockerfile, and 2 for unavailable checks. Staged private scratch returned 2 in a separate probe. Both streams stayed sanitized. Task-owned probe repositories, temporary scan directories and associated caches were removed; no listeners were started.

## Full recheck and handoff

- Candidate `675596a91fc55af4273cd4118c60d2a669ed61aa`, against `194728a63ca0c41d0ed330510a5848c505325415`: `npm run check` and `CI=true npm run check:ci` both passed 183 unit/integration and 8 distribution tests. The CI-mode run measured 90.09% statements, 83.82% branches, 97.26% functions and 95.04% lines. `npm run security` passed with no advisories, 213 registry signatures and 95 attestations verified. `npm run lint:workflows` passed both actionlint and zizmor, with no findings. `npm run scan:repository` returned 0 with no open high or critical findings and two documented license exceptions. Diff and Conventional Commit checks passed.
- The same two reviewers checked the corrections. Standards: both majors closed; two minor items remain, not merge blockers. Scanner workspace removal still has no separate deadline and may mask an earlier diagnostic if cleanup also fails; the pinned adapter now preserves both errors and bounds extraction, but only bounds retry count during removal. Test archive/release setup has minor duplication. Spec: both majors closed, no remaining findings in the correction review. No critical or major findings remain.
- Check logs and verified copies of the JUnit and coverage reports are retained as local Task evidence. Build output and report originals owned by the run were removed. The active Task worktree, locked development dependencies and verified release-archive cache remain. No scanner stand, listener, or Session check job remains active. Functional check, live pull-request CI, push of the candidate, and merge were not part of this step. Dot verifies the handoff before the next step.

## Comments

- 2027-01-01T20:40:30Z (23:40:30 MSK): Owner: «Выполни все Задачи проекта sentinel-mcp … Начни с SNT-5 … Режим для всех Задач автоматический».
- 2027-01-01T20:42:17Z (23:42:17 MSK): Owner: «Нет, одновременно пять задач. … Пять задач надо».
- 2027-01-01: Prepared the isolated Task worktree from current `main`; the locked install completed with lifecycle scripts disabled. No implementation was started.
