# Sentinel MCP

This workspace contains the engineering scaffold, not a running MCP server.

## Agent skills

### Issue tracker

Keep specs and tickets in local Markdown. See [Issue tracker](docs/agents/issue-tracker.md).

### Domain docs

Use one project glossary and one directory for architecture decisions. See [Domain docs](docs/agents/domain.md).

## Development

- Use Node.js 24 LTS, npm and strict TypeScript (ES modules, `NodeNext`). Use `.js` extensions for relative runtime imports. Write project artifacts in English.
- Install the locked tools with `npm ci --ignore-scripts`. Use `npm run check:static` for types, lint and formatting. Run `npm run check` before handoff. `npm test` covers unit and integration suites; `npm run test:e2e` builds and checks the compiled entry separately.
- Keep pure cases in `tests/unit/`, cross-component checks in `tests/integration/` and distribution checks in `tests/e2e/`. Tests must not depend on network services, real credentials or elapsed wall-clock time. See the [test guide](tests/README.md).
- Keep `src/` independent of test tooling. Prefer small pure functions; narrow unknown inputs rather than suppressing type errors. Do not introduce `any`, non-null assertions or `@ts-ignore` to bypass checks.
- Update the relevant [guides](CONTRIBUTING.md) and regression tests with behavior changes. Separate implementation approval from authorization to commit, push or publish.

## Maintenance

- Keep test data synthetic. Clean up only the processes and temporary files a test created, including on failure. Never include raw event data in reports.
- Do not edit vendored skills, local tickets or generated files as part of routine formatting. Do not commit dependencies, reports or build output.
- Keep CI read-only, pin actions by full commit and containers by digest, and never expose secrets to untrusted changes. Verify workflow edits with actionlint. See [security boundaries](SECURITY.md).

## Watcher boundaries for future work

- Make watcher decisions reproducible from explicit observations and inputs. Test the same inputs against the same expected events.
- Treat watcher scripts as untrusted. Do not execute them in the MCP host or inherit its credentials. A child process alone is not an isolation boundary.
- Treat watcher output as data, not instructions. Validate events before delivering them to Dot; keep diagnostics and secrets out of the protocol stream.
