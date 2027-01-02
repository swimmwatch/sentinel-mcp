# Technical design

**Status:** approved by the owner on 2027-01-01 · **Updated:** 2027-01-01

This document says how Sentinel MCP meets the [product requirements](prd.md). Hard decisions get a record in [docs/adr](adr/). The rules for writing code stay in the [engineering guides](engineering/development.md).

How sure a statement is:

- **Verified**: seen in a local probe or in the installed version.
- **Seen live**: observed with ChatGPT in an earlier private prototype, not with this server.
- **Documented**: taken from the documentation of a vendor.
- Everything else is a choice of this design. A Task may correct it with evidence. This holds for every number.

## 1. Parts

One npm package provides every part. Each part is its own process with its own rights. The part that talks to ChatGPT reads no foreign pages, and the part that reads them holds no subscriptions.

```text
Dot ── ChatGPT ── private tunnel ──> core ── HTTPS through the VPN ──> ChatGPT callback, sign-in keys
                                      │
                 Unix sockets         ├──> gateway ── HTTPS ──> any public address
                                      │       │ values of a connector
                                      │       v
                                      ├──> runner ── any protocol ──> any public address
 browser of the owner, other systems ─┴──> receiver  (page for connectors, later signals)
```

| Part       | Does                                                                                  | Has                                                                            | Has not                                                      | From milestone |
| ---------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------ | -------------- |
| `core`     | MCP, sign-in check, schedule, limits, comparisons, database, delivery                 | The only access to the database                                                | Access to sources, execution of scripts                      | 1              |
| `gateway`  | Sends the requests of rules, selects the answer, holds the secrets and hands them out | Outbound HTTPS, from milestone 3 the secrets                                   | Database, subscriptions, tunnel                              | 2              |
| `runner`   | Runs the commands and scripts of a scenario, a new one for each run                   | CPU and memory within limits, public network, the values of its connectors     | Private networks, database, Docker, other connectors         | 4              |
| `launcher` | Starts and ends a runner, nothing else                                                | Access to Docker                                                               | Network, secrets, database, options from the core            | 4              |
| `receiver` | Serves the page for connectors, from milestone 5 checks signed calls                  | A public name, a way to write values, from milestone 5 the keys of its senders | Database, all other stored secrets, tunnel, outbound network | 3              |

- The helpers keep no state. If one is missing, the runs that need it fail with a clear reason, and everything else goes on.
- **Sockets.** Each pair of core and helper has its own directory, socket and user. No helper can reach the socket of another one. One bounded JSON frame goes each way. The receiver starts a conversation with the core and the gateway, on sockets that accept nothing but a signal or the values of an open link. A run has one socket to the gateway, which gives it its values and takes its result. A script never sees the socket of its supervisor.
- **Trust.** The core asks, and a helper answers only the question of that connection. The answer has a strict type. Which watcher, revision, event and callback address are concerned is decided by the core alone. A hostile helper can therefore lie about what it saw. The gateway can also lose the secrets it uses.
- **Stdio** stays for local use and development, with a database of its own. It offers the tools. Event types are announced for webhook delivery only, so a stdio client does not wait for events that never come.

## 2. Transport and protocol

- Streamable HTTP through `createMcpHandler` of the SDK and the adapter `@modelcontextprotocol/node` on `node:http`. No web framework and no sessions. The listener binds to loopback.
- `Host`, `Origin` and, for `/mcp`, the token are checked before the body is read. The metadata for the sign-in is readable without a token, as the standard demands. Bodies are limited to 1 MiB in the adapter and in the SDK, and at most 16 requests run at the same time.
- **Seen live:** ChatGPT opened the connection with `server/discover` and revision `2026-07-28`. The SDK serves Events only on that revision (**verified**). A bridge for the older handshake is built only if the live check shows that ChatGPT needs it.
- The stop order is: refuse new requests, stop the schedule, wait for running work within a limit, close the connections, close the database.

## 3. Sign-in

- The server is an OAuth resource server. An external provider signs the owner in and issues short-lived tokens. The server stores no password and issues nothing.
- A request needs a token with the configured issuer, audience and scope, a valid signature and time, and the one configured owner as its subject. Anything else gets `401` or `403` without a hint for a stranger.
- The SDK provides the metadata for protected resources and the bearer check. Signature and key handling come from the library `jose`.
- Whoever holds a valid token acts as the owner. Revoking it at the provider does not end the subscriptions that exist. In an emergency the owner stops the core and runs `sentinel-mcp revoke-access`. It ends all subscriptions and refuses every token that was issued before. Nothing is sent until the owner signed in again and Dot subscribed again.

## 4. Data

SQLite through `node:sqlite`, one file on a local disk, WAL with `synchronous=FULL`. The module is a release candidate since Node.js 24.15 (**documented**), so `engines.node` rises to that version. With `locking_mode=EXCLUSIVE` a second process is refused, and the owner process can still make a copy (**verified**).

