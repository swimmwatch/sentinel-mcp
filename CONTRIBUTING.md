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
| `src/`              | Product source. `cli.ts` is the process entry; the command and bootstrap select one adapter. See the [placement map](docs/engineering/imports.md#runtime-owners-and-allowed-imports) for private adapter modules, shared leaves and Forms.                   |
| `scripts/ci/`       | Repository checks shared by workstations and CI.                                                                                                                                                                                                             |
| `scripts/lint/`     | Local ESLint rules.                                                                                                                                                                                                                                          |
| `scripts/testing/`  | Test runner configuration.                                                                                                                                                                                                                                   |
| `tests/`            | Unit, integration and distribution suites with their helpers.                                                                                                                                                                                                |
| `docs/engineering/` | Rules for [TypeScript](docs/engineering/typescript.md), [logging](docs/engineering/logging.md), [MCP Events](docs/engineering/events.md) and the [MCP server](docs/engineering/mcp-server.md), and the [toolchain decisions](docs/engineering/toolchain.md). |
| `docs/agents/`      | Conventions for the tracker, domain documentation and the project workflow.                                                                                                                                                                                  |

Do not edit generated files in `dist/`, `coverage/` or `artifacts/`.

## Review and release notes

- Use English Conventional Commits with the [existing types and optional scopes](docs/agents/workflow/commands.md#checks); non-merge subjects are at most 72 characters. Use a Russian Task PR title and the [PR template](.github/PULL_REQUEST_TEMPLATE.md). Use `Closes` for the PR that finishes the Task and `Refs` otherwise, as the [workflow](WORKFLOW.md#merging) specifies.
- Keep the [required local checks](WORKFLOW.md#required-checks) and [independent standards and specification reviews](WORKFLOW.md#review). Recheck corrections with the same reviewers. Hosted CI is read-only and pull-request-only, with pinned actions and `required` aggregating the platform checks and the repository job; see [Development and CI](docs/engineering/development.md#continuous-integration).
- In the PR, distinguish changes users can observe, such as a changed invocation or protocol response, from internal changes, such as moving the same code behind an adapter entry. Explain the effect of the former and the unchanged behavior of the latter. For an owner-authorized release, SNT-57 owns the release-notes format and user-visible entries with PR references. Internal refactors are not user-visible entries. This rule adds no changelog, skip label, union-merge rule, trigger or publication. Keep the existing [release preconditions](docs/engineering/development.md#before-pushing-or-sharing-an-artifact).
