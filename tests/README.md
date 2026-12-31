# Test execution

Install the locked tools as described in the [contributor guide](../CONTRIBUTING.md). Run commands from the workspace root.

| Command                    | Scope                                                                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run test:unit`        | Resources, logger, configuration, worker policy, lint rule, archive verification, Markdown links.                                    |
| `npm run test:integration` | The command and MCP Events over in-memory transports, the real lint policy, and the guides against repository files and npm scripts. |
| `npm test`                 | Unit and integration suites once. No build required.                                                                                 |
| `npm run test:watch`       | The same suites, interactively.                                                                                                      |
| `npm run test:e2e`         | Build, pack and install the module offline in a temporary project, then connect a client and stop the process.                       |
| `npm run test:coverage`    | V8 text and LCOV reports for source and test tooling.                                                                                |
| `npm run test:report`      | Coverage plus `artifacts/junit.xml`. CI uses this command.                                                                           |

Run distribution tests through npm. They use the npm version that started them.

## Workers

Vitest uses separate worker processes for test files. The local cap is four or the available CPU count, whichever is smaller. `CI=true` or `CI=1` uses the available CPU count. For debugging, run `npm run test:unit -- --maxWorkers=1`.

## Coverage

The thresholds are 85% for statements, lines and functions and 75% for branches. The server has no tools, so a high score says nothing about watcher functionality. Distribution tests run outside the coverage pass.

## Writing tests

- Prefer deterministic fixtures and explicit observations over sleeps. Use [temporaryWorkspace](helpers/workspace.ts) for files that a test owns.
- Assert the specific cause of a failure, not only that something failed. Check that a rejected operation left nothing behind.
- When a check guards a rule, include an accepted and a rejected sample. Confirm that the test fails when the rule is removed.
- Test behavior, not constants or directory layout.
- Do not run external scripts or use developer credentials. CI keeps JUnit and coverage files for seven days, so failure output must be safe to store.
- Add a row to [test traceability](../docs/engineering/test-traceability.md) for a new rule or requirement.
