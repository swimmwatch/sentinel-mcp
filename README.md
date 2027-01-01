# Sentinel MCP

Sentinel MCP is intended to run deterministic watcher scripts in isolation and deliver validated events to Dot. Today it is an early foundation: the `sentinel-mcp` command serves MCP over stdio and stops cleanly, but offers no tools. [MCP Events](docs/engineering/events.md) is wired into the server without event types. There is no script executor, delivery to Dot or security sandbox yet.

## Verify the workspace

Use Node.js 24 and npm 11. From the project root:

```sh
npm ci --ignore-scripts
npm run check
```

The check covers types, lint, formatting and tests. It then packs the module, installs it offline in a temporary project and connects an MCP client to the installed command.

## Run the server

```sh
npm run build
npm start
```

The server waits for an MCP client on stdin and answers on stdout. It stops when the client closes the input or on `SIGINT` or `SIGTERM`. Diagnostics go to stderr as JSON lines. Set `SENTINEL_MCP_LOG_LEVEL` to `debug`, `info`, `warn` or `error`. The default is `info`.

To connect a client, use the command `node` with the absolute path to `dist/cli.js`. `npm run dev` runs the source without a build.

## Where to work

- [Product requirements](docs/prd.md), [technical design](docs/technical-design.md) and [roadmap](docs/roadmap.md): what is going to be built, how, and in which order.
- [Contributor guide](CONTRIBUTING.md): development loop and project layout.
- [Development and CI](docs/engineering/development.md): commands, CI jobs, dependencies and publication checklist.
- [Testing guide](tests/README.md): focused suites, worker limits and reports.
- [Security boundaries](SECURITY.md): what a future implementation must demonstrate.
- [MCP Events rules](docs/engineering/events.md): how watchers publish events and what delivery to Dot requires.
- [MCP server rules](docs/engineering/mcp-server.md): acceptance scenarios for transports, processes and shutdown.
- [Project workflow](WORKFLOW.md): how a Task goes from its card to the main branch. [Issue tracker](docs/agents/issue-tracker.md) says where its files lie. [Domain docs](docs/agents/domain.md) explains when to add terms and decisions.

## License

Copyright 2026 Dmitry Vasiliev. Sentinel MCP is licensed under the [Apache License 2.0](LICENSE).

The skills in `.agents/skills/` are the work of Matt Pocock and keep their [MIT License](.agents/skills/LICENSE-mattpocock), except `ticket-self-check` and `reconcile-tasks`, which belong to this project.
