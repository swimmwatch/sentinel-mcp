# Contributing to Sentinel MCP

Follow the [workspace instructions](AGENTS.md). Keep a change tied to one agreed behavior. Outside a Task run of the [project workflow](WORKFLOW.md), a spec or a successful check does not authorize the next stage, a commit, a push or a release.

## Development loop

1. Install with `npm ci --ignore-scripts`. [Development and CI](docs/engineering/development.md) lists the tools, commands and dependency rules.
2. Read the [Task](docs/agents/issue-tracker.md), glossary and decisions, if present. Identify which inputs determine the observable result and which resources the test owns.
3. Use a focused [test suite](tests/README.md) during development. Run `npm run check` before handoff.
4. Update the guides and [test traceability](docs/engineering/test-traceability.md) in the same change.
5. Record what passed, what was skipped and what needs a real execution boundary. Review the [security implications](SECURITY.md) before sharing diagnostics.

## Project layout

| Path                | Content                                                                                                                                                                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/`              | Runtime code and the only build input. `cli.ts` is the entry point. See [import contracts](docs/engineering/imports.md).                                                                                                                                     |
| `scripts/ci/`       | Repository checks shared by workstations and CI.                                                                                                                                                                                                             |
| `scripts/lint/`     | Local ESLint rules.                                                                                                                                                                                                                                          |
| `scripts/testing/`  | Test runner configuration.                                                                                                                                                                                                                                   |
| `tests/`            | Unit, integration and distribution suites with their helpers.                                                                                                                                                                                                |
| `docs/engineering/` | Rules for [TypeScript](docs/engineering/typescript.md), [logging](docs/engineering/logging.md), [MCP Events](docs/engineering/events.md) and the [MCP server](docs/engineering/mcp-server.md), and the [toolchain decisions](docs/engineering/toolchain.md). |
| `docs/agents/`      | Conventions for the tracker, domain documentation and the project workflow.                                                                                                                                                                                  |

Do not edit generated files in `dist/`, `coverage/` or `artifacts/`.