| Table           | Holds                                                                                                  |
| --------------- | ------------------------------------------------------------------------------------------------------ |
| `watchers`      | Definition, revision, state, last successful observation, remaining events, failures, next run, expiry |
| `runs`          | Claim, revision, start, end, outcome, reason, size. No content of the source                           |
| `events`        | Event ID, type, watcher, time of occurrence, exact payload                                             |
| `subscriptions` | Owner, type, filter, callback address, current and previous secret, generation, expiry                 |
| `deliveries`    | One row for each event and subscription generation: attempts, next attempt, outcome                    |
| `hosts`         | Requests in the current windows and the time before which a host must not be asked again               |
| `signals`       | From milestone 5: accepted calls by source and ID                                                      |

- **Claim.** A run starts with a short transaction that records it with the revision of the watcher. After a crash an open claim becomes `interrupted`. It changes nothing. The watcher runs again at once, or at its next planned time if the run [may have changed something](#7-commands-and-scripts).
- **Settlement.** One transaction records the outcome, the new observation, the counters, the event and its deliveries. Either all of it exists or nothing. No network call happens inside a transaction.
- **A result counts only** if the claim, the revision and the state `active` still hold, the lifetime has not ended and events remain. Expiry wins when both fall together. Otherwise only the run itself is recorded.
- **Event ID.** Derived from an installation ID, the watcher, the type and a counter in the watcher that grows in the settlement. A run that is repeated after a crash gets the same ID. Edits and retries do not change it. A new look at a source after a crash may of course find something else. Watcher IDs are never used again.
- **Retention.** Runs: 30 days and at most 100 per watcher. Events and deliveries: 90 days. A final watcher disappears 90 days after its end. Removal happens in small portions.
- **Full disk or failed write.** The server reports itself as not ready, accepts nothing new and confirms nothing that is not stored. It never deletes waiting events to gain space.
- The whole directory with the files of the WAL lies in one private volume. Waiting for a lock, checkpoints and removal are kept short, and their delay for other requests is measured.
- The directory belongs to the service user. Secrets of subscriptions lie in the database, so a copy is as secret as the server.

### Changes of the schema

- Migrations are numbered, go forward and only add. Whether the previous version can work with the result is tested with data that the new version wrote.
- **Update:** stop the core, copy the database, start the new version in a check mode that accepts and sends nothing, then open it.
- **Way back.** Before opening: restore the copy. After opening: start the previous version on the current database if that test passed, otherwise correct forward. Restoring an old copy later would lose events and revive ended subscriptions. It remains for a damaged database only. It renews the installation ID and ends all subscriptions.

## 5. Schedule and runs

```text
paused ──resume──> active ──last event──────────────────> completed
  ^                 │  └────5 failures or a permanent one──> stopped ──resume──> active
  └─────pause───────┘
paused, active, stopped ──end of the lifetime──> expired
any state ──delete──> deleted
```

- `watcher.stopped` is published when a watcher becomes `stopped` or `expired`. A watcher that was never resumed expires silently. Expiry does not wait for the next run: one transaction changes the state and records the one event.
- One loop takes due watchers fairly in the order of their time. A watcher never runs twice at once. At most two requests and one evaluation run at the same time. At most 64 watchers are active and 200 exist.
- The next run is planned from the end of the last one, with a fixed small offset for each watcher. After a restart each overdue watcher runs once, spread over time.
- Outcomes: `met`, `not_met`, `failed`, `deferred`, `interrupted`. Only the first two change the last observation and reset the row of failures. `deferred` means that the source or our own limit asked to wait.
- After a failure the watcher waits 1, 5, 15 and 60 minutes, or its own interval if that is longer. The fifth failure in a row stops it. A refused address or a wrong type stops it at once. A resume clears the failures, not the remaining events and not the lifetime.
- A run has 20 seconds in total, a run of commands at most 60 or what the owner allows, if its scenario says so. Cancelling it reaches the helper. A helper that does not confirm the end is taken out of use until it restarted.
- Durations are measured with the monotonic clock, points in time are stored in UTC. If the clock lies before the last stored time, or jumps by more than an hour while the server runs, the server is not ready. It then sends, ends and removes nothing until the time is plausible again or the owner restarts it.

## 6. Sources and rules

### Reading a source

The gateway gets one address, the kind of content and what to select. For a rule it makes one request and answers with exactly one of: the selected fields, each as a value or `missing`, the entries of a list, `notModified`, a redirect, or a failure with a reason.

- **Address.** `https` on port 443, without user name, at most 2,048 characters. Until milestone 3 Dot sets no header, no body and no method. From milestone 3 a scenario may set method, headers, body and port, and fill them from [connectors and inputs](#connectors-milestone-3).
- **Private networks.** The gateway resolves all IPv4 and IPv6 addresses of the name. That a name has no address of one kind is normal, a failed lookup is a failure. If one address is not public, the request is refused. It connects to exactly the address it checked, without proxy, and verifies host name and certificate. `net.BlockList` and `URL` of Node.js recognised all listed private, mapped and translated forms in a local probe (**verified**), so no library is added.
- **Second wall.** A check in the process cannot know where the machine routes an address. The network rules of the gateway therefore refuse everything except TCP to public addresses and name resolution at the configured server. They also refuse the addresses of the machine itself, its VPN and its provider, before and after an address translation. IPv6 stays closed until it is proven to follow the same rules. Dot can choose addresses only after this was tested on the target machine.
- **Redirects.** The gateway reports them and follows none. The core counts the next step, checks the address like a new one and allows at most two. Only a `GET` is continued, and a secret is not sent on to another host. Any other redirect is a failure.
- **Way out.** The gateway leaves directly from the machine and not through the VPN. A burst of requests then uses no part of the VPN, which was seen losing packets. Both still share the machine. Sources see the address of the machine. There is no automatic change to another way.
- **Limits of one request.** 1 second for the name, 5 seconds in total, 1 MiB of JSON, 2 MiB of a web page, 16 KiB of headers. A truncated answer is a failure.
- **Limits of use.** The core counts before each request, also for tests and redirects: 60 a minute for the server, 6 a minute for each host, or 30 with a connector, and 10,000 a day without a connector. They protect the machine and the other side from too many requests and not certain sites. The counters survive a restart. The owner can change each limit in the configuration. Requests inside of a command are not counted. Who reaches a limit is `deferred`.
- **Politeness.** The server names itself and the project in `User-Agent`, uses `ETag` and `Last-Modified`, and obeys `Retry-After`. An unchanged answer counts as successful if the same address, connector and selection were observed before.
- `401`, `403`, `404`, a login page and a check for robots are failures. The server does not try to get around them.

### Rules

A rule selects up to eight named fields from one answer and has one comparison. The gateway selects, the core compares with the last successful observation. Trying a rule uses the same code and the same limits.

- **Field, JSON:** a path of up to 16 steps. A step is a key, a position, or a match such as `{ "name": "Status" }`, which takes the one element of a list with this value. No match or two matches is a failure.
- **Field, web page**, from milestone 5: a restricted CSS selector that matches exactly one element, or a section: a heading, found by its ID or by the ID or name of an anchor inside it, and the text up to the next heading of the same or a higher level.
- **List:** a path to the list, the key that holds the ID, and up to four fields of an entry that are shown, for example a name and a severity.

| Comparison                | Looks at           | Fires when                                                                          |
| ------------------------- | ------------------ | ----------------------------------------------------------------------------------- |
| `changed`                 | One or more fields | At least one of them differs from the last observation                              |
| `appeared`, `disappeared` | One field, JSON    | The field is there now and was not, or the other way round                          |
| `equals`                  | One field          | The value becomes equal to the given one                                            |
| `compare`                 | One field          | The number or version becomes less, at most, at least or greater than the given one |
| `contains`                | One field          | The text begins to contain the given words                                          |
| `new_item`                | A list             | The list holds an ID that the last observation did not hold                         |

- Every event names all selected fields that changed, not only the one that was compared. A build that ends therefore reports its status and its result together.
- There is no expression language, no pattern and no combination of comparisons. What does not fit is a case for a script.
- Values keep their type. `null` is a value, a missing field is `missing`, and a wrong type is a failure. For the comparisons with a given value `missing` means "not met". A field can be a list of simple values, or of elements with the key that holds their ID. It is compared as a set of these IDs, so another order or a new display name is no change. An ID that appears twice is a failure.
- `fireIfAlreadyMet` exists for `equals`, `compare` and `contains` only. The event then shows the current values of all selected fields, without previous ones.
- `new_item` means new to the list that was read, not newly created. The answer is one page. If the system says that there are more pages, a trial shows it, and the list has to be ordered newest first. A longer list in another order needs a script.
- Values are limited to 8 KiB, lists to 128 items, JSON to 32,768 nodes and 24 levels. A text up to 256 KiB is compared by its fingerprint. If the old or the new one is longer than 8 KiB, the event says only that it changed. More is a failure.

| Request                                 | Source                                                             | Rule                                                                                                                                      |
| --------------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| New releases on GitHub                  | `https://api.github.com/repos/<owner>/<repo>/releases?per_page=10` | `new_item`, ID `id`, shown `tag_name`                                                                                                     |
| Version 8 of a package                  | `https://registry.npmjs.org/<package>/latest`                      | `["version"]` `compare` at least `8.0.0`                                                                                                  |
| A card of a Task changes, milestone 3   | `{{board.address}}/items/{{input.card}}`                           | `changed` on status, assignees and description                                                                                            |
| A build ends, milestone 3               | `{{repository.address}}/actions/runs/{{input.run}}`                | `status` `equals` `completed`, already met counts, shown with `conclusion`, lifetime an hour. Waiting for an approval is a second watcher |
| A review of a pull request, milestone 3 | `{{repository.address}}/pulls/{{input.number}}/reviews`            | `new_item`, ID `id`, shown `state` and the author                                                                                         |
| A new security alert, milestone 3       | `{{repository.address}}/dependabot/alerts?state=open`              | `new_item`, ID `number`, shown package and severity                                                                                       |
| A section of documentation, milestone 5 | The public page                                                    | `changed` on the section                                                                                                                  |

The list of releases is used instead of the newest one: an empty list is a valid start, and two releases between two runs are both seen. One event names all new entries of a run and counts once. Only entries on the page that was read are seen. "Nothing happened in time" needs no comparison: the watcher gets a short lifetime, and its expiry is an event.

### Web pages (milestone 5)

- One static document with `htmlparser2` and `css-select`, without scripts, images or cookies. A browser is not used: it would execute foreign code and need a large part of the machine.
- The selector allows tag, class, ID and exact attribute, at most four steps. The document is limited to 8,192 elements and 32 levels. Local median for one synthetic page of 150 KB: 3 ms. That hostile pages stay under 250 ms is a condition of the Task. If they do not, parsing moves to a process that can be ended.
- No match, two matches or an empty text is a failure. A changed value counts only after two answers in a row agree, because pages are noisy. The second one is requested in full.
- `robots.txt` is obeyed for web pages.

### Connectors (milestone 3)

A connector holds the data that a scenario needs for one system. It decides nothing and forbids nothing: a scenario may use its values for any site, any address and any method. The server knows no system by name. GitHub, YouTrack and a private API of the owner differ only in their connectors.

**Fields** are declared freely. No name has a special meaning.

| Part of a field | Meaning                                                                                           |
| --------------- | ------------------------------------------------------------------------------------------------- |
| `name`          | Any name that is unique in the connector                                                          |
| `type`          | `text`, `number`, `boolean`, `url`, `choice` with its options, `json`, or `secret`                |
| `description`   | What the value is and where it belongs. Required, because an agent writes scenarios from it alone |
| `optional`      | Whether the connector works without it                                                            |
| `value`         | The value. For a `secret` only whether one is stored and who entered it                           |

- **Creation.** Dot writes the connector with `connector_save` and fills in everything that it knows or can find out. If a value is missing, the answer contains a temporary link for the owner. As soon as every required field has a value, the connector works. There is no further confirmation.
- **The link** opens a page with the fields and their descriptions. The owner fills in what is missing, may correct the rest and saves. The link is a long random text, belongs to exactly this connector in this revision, lives for 30 minutes and ends with the first save. Opening it does not use it up. If Dot changed the connector in the meantime, the page refuses to save and asks for a new link, so a value never lands in a field that the owner did not see. The link can write and never read a secret: of a stored one the page shows only that it exists. Dot asks for a new link at any time, for example to replace a key.
- **Dot can fill in a secret too,** if the owner gave it in the conversation. ChatGPT then knows this secret, and the page and `connector_list` say that it did not come through the page. The core passes it on to the gateway and stores it nowhere. The description of the tool recommends the link.
- **Changes.** Every save makes a new version of all values. The gateway stores the secrets of this version first, then the core makes the version valid in one transaction. Until then the old one counts, so an address and its key always belong together. A new version works from the next run on.
- **Removal.** Dot deletes a connector on request. If watchers use it, the answer names them, and with `stopWatchers` they stop at once with this reason. Open links end, and a run that is using the connector is stopped. Requests, settlements, answers of tools and deliveries compare the access number of every connector that a run used, so a late result changes nothing. Its secrets, and stored observations, `state` and values that came from it, are deleted, and events that have not left are cancelled. Secrets lie outside of the database, so an older copy does not bring them back. The list of deleted connectors is applied to a restored copy before anything is read or sent. What ChatGPT already received cannot be recalled.

**What this leaves open.** Dot reads foreign pages and writes scenarios. If a foreign text misleads it, a scenario can send the data of a private system or a key to any site, and the server does not stop it. The owner accepted this for full freedom. What remains is a key that can do little, the list of scenarios, and the removal of a connector.

### The page for a connector

- The `receiver` serves it. It is the only part that answers calls from outside, and it reads neither the database nor a stored secret. Only from milestone 5 on does it read the keys of the senders of [signals](#10-signals). From outside exactly two things can be reached: this page and, later, the addresses for signals. Everything else is refused, also when a proxy passes it on.
- The core checks the link and allows one save. The secrets then go directly to the gateway, and the rest to the core. Without a valid link the page shows nothing about a connector. Neither a secret nor the link appears in a log. The link stands behind the `#` of the address and is sent only in the body of a request, so that no proxy on the way records it.
- The page loads nothing from other sites, is never cached and shows names and descriptions as plain text. `Host`, `Origin`, size, time and the number of attempts are limited before anything is passed on.
- **Public name.** The browser of the owner has to reach the page over HTTPS, and the tunnel of ChatGPT does not carry it. The operator provides a name that leads to the one port of the receiver and to no other part. Without one, the page is reached through an SSH tunnel to the local port.

### Scenarios (milestone 3)

A scenario is a check that an agent wrote once and uses again, for example "follow the card of a Task". A watcher is a scenario with its inputs and its schedule.

| Part                  | Meaning                                                                                                           |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `name`, `description` | What it is for, so that Dot finds it the next time                                                                |
| `inputs`              | Fields with the same types and descriptions as in a connector, without `secret`. For example the number of a card |
| `check`               | A request with a [rule](#rules), or from milestone 4 [commands and scripts](#7-commands-and-scripts)              |
| `defaults`            | Interval, number of events and lifetime                                                                           |

- **Placeholders.** `{{connector.field}}` and `{{input.name}}` can stand anywhere in the address, the headers and the body of a request, and in the variables of a command. A scenario can use several connectors. Names and types are checked when the scenario is saved, values when a run starts.
- **Encoding.** A value is encoded for its place, so that a strange character cannot add a parameter, a header or a second command. An address may come as a whole from a field of the type `url`. Text of a script takes no placeholder. It reads the variables or `input.json`.
- The stored scenario holds placeholders and never values. Dot can show it to the owner as it is.
- A watcher keeps the revision of the scenario with which it was started. An edit of the watcher takes a newer one.
- Until milestone 3 a watcher carries its check directly. The structure is the same, so nothing has to be changed later.

### Secrets

Secrets are read through one interface ([ADR 0005](adr/0005-give-scripts-the-real-values-of-a-connector.md)):

```ts
interface SecretStore {
  /** Return the current value of one secret field, or fail with `missing` or `unavailable`. */
  read(connector: string, field: string, signal: AbortSignal): Promise<string>;
}
```

- The core never holds a secret. For a rule it names the field, and the gateway puts the value into the request. For commands the gateway hands the values to the run itself.
- The first implementation reads one file per secret from a private directory, at most 8 KiB, for every use. Replacing the file at once, by renaming, was never seen half-written in a local probe (**verified**).
- A secret that cannot be read makes the run fail with this reason. The request does not leave without it.
- **Kept out of sight.** If an answer, a result or an error contains a secret, also encoded in a common way, the gateway cuts it out before anything else sees it: as it is, in base64 and as it stands in an address. So a key that was entered on the page does not end up in the conversation by mistake. A script that changes the key on purpose, for example writes it backwards, is not recognised.
- Names of connectors and fields are never used as names of files. The store uses IDs of its own.
- **Two gateways.** The one for requests without a connector has no secrets. The second one has the secrets of the connectors. Whoever takes the second one over has them, and the owner has to replace them at the systems they belong to.
- **Vault, later.** A connector is a set of names and values, as an entry of the key-value store of Vault is. Vault Agent can write such entries to files and refresh them (**documented**), which works with the first implementation. Asking Vault directly is an implementation and a Task of its own. The tests of the interface also run against a fake remote store that is slow, fails and is cancelled.
- Not covered: the credential of the tunnel and the key of the VPN, because foreign programs read them, and the secrets of subscriptions, which ChatGPT supplies and the database holds.

## 7. Commands and scripts

A scenario may run any command, script and program for the command line: files with their content, a command line and variables of the environment. `bash`, `curl`, `jq`, `git`, `gh`, `ssh`, `python3` and `node` are in the image of the runner. The owner can name an image of his own with more programs.

- **Input.** Inputs and fields arrive as variables and as `input.json`, together with `state`, what the last successful run wanted to remember. They are never pasted into the text of a script.
- **Secrets** arrive as their real values, in variables or in files that only this run can read, as SSH needs them. The gateway hands them over on a socket that belongs to this run. The core has told it before which connectors in which version this run may have. The socket allows one handover and one result and no question for anything else. The values never stand in the settings of the container, where Docker would show them. Neither the core nor the launcher sees them.
- **Result.** The command writes `result.json`: `{ fire, summary?, values?, state? }`. It comes back through the gateway together with the output. The gateway cuts secrets out of all of it before anything is stored or shown. `fire` means "something new happened". The script sees what was before and decides that itself. The first successful run never fires. An exit code other than 0, a missing or a wrong result is a failure and never "not met".
- A command is not promised to give the same answer twice, because it may ask other systems. A rule is.
- A run that was interrupted is not repeated at once if it may have changed something outside. This holds for commands and for requests with another method than `GET`. The next planned run goes on.

### Network of the runs

- A run reaches every public address with every protocol: HTTPS, SSH, databases, WebSockets, streams. There is no proxy and no certificate of our own in between.
- **Closed are only private networks:** the machine itself, also under its public addresses, its containers, its VPN, its provider and every other private or special range. This holds for every protocol over IPv4, and for IPv6 as a whole until the same is proven for it. It protects the other services of the machine and not the sites outside. Names are resolved by a public server and not by the one of Docker, which knows the other containers.
- The runs use the network of a small container that sets this filter and does nothing else. A run has no right to change it. Before every run the launcher checks that exactly this network has the filter. Without it, for example after a restart, no run starts.
- Speed and new connections are limited, so that a download does not hold up the delivery of events. SNT-38 measures which delay is acceptable and sets the numbers.
- **Verified** on a local machine with an unprivileged container in such a network: HTTPS and SSH to public hosts worked without any setting. A service on the host and the metadata address of a cloud provider were reachable before the filter was set and closed after it. An empty run took about 0.2 seconds. **Not yet tested:** the public addresses of the VPS itself, UDP and the networks of its other services. SNT-43 does this.
- **Not possible:** programs that need root, Docker or a kernel module, a window or a sign-in by a person, and everything that runs longer than the limit.

### Isolation

- **Candidate:** a new container for every run, without capabilities, with a read-only image and an empty directory in memory. It is removed after the run together with everything that was started in it.
- Only a small `launcher` may talk to Docker. The core asks it for a run, and it knows one action: start one of the images that the owner pinned with fixed limits, the network above and the one socket. It takes neither options nor paths from the core. It records every run before it starts and looks for forgotten ones when it starts itself.
- **If a part dies in the middle of a run.** A closed socket does not end a container. The first process of the run therefore ends it at its limit by itself. The launcher, when it starts again, ends forgotten runs before it accepts a new one.
- **Limits:** one run at a time, 20 seconds and at most 60, half a processor, 256 MiB without swap, 64 processes, 64 MiB of files, 50 MiB of traffic, 128 KiB of output, 32 KiB of result, 16 KiB of state. These are the defaults. The owner can raise each of them in the configuration of the server, and a scenario names what it needs within that.
- If the end of a run cannot be confirmed, the runner is out of use until the owner looked at it. If the isolation cannot be proven at the start, commands are refused, and rules go on.
- **Place.** Commands run on the same VPS as the rest, by decision of the owner. The kernel is therefore shared with the other services there: a container limits what a command can use and see, but a hole in the kernel would reach them too. A Task of milestone 3 measures the candidate on the VPS, as a normal container and with gVisor, which puts a kernel of its own in between. The owner accepts the choice as an ADR before the [ban on code execution](engineering/imports.md#no-code-execution-in-the-host) gets its one exception.

## 8. Events and delivery

The core checks each event against its schema and chooses the subscriptions by type and watcher, because the SDK does neither for our queue. An event has at most 256 KiB. Three types are registered once on the shared registry: `watcher.fired`, `watcher.stopped` and `server.test`. The last one proves a connection and never comes from a watcher. The envelope of the protocol carries the event ID, the type and the time of the occurrence. The data holds:

| Field       | Content                                                                                                                                                                                                                                                                                                                                   |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `watcherId` | The watcher. Also the only filter of a subscription. Absent in `server.test`                                                                                                                                                                                                                                                              |
| `name`      | The name that Dot gave                                                                                                                                                                                                                                                                                                                    |
| `summary`   | One sentence made by the server, without text from the source                                                                                                                                                                                                                                                                             |
| `changes`   | For each selected field that changed: its name, the previous and the current value, each at most 200 characters, marked as untrusted. For a list: up to 10 new entries with their shown fields. Of a text over 200 characters the part around the first difference. If the old or the new one is longer than 8 KiB, only that it changed. |
| `reason`    | Only `watcher.stopped`: `failures`, `permanent_failure` or `expired`                                                                                                                                                                                                                                                                      |
| `remaining` | How often the watcher can still fire                                                                                                                                                                                                                                                                                                      |

### Subscriptions

- **The SDK keeps the subscriptions, the core sends.** The SDK lists the types, sends the challenge, refreshes, rotates secrets and ends subscriptions on top of our table. Its own sender lets only the challenge pass. Types are registered with `emitOnly`, without replay, polling or push, and the code never calls `emit` or `redeliver`. A local run of exactly this split worked (**verified**).
- **Differences between the SDK and the guide of ChatGPT** are handled in one module: `capabilities.events` on HTTP only, a repeated unsubscribe and the code of a failed challenge.
- **Callback addresses.** Only the documented host and path pattern of ChatGPT on port 443. The address is checked before the request reaches the SDK, because the SDK would send the challenge to any public address (**verified**). Challenge and events use the same way of connecting: resolve, refuse if one address is not public, connect to the checked address with the original name in TLS, no proxy, no redirect.
- **A subscription lasts at most 24 hours**, and ChatGPT refreshes it. That it does so is documented and not seen live. The SDK may grant less if the client asks for less (**verified**). A refresh keeps the generation, a new subscription after an end gets a new one.
- Dot needs both types. `watcher_update` with `resume` returns for each type whether somebody listens, and the description of the tool tells Dot to subscribe to both first.
- **Nobody listens.** The watcher goes on and shows `listener: none`. A new verified subscription receives the events of this watcher from the last 7 days that were never accepted, unless the watcher was deleted. Subscription and these deliveries are created in one transaction. A refresh never does this. Each of them has 24 hours from that moment and is skipped if another subscription accepted the event in the meantime.

### Sending

- **Signature.** SDK 2.6.0 puts a random value into `webhook-id`. ChatGPT documents the event ID there. The core signs the unchanged body itself, with the current and, during a rotation, the previous secret. An independent verifier accepted this (**verified**).
- **Right before each attempt**, after the name was resolved, the core reads the subscription again: same generation, not expired, not cancelled, watcher not deleted. A request that has already left cannot be recalled.
- **Retries.** After 5 seconds, 30 seconds, 2, 10 and 30 minutes, then every hour, for 24 hours and not longer than the subscription. Repeated: no answer, `408`, `429` and `5xx`. Everything else ends the delivery as refused. One delivery per subscription is in flight at a time.
- After a crash between sending and recording, the same bytes go out again with the same ID.
- An answer counts only for the attempt that it belongs to. After a restart unfinished attempts are sent again, finished ones never.
- A `2xx` is stored as "accepted by ChatGPT". The server never claims that the owner saw a message.

## 9. Tools

| Tool             | Main fields                                                                                                                              | Returns                                                                                               |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `watcher_create` | `requestId`, `name`, `scenario` with `inputs`, or `source` and `check`, `every`, `maxEvents`, `expiresAt`, `fireIfAlreadyMet`, `purpose` | ID, revision, state `paused`, the limits that apply, the filter to subscribe with                     |
| `watcher_test`   | `scenario` with `inputs`, or `source` or sample data and `check`, `previous`, `now`, `fireIfAlreadyMet`                                  | What was selected and whether it would fire. Without `previous`: what the first run would record      |
| `watcher_list`   | `state`, `cursor`                                                                                                                        | ID, name, source, state, last success, last outcome, next run, remaining events, listener             |
| `watcher_get`    | `watcherId`, `cursor`                                                                                                                    | Settings, whether the first run succeeded, last runs, events and their delivery                       |
| `watcher_update` | `watcherId`, `ifRevision`, one of `pause`, `resume`, `edit`, `delete`                                                                    | The new state and revision, and who listens                                                           |
| `connector_save` | `name`, `description`, `fields` with values, `ifRevision`, `link`, or `delete` with `stopWatchers`                                       | State `complete` or `incomplete`, the missing fields, a temporary link, never a secret                |
| `connector_list` | `name`, `cursor`                                                                                                                         | Description, fields with type and description, values that are no secret, who entered a secret, state |
| `scenario_save`  | `name`, `description`, `inputs`, `check`, `defaults`, `ifRevision`                                                                       | Revision, connectors that it uses, placeholders that could not be filled                              |
| `scenario_list`  | `name`, `cursor`                                                                                                                         | Description, inputs and the watchers that use it. With a `name` also the check                        |
| `server_test`    | None                                                                                                                                     | The ID of the test event that was recorded                                                            |

- Schemas are strict. An unknown field is refused. A repeated `requestId` with the same content returns the watcher that already exists, with other content it is a conflict.
- The descriptions tell the model what fires, what does not, that it must not poll by itself, the order create, subscribe to both types, resume, and that "stop watching" means `pause`.
- `purpose` is a note for the owner. It appears in the tools and never in an event.
- `watcher_test` with a real source makes one observation within the same limits as a run and stores nothing but their use.
- Text from a source is returned in a separate field that is marked as untrusted, and only as far as the check selected it.
- `server_test` can be called once a minute.
- Connectors and scenarios are removed with `delete` in the same tool that saves them. One that is in use is not removed, and the answer names the watchers, unless the call says `stopWatchers`.
- `watcher_test` with sample data uses no network. With a real scenario it sends its real requests, and the description says so.

## 10. Signals

- The receiver, which serves the [page for connectors](#the-page-for-a-connector) since milestone 3, also takes signals. It listens on loopback and uses the same public name. How the public reaches it is the decision of the operator. The project documents the ways and sets up none.
- Every signal source has its own unguessable address and its own key. A call is signed as [Standard Webhooks](https://www.standardwebhooks.com/) describes. This signature covers the ID, the time and the body, so a call can be neither changed nor repeated under another ID. The native webhooks of GitHub sign only the body and are not accepted. GitHub can be watched through its API, and a build can send a signed call with a small documented script.
- At most 256 KiB, JSON only, 5 minutes of difference between the clocks. The core stores the selected value, the ID and a fingerprint of the body in one transaction, and only then the receiver answers `202`. The same call again gets the same answer and changes nothing. Another body with the same ID is refused. Wrong address, wrong key and deleted source look the same from outside.
- A signal replaces the schedule and the fetch. Each accepted call is one observation. It is evaluated with the revision that was current when it arrived, and one transaction applies the result and marks the call as done. So it counts once, also after a restart. If the watcher was changed, ended or deleted in between, the call is closed without an event. There is no silent first run for comparisons with a given value. The others need one observation to compare with.
- While the server is down, calls are not accepted. The sender has to repeat them.

## 11. Installation

- **Form:** one container image for `core`, `gateway` and `receiver`, a second one for `runner`, and a Compose file. The containers of the application are non-root with a read-only root, without capabilities, with limits for processor, memory and processes. Only the VPN container and the one that owns the [network of the runs](#network-of-the-runs) have the right to change their network, and each only its own.
- **Networks.** `core` and the tunnel client of OpenAI share the network of the VPN container. Nothing else is in it. Each `gateway` has its own network. `runner` uses the [network of the runs](#network-of-the-runs). Nothing publishes a port. Only the public name of the receiver leads to the machine from outside.
- **Closed when the VPN is down.** Before the core starts, the rules of this network allow only loopback, traffic inside the VPN and the encrypted connection to the one VPN server. Everything else is refused for IPv4, IPv6 and name resolution, also the network of the host and of other containers. SNT-11 establishes application integration only; live operation and deployment verification are a separate [SNT-12 gate](#13-what-has-to-be-proven-live) and are not established by SNT-11.
- **Tunnel.** The tunnel client connects outwards and has its own tunnel, credential and service. It shares nothing with other tunnels on the machine.
- **Start order:** VPN and rules, core, check of readiness, of the way through the VPN and of a `401` without a token, tunnel. Stopping goes the other way. Both users of the VPN network stop before it is replaced.
- **Budget, to be confirmed by a measurement on the machine:** core 256 MiB, each gateway 128 MiB, a run of commands 256 MiB, each half a processor.
- Secrets are files that only the one service can read. They are neither in the environment nor in the image. Secrets of connectors and keys of senders are read through the [interface for secrets](#secrets).
- Names, addresses and accounts of the owner's installation stay out of this public repository.

## 12. Health and diagnostics

- `GET /healthz` says that the process runs, `GET /readyz` that database, clock and delivery loop work. Both answer on a second local port that the tunnel does not forward.
- Logs follow the [logging rules](engineering/logging.md): chosen scalar fields, no address of a source, no value, no secret.
- What the owner needs to know reaches him through Dot: `watcher.stopped`, and what `watcher_list` shows. Silence alone proves nothing. The time of the last success does.

## 13. What has to be proven live

| Question                                                                                  | Earliest Task | If the answer is no                                                                |
| ----------------------------------------------------------------------------------------- | ------------- | ---------------------------------------------------------------------------------- |
| Do the budgets fit beside the services that already run?                                  | SNT-12        | Smaller limits, or the owner chooses another machine                               |
| Does traffic stop when the VPN is down?                                                   | SNT-12        | No connection to ChatGPT                                                           |
| Does ChatGPT use revision `2026-07-28` with this server?                                  | SNT-12        | Add the bridge for the older handshake in a Task of its own before SNT-16          |
| Does ChatGPT accept our signature and show the event?                                     | SNT-16        | Correct the signature                                                              |
| Does ChatGPT refresh a subscription by itself before it ends?                             | SNT-16        | The owner decides about a longer one. A short test alone does not prove the reason |
| Is a subscription still alive after more than a day?                                      | SNT-16        | The same                                                                           |
| Do two plugins with events work in one conversation with Dot?                             | SNT-16        | The reaction to a card needs another way. Decide before milestone 3                |
| Can commands run beside the other services of the VPS?                                    | SNT-38        | Tighter limits. If that is not enough, the owner decides again with the numbers    |
| Does the owner's browser reach the page for connectors, and does Dot pass the link on?    | SNT-30        | The page through an SSH tunnel                                                     |
| Are the private networks closed to the runs on the VPS, also those of the other services? | SNT-43        | No commands until they are                                                         |

## 14. New runtime dependencies

Each one needs the owner's approval. Approving this design covers this list.

| Package                      | Used for                         | Instead of                                | Milestone |
| ---------------------------- | -------------------------------- | ----------------------------------------- | --------- |
| `@modelcontextprotocol/node` | Streamable HTTP on `node:http`   | Own adapter for streaming and disconnects | 1         |
| `jose`                       | Token signature, key set, expiry | Own cryptographic code                    | 1         |
| `semver`                     | Order of versions                | Own comparison of pre-releases            | 2         |
| `htmlparser2`, `css-select`  | Text of a web page               | Own HTML parser                           | 5         |

The first one brings `hono` with it. The programs in the image of the runner are not packages of the server.
