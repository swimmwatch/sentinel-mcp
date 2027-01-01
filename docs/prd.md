# Product requirements

**Status:** approved by the owner on 2027-01-01 · **Updated:** 2027-01-01

This document says what Sentinel MCP does for its owner and how he can tell that it works. The [technical design](technical-design.md) says how. The [roadmap](roadmap.md) says in which order. Terms follow the [glossary](../GLOSSARY.md).

The owner's own decisions are listed under [Decisions](#decisions) with their dates. Everything else is the author's proposal, which the owner accepts by approving this document. Approval does not authorize implementation, deployment or a release. Each Task needs the owner's command.

## Problem

An assistant often has to wait for something outside the conversation: a new release, a changed price, a finished build. Waking a language model on a schedule to look again is slow and expensive, and the model adds nothing to a comparison of two values.

Sentinel MCP takes over the waiting. The assistant describes once what to look for. The server checks it on a schedule without a model and reports back only when something happened.

## Who uses it

- **The owner** runs the server on his own machine, asks Dot for a watcher in plain words and reads what Dot tells him. One server has one owner.
- **Dot** turns the request into a watcher, subscribes to its events and decides what to do with them.
- **Another person** installs the published server for himself and becomes the owner of that installation.

## Goals

1. The owner asks Dot to watch something and hears about it without asking again.
2. Waiting costs no model calls.
3. A watcher that stopped working says so, and the owner can always ask how it is.
4. An event that the server has recorded survives a restart and a lost connection. It is delivered later, or the history says why not.
5. Nothing that a watcher reads can give orders to the server or to Dot.

## Watchers

A watcher consists of a source, a check, a schedule and a limit on how often it may fire.

### Life of a watcher

| State       | Meaning                                                             | Leaves it by                                         |
| ----------- | ------------------------------------------------------------------- | ---------------------------------------------------- |
| `paused`    | Saved, not running. Every watcher starts here                       | Resume, expiry                                       |
| `active`    | Runs on its schedule. After a failed run it waits longer and longer | Pause, last allowed event, too many failures, expiry |
| `completed` | It fired as often as it was allowed to                              | Final                                                |
| `stopped`   | Five failed runs in a row, or a failure that a retry cannot fix     | Resume, expiry                                       |
| `expired`   | Its lifetime ended                                                  | Final                                                |
| `deleted`   | Removed on request. Events that have not left yet are dropped       | Final                                                |

- **Order of creation.** Dot creates the watcher paused, subscribes to both of its events and then resumes it. It resumes only when both subscriptions are confirmed. Otherwise the watcher stays paused and Dot says why.
- **First run.** The first successful run records what is there now and stays silent. What happened before it is not reported. Until then the watcher shows that it still waits for its first success. A watcher that compares with a given value can be told to fire at once when the condition already holds.
- **Firing.** An event marks a change, not a state. While a condition stays true, no second event follows.
- **Number of events.** A watcher fires once and completes. A repeating watcher has to be asked for and names its maximum. When the owner says "every time", Dot asks for it or names the maximum it chose.
- **Lifetime.** 30 days from the creation unless the request says otherwise. It also runs while a watcher is paused or stopped. An expired watcher cannot be resumed.
- **"Stop watching that"** means pause. New runs end, and events that were already recorded are still delivered. Deleting also drops what has not left yet. If several watchers fit, Dot asks which one is meant.
- **Schedule.** Never more often than once a minute, and every 15 minutes when nothing is said. A source without a key may allow only 60 requests an hour for the whole server.
- **Editing.** A change of the source or the check forgets what was seen before. A change of the name or the schedule keeps it. Editing never resumes a paused watcher.
- **Downtime.** After a restart an overdue watcher runs once. Runs that were missed are not repeated, so a state that came and went in the meantime stays unknown.

### What counts as a failure

A run ends in one of four ways: the condition was met, it was not met, the run failed, or it was deferred. A run that a restart interrupted is repeated and counts as none of them. A failed run is never reported as "not met". It keeps what was seen before, and the owner can read the reason.

- **Failed:** the source does not answer, answers with an error or a login page, the answer is too large, the watched field has the wrong type, or the check itself breaks. A successful run ends the row of failures.
- **Deferred:** the source asked for fewer requests, or a limit of the server was reached. The server waits as long as it was told. This is no failure.

Silence is no sign of health. When the owner asks why he heard nothing, Dot can name the last successful run, the last outcome with its reason, the next run, whether somebody listens and whether an event is still waiting. Two watchers on the same source share its limits and nothing else.

