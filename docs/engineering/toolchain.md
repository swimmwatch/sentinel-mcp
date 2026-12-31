# Toolchain decisions

[package.json](../../package.json), the lockfile and [check-workflows.ts](../../scripts/ci/check-workflows.ts) hold the exact versions. This page records the reasons.

| Area               | Choice                                                                                                                  | Reason                                                                                                          |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Runtime            | Node.js 24, ES modules, `NodeNext`                                                                                      | Node 24 runs the TypeScript files in `scripts/` directly, so no separate runner is needed.                      |
| Package manager    | npm with an exact lockfile                                                                                              | It is already part of Node.js. Its audit covers this lockfile, so a second dependency scanner adds nothing yet. |
| Compiler           | TypeScript 6, `tsc` only                                                                                                | `typescript-eslint` 8.79 supports TypeScript below 6.1. There is nothing to bundle.                             |
| Lint               | ESLint with typed rules, plus Node, import, Promise, regular expression, secret, complexity, ordering and JSDoc plugins | One command enforces correctness, the import policy and readability.                                            |
| Readability        | A local ESLint rule for compound conditions                                                                             | No installed plugin expresses it. The rule is about 60 lines and has its own tests.                             |
| Formatting         | Prettier, 110 columns                                                                                                   | One owner for layout. No separate line-length or spacing rules.                                                 |
| Tests              | Vitest in separate processes, V8 coverage                                                                               | Test files cannot share state. JUnit and LCOV files need no external service.                                   |
| Distribution check | `npm pack`, then an offline install                                                                                     | It tests the files a user would receive, not the working tree.                                                  |
| Workflows          | actionlint and zizmor, pinned by SHA-256                                                                                | The same binaries run locally and in CI, without a container or a third-party action.                           |

## Deferred

| Item                                                    | Waits for                                                                                                                                                                                                   |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MCP SDK, command-line options, logger, startup checks   | An approved spec for the server. The rules are in [MCP server rules](mcp-server.md) and [logging](logging.md).                                                                                              |
| Container image, Compose, Hadolint and image scanning   | A decision on isolation. A reference profile for that discussion: no network, read-only root file system, no capabilities, no privilege escalation, an unprivileged user and a private temporary directory. |
| CodeQL, dependency review and Scorecard                 | A public repository. [Dependency review](https://github.com/actions/dependency-review-action#overview) is not available for this private one.                                                               |
| Property-based tests with `fast-check`                  | The first parser or function with many boundary cases.                                                                                                                                                      |
| License, code of conduct, changelog and issue templates | A decision to publish. Work is tracked in local files until then.                                                                                                                                           |
