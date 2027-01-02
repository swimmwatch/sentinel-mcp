# Sentinel MCP

Sentinel MCP is intended to run deterministic watcher scripts in isolation and deliver validated events to Dot. The `sentinel-mcp` command serves MCP over stdio by default and supports explicit, owner-only HTTP on loopback. Stdio offers no tools and its [MCP Events](docs/engineering/events.md) list is empty. Authorized HTTP clients can use `server_test` to record a test Event and discover the `server.test` descriptor. Callback destinations remain closed. There is no script executor, live delivery to Dot or security sandbox yet.

## Verify the workspace

Use Node.js 24.15 or later in the Node 24 line and npm 11. From the project root:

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

### Optional loopback HTTP

Run `npm start -- --help` for the HTTP settings. Once those settings are supplied, `npm start -- --http` starts HTTP instead of stdio. The MCP and health listeners use different loopback ports; this command does not set up a sign-in provider or make either port public.

Set `SENTINEL_MCP_DATABASE_PATH` to an absolute path on a local disk in an existing private directory controlled by the account that runs the server. Keep the database and its SQLite side files together. On POSIX, use the directory's canonical path and ancestors that other accounts cannot replace; the server checks the path and permissions. On Windows, the operator must configure directory access permissions. Only one core can own the database at a time. Default stdio, help and version do not open it.

The MCP listener serves OAuth protected-resource metadata without a token. Only a verified bearer access token for the configured owner, resource and scope can reach `/mcp`. The header checks run before body access; the request body limit is 1 MiB and the limit on active exchanges is 16. HTTP discovery uses MCP revision `2026-07-28`, without sessions or an older handshake bridge.

The single `server.test` descriptor is webhook-only. It has no filter or replay, and its payload schema accepts only a server-generated `summary` string. The same owner gate protects Events discovery and requests. No callback address is approved in this build, so callback-bearing requests are refused before contacting any destination or using subscription state. The server sends no event.

The authorized `server_test` call takes no arguments and returns only the opaque `eventId` as structured success. The ID confirms a committed recording, even when nobody is subscribed; it does not confirm delivery. The same store admits at most one confirmed test recording per rolling minute, including after a restart. Default stdio does not expose this tool.

On the health port, `GET /healthz` reports liveness. `GET /readyz` reports local admission readiness only after the database and both listeners are open; it does not check the provider. On stop, readiness falls and admission closes before active work drains. HTTP cleanup uses the shared five-second deadline and releases the database last. SQLite does not wait on a competing lock, but the deadline cannot interrupt synchronous filesystem I/O. The [MCP server rules](docs/engineering/mcp-server.md#streamable-http) describe the acceptance scenarios; tests use synthetic inputs on loopback, not a live sign-in or deployment.

### Local access revocation

With HTTP core stopped, `sentinel-mcp revoke-access` uses the same explicitly selected private database. The command refuses a missing, occupied or unsupported store rather than creating or migrating one. In one transaction it validates the stored subscription records, ends them and records the local access cutoff. An incompatible record leaves both the subscriptions and cutoff unchanged. On a subsequent start, protected requests require otherwise valid owner credentials whose signed issuance is provably later than that cutoff. Protected-resource metadata stays token-free. The command does not change the provider, contact a callback or configure an installation. Do not retry blindly on an unknown write outcome. A cleanup error with `outcome: committed` means access was already revoked.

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