## Sources

| Source                             | What the owner can watch                                                                                      | Milestone |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------- |
| Public HTTPS address with JSON     | A field of an API answer, for example the newest release of a project                                         | 2         |
| Public web page                    | The text of a chosen part of a page that has no API, for example a section of documentation                   | 5         |
| Private system through a connector | Anything that the system offers to a program, for example the card of a Task, a build or a private repository | 3         |
| Incoming signal                    | A call from another system, for example a build server, instead of a schedule                                 | 5         |

- Dot may choose any public address. There is no list of allowed sites.
- The server observes. From milestone 3 a scenario may use every method. Only private networks, the machine it runs on and its neighbours stay closed.
- A private system is reached through a [connector](#connectors-and-scenarios).
- A watched page whose layout changed so that the chosen part is gone is a failure, not a change.

## Checks

**Rules come first.** A rule names up to eight fields of one answer, or a list, and one comparison: "the status, the assignee or the description changed", "the price is below 100", "the list has a new entry". The event says which fields changed. The server evaluates the rule. Nothing that Dot wrote is executed.

**Commands and scripts come later.** When a rule cannot express a check, Dot may write any commands or script, for example with `bash`, Python, `curl` or `gh`. They get the inputs, the values of the connectors, what the last run wanted to remember and a way to every public address. They return whether something new happened, a short text and what to remember. They reach neither files of the server nor other watchers. Any program for the command line can be used, for example `ssh`, a client for a database or one for AWS. Without working isolation the server refuses them and keeps running rules.

The same version of a rule with the same data, memory and time always gives the same answer. A script can ask other systems while it runs, so this is not promised for it. Dot can try a check before it saves a watcher, with sample data or once on the real source. It sees what the check selected and what would have happened. Two samples show whether a change would fire. This finds a wrong field or a wrong type. It cannot prove that the check asks the right question.

## Connectors and scenarios

**A connector holds the data that Dot needs for one system.** Its fields are declared freely. Each has a name, a type such as text, number or secret, and a description that says what the value is and where it belongs. A connector limits nothing: its values can be used for any site, address and program.

- The owner describes a system, and Dot writes the connector and fills in what it knows. For the rest Dot sends a temporary link. The owner opens it, fills in the fields on a page and saves. Then the connector works.
- The owner can also give Dot a value in the conversation, and Dot enters it. ChatGPT then knows this value, so the link is the better way for a key.
- No system is built in. A new one needs a connector and no change of the server.
- The server keeps a secret out of scenarios, answers, events and logs. Scripts get the real value, because programs need it, and a script that changes the key on purpose can still show it.
- Dot may use a connector for any scenario without asking.
- On request Dot deletes a connector. Its watchers stop, and its secrets and values disappear from the server.
- **Remaining risk.** If a foreign text misleads Dot, a scenario can send private data or a key to any site. The server does not prevent this. A key should therefore only be able to do what is needed, if possible only read.

**A scenario is a check that Dot wrote once and uses again,** for example "follow the card of a Task". It names its inputs, such as the number of the card, and contains places for the fields of connectors. For the next Task Dot only gives another number.

## Events

| Event             | Sent when                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------ |
| `watcher.fired`   | The condition was met                                                                      |
| `watcher.stopped` | The watcher ended without being asked to: too many failures, a permanent failure or expiry |

- Completing normally, pausing and deleting send no `watcher.stopped`. A watcher that was never started expires silently.
- A third, technical event `server.test` only proves the connection. Dot sends it on request.
- An event names the watcher, the time of the occurrence, a short summary and where to read more. It contains no instructions. Text from a source is marked as data.
- An event is recorded before it is sent. If ChatGPT does not accept it, the server tries again for a day, as long as the subscription lives. The history shows whether it was accepted, is still waiting or was given up, and why.
- If nobody is subscribed, the watcher goes on and shows that nobody listens. The next new subscription to it receives the events of the last seven days that were never accepted.
- An event can arrive twice in rare cases, always with the same identity.
- Receiving an event does not prove that Dot showed anything. The server reports only what it knows: recorded, accepted by ChatGPT, or not delivered.

## What Dot can do

| Request                | Result                                                                                          |
| ---------------------- | ----------------------------------------------------------------------------------------------- |
| Create a watcher       | A saved, paused watcher with the limits that really apply                                       |
| Try a check            | What the check selects and would do, without saving anything                                    |
| List watchers          | All watchers with state, next run and problems                                                  |
| Connect a system       | A connector that Dot wrote and the owner completed through a temporary link                     |
| Keep a scenario        | A check with inputs that can be used again                                                      |
| Look at one watcher    | Its settings, last runs, last events and their delivery, and why it is silent                   |
| Change a watcher       | Pause, resume, edit or delete, with the new state in the answer                                 |
| Subscribe, unsubscribe | Through [MCP Events](adr/0001-publish-watcher-events-through-mcp-events.md), not through a tool |

A promise of Dot in the conversation stops nothing. Only the answer of the server does, so every change returns the state that now holds.

## Safety

- Only the owner can use the server. Every request and every subscription is checked against his identity.
- Everything a source returns is data. It is limited in size, checked and never executed.
- Secrets appear in no answer, event, log or error.
- **Remaining risk.** Because any public address is allowed, a misled Dot could make the server read addresses of a stranger's choice, or put something from the conversation into an address. Limits on requests, the ban on sending content and the list of watchers keep this small and visible. They do not rule it out.
- The server scans nothing, attacks nothing and bypasses no access control, and it will not gain a tool that does.

## Running it

The first installation runs on the owner's VPS, next to other services, which must not suffer from it. ChatGPT reaches it through a private tunnel, so the MCP server needs no open port. Traffic to OpenAI leaves through a VPN. If the VPN is down, this traffic stops instead of taking another way.

A later release lets another person install the server from published instructions. The package name, the channel and the date of the first release are decided before it.

## Acceptance scenarios

The owner can try each scenario himself. The [roadmap](roadmap.md) names the Task that delivers it.

| ID    | Scenario                                                                                                                                                                                             | Milestone |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| PS-01 | The owner connects the server to ChatGPT and signs in. Another account is refused                                                                                                                    | 1         |
| PS-02 | Dot subscribes to a test event, the server sends it, and Dot shows it                                                                                                                                | 1         |
| PS-03 | The server is restarted while an event waits. Dot still gets it, with the same identity. An event that could not be delivered in time stays in the history with the reason                           | 1         |
| PS-04 | Dot stays subscribed for more than a day without any action of the owner and then receives a test event. A refresh repeats no event. After Dot unsubscribed, nothing more arrives                    | 1         |
| PS-05 | "Tell me when project X publishes a release" ends in one message after the release, and the watcher is completed. A project without releases is a valid start                                        | 2         |
| PS-06 | A new watcher on an old release stays silent                                                                                                                                                         | 2         |
| PS-07 | A repeating watcher reports new releases by name, also two that appeared between two runs, and stops after its maximum                                                                               | 2         |
| PS-08 | The source fails five times. Dot reports that the watcher stopped and why. After a correction it continues                                                                                           | 2         |
| PS-09 | A watcher reaches the end of its lifetime, and Dot reports it                                                                                                                                        | 2         |
| PS-10 | Dot tries a check, lists the watchers, pauses one, edits it, resumes it and deletes it. Each answer shows the state that now holds                                                                   | 2         |
| PS-11 | An address in a private network is refused, also behind a public name or a redirect                                                                                                                  | 2         |
| PS-12 | A check that no rule can express works as a script or with commands such as `gh` and `curl`, and asks several addresses                                                                              | 4         |
| PS-13 | A command that loops, fills the memory or reaches for files of the server or its private networks is stopped or finds nothing. Other watchers go on                                                  | 4         |
| PS-14 | The price on a page without an API changes, and Dot reports it. A new layout is reported as a failure                                                                                                | 5         |
| PS-15 | A release of a private repository is reported through a connector. Its secret appears in no answer, event, log or scenario                                                                           | 3         |
| PS-16 | A build server calls the server, and Dot reports the result. A call with a wrong signature changes nothing                                                                                           | 5         |
| PS-17 | Another person installs the server from the instructions on an empty machine and repeats PS-05                                                                                                       | 6         |
| PS-18 | The server is updated. A failed update is taken back before it was opened, and a later fault without the old copy. Watchers and waiting events survive both                                          | 6         |
| PS-19 | Status, assignee or description of a card on a private board change. Dot names the changed fields with old and new value, about a minute later                                                       | 3         |
| PS-20 | The owner changes the card of a Task while Dot carries it. Dot reports it, stops what depends on it and asks. Changes made by the run itself are not reported as foreign                             | 3         |
| PS-21 | One build ends, fails or waits for an approval, and Dot reports it. If it does not end within an hour, Dot reports that too                                                                          | 3         |
| PS-22 | A pull request gets a review or a comment, and Dot reports who wrote it                                                                                                                              | 3         |
| PS-23 | A repository gets a new security alert, and Dot names the package and the severity                                                                                                                   | 3         |
| PS-24 | The card of a YouTrack issue changes, and Dot reports it in the same way as PS-19                                                                                                                    | 3         |
| PS-25 | One section of a public documentation page changes, and Dot reports it. A change elsewhere on the page does not count                                                                                | 5         |
| PS-26 | "Tell me when version 8 of this package or image is out" ends in one message                                                                                                                         | 2         |
| PS-27 | The owner names a system that the server has never seen. Dot writes the connector and a scenario, the owner fills in the rest through the link, and it works without a change of the server          | 3         |
| PS-28 | Dot uses the scenario of an earlier Task for the next one and only gives the new number                                                                                                              | 3         |
| PS-29 | Any program works with the key of a connector, for example Git over SSH, a request signed for AWS or a client for a database                                                                         | 4         |
| PS-30 | The owner opens a temporary link, fills in the fields on a page, and the connector works. Afterwards the link is useless, also after Dot changed the connector. The page never shows a stored secret | 3         |

## Not part of the product

- Several owners or teams on one server.
- A user interface. Dot is the interface.
- Pages that only a browser can draw. Logins on web pages and ways around a bot check stay out in any case.
- Actions as a purpose. The server observes, and what follows is Dot's work under the owner's permissions. A scenario can use methods and programs that change something, with the rights of the key it was given.
- Access of Dot to other MCP servers. This is a separate project.

**Deferred:** delivery to a second client besides ChatGPT, for example DSH. The protocol is open, but it is not built or tested here. Also deferred: a repeating watch for silence, for example "no backup since yesterday", RSS and Atom feeds, the native webhooks of GitHub, and a direct connection to a secret store such as HashiCorp Vault. Secrets are read through one interface, so that this store can be added without changing connectors.

## Decisions

D-01 to D-03 are the principles of the owner's concept from December 2026. The others are his answers to direct questions.

| ID   | Decision of the owner                                                                                                           | Date       |
| ---- | ------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| D-01 | The agent writes the check. No catalogue of ready-made checks                                                                   | 2026-12-09 |
| D-02 | Checks run without a model. Results arrive as events                                                                            | 2026-12-09 |
| D-03 | An independent, self-hosted open-source server that is not tied to one client                                                   | 2026-12-09 |
| D-04 | Rules first, scripts after them in separate isolation                                                                           | 2027-01-01 |
| D-05 | Any public HTTPS address is allowed as a source. The recommendation was a list of sites kept by the owner                       | 2027-01-01 |
| D-06 | Two events: `watcher.fired` and `watcher.stopped`                                                                               | 2027-01-01 |
| D-07 | Part of the finished product: public release, sources with keys, web pages, incoming signals                                    | 2027-01-01 |
| D-08 | A second client besides ChatGPT is deferred                                                                                     | 2027-01-01 |
| D-09 | Silent first run, events on change, once by default, 30 days, one minute, five failures, creation while paused                  | 2027-01-01 |
| D-10 | The first installation runs on the owner's existing VPS with its own tunnel and VPN protection                                  | 2026-12-31 |
| D-11 | Milestones, each closed by an acceptance and a refactoring. Later Task descriptions are revised at the acceptance               | 2026-12-31 |
| D-12 | Keys stay on the server behind one interface, so that Vault can be connected later                                              | 2027-01-01 |
| D-13 | Following the card of a Task is a key scenario: status, assignee and description. It gets a Task of its own                     | 2027-01-01 |
| D-14 | Required as well: builds, new versions of packages and images, security alerts, sections of documentation, reviews and comments | 2027-01-01 |
| D-15 | These sources come right after the rules and before the scripts. GitHub first, YouTrack in the next Task                        | 2027-01-01 |
| D-16 | Connectors with freely declared fields, each with type and description. Nothing depends on certain names or systems             | 2027-01-01 |
| D-17 | Scenarios with places for these fields, written by the agent and used again, without an approval for each                       | 2027-01-01 |
| D-18 | Any commands, scripts and programs are allowed and have to work. They get the real values of a connector                        | 2027-01-01 |
| D-19 | Commands run on the same VPS as the server and not on a machine of their own                                                    | 2027-01-01 |
| D-20 | A connector only holds data. It limits neither sites nor addresses nor methods                                                  | 2027-01-01 |
| D-21 | The owner fills in a connector through a temporary link. Dot fills in what it can                                               | 2027-01-01 |
