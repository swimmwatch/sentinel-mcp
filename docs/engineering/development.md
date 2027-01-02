# Development and CI

## Commands

Run commands from the repository root with Node.js 24.15 or later in the Node 24 line and npm 11. Use a focused command while editing and the complete gate before handoff.

| Command                   | Purpose                                                                                            |
| ------------------------- | -------------------------------------------------------------------------------------------------- |
| `npm ci --ignore-scripts` | Install the locked tools without running package scripts.                                          |
| `npm run check`           | Types, lint, formatting, all tests and the packed module. Needs no network.                        |
| `npm run check:ci`        | The same gate with coverage thresholds and report files.                                           |
| `npm run check:static`    | Types, lint and formatting only.                                                                   |
| `npm run lint:workflows`  | Check GitHub configuration with pinned actionlint and zizmor. Downloads them once.                 |
| `npm run security`        | Check the lockfile for high-severity advisories and verify package signatures. Online.             |
| `npm run scan:repository` | Check tracked repository content for secrets, unsafe configuration and licenses with pinned Trivy. |
| `npm run build`           | Remove `dist/` and compile `src/`.                                                                 |
| `npm run dev`             | Run the server from source. `npm start` runs the build.                                            |
| `npm run format`          | Apply runtime ESLint layout-only fixes, then Prettier. Review the diff.                            |
| `npm run lint:fix`        | Apply all configured ESLint fixes. Review the diff.                                                |

Focused test commands are in the [test guide](../../tests/README.md).

`lint:workflows` supports Linux and macOS on x64 and ARM64. It verifies the SHA-256 of each release archive before every use and keeps the archives in `.cache/tools/`.

## Repository security scan

Use `npm run scan:repository` on Linux or macOS (x64 or ARM64) to reproduce the Trivy check from the `repository` job. The tool is downloaded from an official release and its archive is verified against the pinned SHA-256 before use.

Stage the changes you want to scan. The input is the regular-file content in the current worktree's Git index, not unstaged edits, untracked or ignored files, or Git history. The command does not use ambient Git repository or index selectors. It refuses to open known credential and private local paths, including non-Task directories under `.scratch/`, and refuses symlinks and submodules. The scan reports categories and counts, not secret values or raw scanner output. Exit `0` means clean, `1` means findings, and `2` means the scan could not complete safely.

Each run needs network access to load the upstream Trivy checks bundle. An unavailable bundle fails the gate rather than falling back to embedded checks. The command does not use a checkout's Trivy config, ignores or secret rules.

Trivy fails on high and critical findings for secrets, Dockerfile and Kubernetes configuration, and licenses. Other configuration formats are outside this scan; some analyzers can resolve external inputs. GitHub Actions configuration is covered by `npm run lint:workflows`. The default license policy classifies restricted licenses as high and forbidden ones as critical. The scan uses available license metadata from the lockfile, including development dependencies. Missing metadata is not proof of compliance, and the scan is not a legal review.

Trivy does not download the vulnerability databases for this command. `npm run security` remains the gate for npm advisories and package signatures. Trivy does not analyze TypeScript logic, scan container images or remediate findings.

### License exceptions

The following high-severity `LGPL-3.0-only` findings are excluded only for the exact versions below, on `package-lock.json`, when the staged lockfile identifies them unambiguously as development-only entries. They are lint tooling, not dependencies or files shipped with the runtime package. Review an entry again if its version, license or use changes. These exceptions are not a general approval of LGPL packages and do not suppress secret or configuration findings.

| Package and version                                        | Development use                 |
| ---------------------------------------------------------- | ------------------------------- |
| `eslint-plugin-sonarjs@4.2.3`                              | ESLint rules                    |
| `@sonarsource/analyzer-commons-configurations@2.31.0-5284` | Transitive ESLint configuration |

## Continuous integration

The [workflow](../../.github/workflows/ci.yml) runs for pull requests only. A commit or a push to another branch starts nothing.

| Job          | Local equivalent                                                           |
| ------------ | -------------------------------------------------------------------------- |
| `check`      | `npm run check:ci` on Linux, `npm run check` on macOS and Windows          |
| `repository` | `npm run lint:workflows`, `npm run security` and `npm run scan:repository` |
| `required`   | Fails unless both jobs above succeeded                                     |

- Each `run:` step starts one command. Put conditions, loops and pipelines in a tested file under `scripts/`, not in YAML.
- Keep CI and local entry points identical, so a CI failure can be reproduced on a workstation.
- Pin actions by full commit SHA with the version in a comment. Keep the token read-only and do not persist checkout credentials.
- CI reads the Node version from `engines.node` in [package.json](../../package.json). Do not repeat it in the workflow.
- The Linux job keeps `junit.xml` and `lcov.info` for seven days. Tests therefore use synthetic data only.

A ruleset protects `main`: changes arrive only through a pull request whose branch is up to date and whose `required` job passed. Force pushes and deletion are refused. GitHub also scans for secrets and refuses a push that contains a known key format.

## Dependencies

- Trace the real call path and choose the first sufficient option: no change, existing project code, the Node.js standard library or an existing platform feature, then an installed dependency. If none fits, compare a small local implementation with a new package. Preserve validation, data integrity, security and required compatibility.
- Propose a package only for a concrete use. Explain what it replaces, the alternatives considered and why its benefit outweighs its cost. Check maintenance and adoption for that use, the selected version and Node compatibility, the license and the transitive dependency changes. A version number alone does not establish health. Prefer a suitable package already exercised in the project over another comparable one. Obtain the approval required by [Who decides](../../WORKFLOW.md#who-decides), including owner approval for a new runtime dependency.
- Pin direct development tools to exact versions. Install with `--ignore-scripts` and review the lockfile diff.
- Dependabot proposes grouped weekly updates and waits seven days after a release. A green check is not a review.
- After an update, run `npm run check` and `npm run security`.

## Verification and diagnostics

- Start with the check that owns the behavior. Broaden for a changed boundary or an unexplained failure, then run the required handoff checks. In the local run record, keep the command, actual exit status and concise sanitized observations for each attempt, including failures and reruns. If output is piped, retain the check's exit status, not just the formatter's. Process start, readiness and scenario success are different observations.
- Use the project's locked tools and record the versions actually used when relevant. For diagnostics, prefer focused tests and bounded [diagnostic logging](logging.md). If a debugger helps, confirm the running Node version and its supported inspector mode; attach only to a run-owned process and keep debugger access local. Inspect only non-secret state. Report an attachment restriction without changing system privileges or exposing a port. Remove temporary breakpoints and close the debugger under the [run cleanup rules](../../AGENTS.md#run-resources-and-cleanup). Attachment is not evidence that a check passed.
- Keep reports short and factual. Link repository evidence or give the observed command result for material claims; mark what was not verified. Do not share credentials, payloads, private research or dumps of configuration and debugger state.

## Before pushing or sharing an artifact

The repository is public. Commits, pull requests, workflow logs and uploaded reports are visible to everyone, and a later deletion does not recall copies.

1. Review the exact tracked diff. Ignore rules do not protect files that are already tracked.
2. Remove credentials, private endpoints, personal data, raw event payloads and local research. Synthetic examples are enough.
3. Confirm that the guides make sense in a clean checkout.
4. Record failed, skipped and unverified checks. Do not describe them as passed.

The project uses the [Apache License 2.0](../../LICENSE). A package release also needs an owner decision on the package name, distribution channel and security contact. None of these has been made.
