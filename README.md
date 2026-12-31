# Sentinel MCP

Sentinel MCP is intended to run deterministic watcher scripts in isolation and deliver validated events to Dot. This is a private engineering scaffold. There is no MCP transport, script executor, event delivery or security sandbox yet.

## Verify the workspace

Use Node.js 24 and npm 11. From the project root:

```sh
npm ci --ignore-scripts
npm run check
```

The check covers types, lint, formatting and tests. It then packs the module, installs it offline in a temporary project and loads it. A silent load is the expected result. It does not start a service.

## Where to work

- [Contributor guide](CONTRIBUTING.md): development loop and project layout.
- [Development and CI](docs/engineering/development.md): commands, CI jobs, dependencies and publication checklist.
- [Testing guide](tests/README.md): focused suites, worker limits and reports.
- [Security boundaries](SECURITY.md): what a future implementation must demonstrate.
- [MCP server rules](docs/engineering/mcp-server.md): acceptance scenarios for the future server.
- [Local tracker](docs/agents/issue-tracker.md): specs and tickets stay under `.scratch/`. [Domain docs](docs/agents/domain.md) explains when to add terms and decisions.
