# Sentinel MCP

Sentinel MCP is intended to run deterministic watcher scripts in isolation and deliver validated events to Dot. This is a private engineering scaffold. There is no MCP transport, script executor, event delivery or security sandbox yet.

## Verify the workspace

Use Node.js 24 and npm 11. From the project root:

```sh
npm ci --ignore-scripts
npm run check
```

The check compiles the project, tests the tooling and imports the compiled entry in a temporary directory. A successful import is expected to be silent. It does not start a service.

## Where to work

- [Contributor guide](CONTRIBUTING.md): project layout, imports and quality checks.
- [Testing guide](tests/README.md): focused suites, worker limits and local reports.
- [Security boundaries](SECURITY.md): what a future implementation must demonstrate.
- [Local tracker](docs/agents/issue-tracker.md): specs and tickets stay under `.scratch/`. [Domain docs](docs/agents/domain.md) explains when to add terms and decisions.
