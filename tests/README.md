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

The thresholds are 85% for statements, lines and functions and 75% for branches. The only tool records a test Event, so a high score says nothing about watcher functionality or delivery. Distribution tests run outside the coverage pass.

## Writing tests

- Test at the owner. Use a unit test for a local rule or a service with narrow typed fakes; use integration tests for real adapter wiring, transaction behavior and lifecycle; use distribution tests for the installed package. A fake may show that a service chose not to write, but native rollback, recovery and readiness need evidence at the storage owner.
- Reuse existing fixtures and use [temporaryWorkspace](helpers/workspace.ts) for files that a test owns. Prefer deterministic data and explicit observations over sleeps. Use a small typed factory with fixed defaults when several cases need the same nontrivial setup; make each case's meaningful inputs explicit. A literal is enough for simple data and is useful for deliberately malformed boundary input.
- Keep the expected result independent of the code under test. For example, put the expected validation code and field path in the test rather than deriving them from the form's rules. Shared setup is not a shared oracle.
- Assert what distinguishes the intended failure: a narrow error type if it has only one cause on that path, otherwise the relevant code, field path, constraint, status or safe message. A bare `toThrow()` can pass on an unrelated failure. Check relevant state or effects after rejection.
- For a guard, include an accepted and a rejected case. Confirm that the test fails without the guard.
- Test behavior through its interface, not source text, import spelling, directory layout or declared constants. Use inert accepted and rejected samples against the actual [configured lint policy](../docs/engineering/imports.md#static-policy-and-witnesses) when that policy itself is the subject.
- Do not run external scripts or use developer credentials. CI keeps JUnit and coverage files for seven days, so failure output must be safe to store.
- Add a row to [test traceability](../docs/engineering/test-traceability.md) for a new rule or requirement.
