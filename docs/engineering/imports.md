# Import contracts

[eslint.config.js](../../eslint.config.js) holds the policy. [lint-policy.test.ts](../../tests/integration/lint-policy.test.ts) runs allowed and forbidden samples against that same file, so a rule that stops working fails the tests.

| Code       | May import                                                                 | Must not import                                                     |
| ---------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `src/`     | Its own modules, declared runtime dependencies, permitted Node.js modules  | Tests, scripts, development dependencies, modules that execute code |
| `scripts/` | Node.js, development dependencies, other scripts                           | Packages that `package.json` does not declare                       |
| `tests/`   | Everything above. Distribution tests use the packed module, not the source | Packages that `package.json` does not declare                       |

The subscription database owner is the only module that imports `node:sqlite`. SQLite is a release candidate on the declared Node.js range, but the pinned compatibility rule still marks the module itself experimental. The lint configuration exempts only that module reference in the database owner. The rule still checks individual APIs and remains unchanged elsewhere; the import policy test covers both boundaries. This does not change the execution ban.

## No code execution in the host

Watcher scripts are untrusted, and the isolation boundary has not been chosen. Until it is, lint rejects these in `src/`:

- `node:child_process`, `node:cluster`, `node:module`, `node:vm` and `node:worker_threads`;
- `eval`, `new Function` and dynamic `import()`;
- `process.stdout`, which belongs to the protocol transport.

`src/cli.ts` is the only exception for stdout. It passes the process streams on, prints help and version, and ends the process if a leaked resource keeps it alive. The execution ban still applies to it.

When an accepted decision defines the boundary, allow the required module only in the file that implements it. Add an allowed and a forbidden sample to the test. Do not disable the rule inline.

## Limits

Lint reads direct imports and known syntax. It does not see modules reached through a dependency, `process.getBuiltinModule()` or a renamed `process` object. It prevents accidents and is not a security boundary.

`src/` is a flat set of modules. The entry point calls the command, and the command calls the server. `logger.ts` and `resources.ts` import no other project module. Add layers to the policy together with the decision that introduces them.
