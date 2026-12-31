# Development and CI

## Commands

Run commands from the repository root with Node.js 24 and npm 11. Use a focused command while editing and the complete gate before handoff.

| Command                      | Purpose                                                                                |
| ---------------------------- | -------------------------------------------------------------------------------------- |
| `npm ci --ignore-scripts`    | Install the locked tools without running package scripts.                              |
| `npm run check`              | Types, lint, formatting, all tests and the packed module. Needs no network.            |
| `npm run check:ci`           | The same gate with coverage thresholds and report files.                               |
| `npm run check:static`       | Types, lint and formatting only.                                                       |
| `npm run lint:workflows`     | Check GitHub configuration with pinned actionlint and zizmor. Downloads them once.     |
| `npm run security`           | Check the lockfile for high-severity advisories and verify package signatures. Online. |
| `npm run build`              | Remove `dist/` and compile `src/`.                                                     |
| `npm run dev`                | Run the server from source. `npm start` runs the build.                                |
| `npm run format`, `lint:fix` | Change files. Review the result.                                                       |

Focused test commands are in the [test guide](../../tests/README.md).

`lint:workflows` supports Linux and macOS on x64 and ARM64. It verifies the SHA-256 of each release archive before every use and keeps the archives in `.cache/tools/`.

## Continuous integration

The [workflow](../../.github/workflows/ci.yml) runs for pull requests only. A commit or a push to another branch starts nothing.

| Job          | Local equivalent                                                  |
| ------------ | ----------------------------------------------------------------- |
| `check`      | `npm run check:ci` on Linux, `npm run check` on macOS and Windows |
| `repository` | `npm run lint:workflows` and `npm run security`                   |
| `required`   | Fails unless both jobs above succeeded                            |

- Each `run:` step starts one command. Put conditions, loops and pipelines in a tested file under `scripts/`, not in YAML.
- Keep CI and local entry points identical, so a CI failure can be reproduced on a workstation.
- Pin actions by full commit SHA with the version in a comment. Keep the token read-only and do not persist checkout credentials.
- CI reads the Node version from `engines.node` in [package.json](../../package.json). Do not repeat it in the workflow.
- The Linux job keeps `junit.xml` and `lcov.info` for seven days. Tests therefore use synthetic data only.

A ruleset protects `main`: changes arrive only through a pull request whose branch is up to date and whose `required` job passed. Force pushes and deletion are refused. GitHub also scans for secrets and refuses a push that contains a known key format.

## Dependencies

- Prefer existing code, then the platform, then an installed dependency. Before adding a package, consider its maintenance, license and transitive cost.
- Pin direct development tools to exact versions. Install with `--ignore-scripts` and review the lockfile diff.
- Dependabot proposes grouped weekly updates and waits seven days after a release. A green check is not a review.
- After an update, run `npm run check` and `npm run security`.

## Before pushing or sharing an artifact

The repository is public. Commits, pull requests, workflow logs and uploaded reports are visible to everyone, and a later deletion does not recall copies.

1. Review the exact tracked diff. Ignore rules do not protect files that are already tracked.
2. Remove credentials, private endpoints, personal data, raw event payloads and local research. Synthetic examples are enough.
3. Confirm that the guides make sense in a clean checkout.
4. Record failed, skipped and unverified checks. Do not describe them as passed.

The project uses the [Apache License 2.0](../../LICENSE). A package release also needs an owner decision on the package name, distribution channel and security contact. None of these has been made.
