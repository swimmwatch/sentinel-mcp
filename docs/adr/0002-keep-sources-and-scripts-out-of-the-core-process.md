# Keep sources and scripts out of the core process

The process that talks to ChatGPT holds the sign-in, the subscriptions and the way out through the VPN. Watchers need the opposite: requests to addresses that an agent chose, and later commands and scripts that an agent wrote. We therefore run the core, the gateway, the script runner and the receiver of signals as separate processes. Only the core writes to the database. Each helper keeps no state and has only the rights for its one job.

## Considered Options

- **One process.** Simpler to install and to test. A mistake in handling a foreign page would then sit next to all subscriptions and secrets, and a burst of requests would share the connection that delivers events.
- **Scripts in the core with a restricted engine.** `node:vm` and the permission model of Node.js are documented as no protection against hostile code. An engine compiled to WebAssembly is better, but would be the only wall.

## Consequences

- An installation consists of several containers. The published Compose file has to hide this from the operator.
- The core decides, counts and compares. A helper answers one question. A hostile helper can lie about what it saw. The gateway also holds secrets, so whoever takes it over has them.
- Commands need a part that may start containers. It is a program of its own with one fixed action, so that neither the core nor the gateway has access to Docker. Commands run on the same machine as the server, by decision of the owner. Their isolation is chosen in milestone 3 after a measurement and gets its own record.
