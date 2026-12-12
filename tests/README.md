# Test execution

Install the locked tools as described in the [contributor guide](../CONTRIBUTING.md). Run commands from the workspace root.

| Command                              | Scope                                                                                                    |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `npm run test:unit`                  | Pure checks, including the local and CI worker policy.                                                   |
| `npm run test:integration`           | Cross-file checks between the guides, command manifest and local paths.                                  |
| `npm test` / `npm run test:watch`    | Unit and integration suites, once or interactively. No build required.                                   |
| `npm run test:e2e`                   | Build and import the compiled entry from a temporary package without the source tree. No watcher runs.   |
| `npm run test:coverage`              | V8 text and LCOV reports for source and shared test tooling.                                             |
| `npm run test:report`                | Unit and integration results on the terminal and in `artifacts/junit.xml`.                               |
| `npm run check` / `npm run check:ci` | Static checks, tests and built entry smoke. The CI variant collects coverage instead of repeating tests. |

Vitest uses separate worker processes for test files. The default local cap is four or the available CPU count, whichever is smaller. `CI=true` or `CI=1` uses the available CPU count. For debugging, run `npm run test:unit -- --maxWorkers=1`.

The coverage thresholds are 85% for statements, lines and functions and 75% for branches. The entry is inert: a high score measures the exercised tooling, **not** watcher functionality. Build smoke tests run outside this coverage pass.

For new tests, prefer deterministic fixtures and explicit observations over sleeps. Use [temporaryWorkspace](helpers/workspace.ts) for test-owned files. Do not run external scripts or rely on developer credentials. Keep JUnit and `coverage/lcov.info` local; failure output can contain fixture data.
