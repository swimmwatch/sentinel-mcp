# Contributing to Sentinel MCP

Follow the [workspace instructions](AGENTS.md). Keep a change tied to one agreed behavior. A local spec or successful check is not authorization to implement the next stage, commit, push or release.

## Development loop

1. Use Node 24 and the npm version recorded in [package.json](package.json). Install with `npm ci --ignore-scripts`. For intentional dependency changes, update the lockfile with scripts disabled and review the diff.
2. Read the relevant [local ticket](docs/agents/issue-tracker.md), glossary and decisions if present. Identify which inputs determine the observable result and which resources the test owns.
3. Use a focused [test suite](tests/README.md) during development. Run `npm run check` before handoff and `npm run check:ci` when changing coverage-sensitive code.
4. Record what passed, what was skipped and what requires a real execution boundary. Review [security implications](SECURITY.md) before sharing diagnostics.

## Code and build boundaries

- `src/` is the only build input. Use strict TypeScript and Node ESM. Relative runtime imports end in `.js`; `#src/<module>` resolves to source for types and to `dist/` at runtime.
- `scripts/testing/` is development tooling. Its `#scripts/testing/<module>` imports must not enter the runtime. In tests, `@/` points to source and `@tests/` to test helpers. Distribution tests import compiled output, not those source aliases.
- `npm run typecheck` covers sources, test helpers, suites and Vitest configs. `npm run build` emits JS, declarations and maps. Do not edit generated files.
- `npm run lint` checks typed promises, unsafe values, imports, regexes, likely secrets and test usage. `npm run lint:fix` and `npm run format` change files; `npm run check:static` does not. Review fixes before accepting them.

Keep documentation and tests in the same change as behavior. Use English for project artifacts. The [CI definition](.github/workflows/ci.yml) runs checks only; it has no release or report-upload step.
