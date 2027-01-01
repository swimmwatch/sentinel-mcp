# Roadmap

**Status:** approved by the owner on 2027-01-01 · **Updated:** 2027-01-01

The roadmap delivers the [product requirements](prd.md) with the [technical design](technical-design.md) in six milestones. Each Task is one result that the owner can see or use, and one pull request. Its full description is the GitHub issue. This file holds what belongs to all of them: the order, the blockers and who delivers what.

- A Task is blocked only by Tasks whose result it needs.
- The [board](agents/workflow/board.md) starts with this order. The owner may move cards, and then the board counts.
- Every milestone ends with an acceptance and a refactoring, as the [workflow](../WORKFLOW.md#milestones) describes. The first Tasks of the next milestone are blocked by both.
- Numbers are names and not an order. A new Task takes the next free issue number.

## Milestones

| Milestone | What the owner can do then                                                                                  | Tasks in order                                                                 | Acceptance | Refactoring | Needed from the owner before the next one                                                                                                                       |
| --------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ---------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1         | Connect Dot to the server on the VPS and receive a test event, also after a restart and a day later         | SNT-5, SNT-10, SNT-11, SNT-12, SNT-13, SNT-14, SNT-15, SNT-16                  | SNT-17     | SNT-18      | Two or three public projects or services to watch                                                                                                               |
| 2         | Ask Dot to watch something public, get one message when it happens, and manage all watchers                 | SNT-19, SNT-20, SNT-21, SNT-22, SNT-23, SNT-24, SNT-25, SNT-26                 | SNT-27     | SNT-28      | A read-only key for GitHub, a repository with security alerts, a decision about YouTrack, one more system with an API, a public name for the page of connectors |
| 3         | Connect any system through a link, and let Dot follow Task cards, builds, pull requests and security alerts | SNT-29, SNT-30, SNT-31, SNT-32, SNT-33, SNT-34, SNT-35, SNT-36, SNT-37, SNT-38 | SNT-39     | SNT-40      | A check that needs commands or a script                                                                                                                         |
| 4         | Let Dot write commands and scripts for a check                                                              | SNT-41, SNT-42, SNT-43, SNT-44, SNT-45                                         | SNT-46     | SNT-47      | A page without an API, a system that can send a signed call                                                                                                     |
| 5         | Watch a web page or a section of documentation, and let another system report                               | SNT-48, SNT-49, SNT-50                                                         | SNT-51     | SNT-52      | An empty machine and a person for the installation test                                                                                                         |
| 6         | Update the server, take an update back, and let another person install it                                   | SNT-53, SNT-54                                                                 | SNT-55     | SNT-56      | The decision to publish                                                                                                                                         |

After milestone 6 the Task SNT-57 publishes the first release, if the owner decides so.

## Tasks

| Task                                                           | Milestone | Result                                                                | Blocked by     | Delivers                         |
| -------------------------------------------------------------- | --------- | --------------------------------------------------------------------- | -------------- | -------------------------------- |
| [SNT-5](https://github.com/swimmwatch/sentinel-mcp/issues/5)   | 1         | Check the repository with Trivy                                       | —              | Safety of changes                |
| [SNT-10](https://github.com/swimmwatch/sentinel-mcp/issues/10) | 1         | Serve MCP over HTTP to the owner only                                 | —              | Design 2, 3, 12                  |
| [SNT-11](https://github.com/swimmwatch/sentinel-mcp/issues/11) | 1         | Run the core in a container that cannot bypass the VPN                | —              | Design 1, 11                     |
| [SNT-12](https://github.com/swimmwatch/sentinel-mcp/issues/12) | 1         | Install the server on the VPS and connect Dot                         | SNT-10, SNT-11 | PS-01; design 11, 13             |
| [SNT-13](https://github.com/swimmwatch/sentinel-mcp/issues/13) | 1         | Keep subscriptions across a restart                                   | SNT-10         | Design 4, 8                      |
| [SNT-14](https://github.com/swimmwatch/sentinel-mcp/issues/14) | 1         | Send the first signed test event                                      | SNT-13         | PS-02; design 8, 9               |
| [SNT-15](https://github.com/swimmwatch/sentinel-mcp/issues/15) | 1         | Deliver an event in spite of failures                                 | SNT-14         | PS-03; design 8                  |
| [SNT-16](https://github.com/swimmwatch/sentinel-mcp/issues/16) | 1         | Prove the delivery to Dot and correct the design                      | SNT-12, SNT-15 | PS-02, PS-03, PS-04; design 13   |
| [SNT-19](https://github.com/swimmwatch/sentinel-mcp/issues/19) | 2         | Try a rule on sample data                                             | SNT-17, SNT-18 | Design 6, 9                      |
| [SNT-20](https://github.com/swimmwatch/sentinel-mcp/issues/20) | 2         | Read an address without reaching private networks                     | SNT-19         | PS-11; design 1, 6               |
| [SNT-21](https://github.com/swimmwatch/sentinel-mcp/issues/21) | 2         | Try a rule on a public address                                        | SNT-20         | PS-11; design 6, 9               |
| [SNT-22](https://github.com/swimmwatch/sentinel-mcp/issues/22) | 2         | Report a change once                                                  | SNT-21         | PS-05, PS-06, PS-26; design 4, 5 |
| [SNT-23](https://github.com/swimmwatch/sentinel-mcp/issues/23) | 2         | Report every change and go on after a restart                         | SNT-22         | PS-07; design 5                  |
| [SNT-24](https://github.com/swimmwatch/sentinel-mcp/issues/24) | 2         | List, inspect, change and delete watchers                             | SNT-22         | PS-10; design 9                  |
| [SNT-25](https://github.com/swimmwatch/sentinel-mcp/issues/25) | 2         | Keep a bounded history and catch up after a gap                       | SNT-24         | Design 4, 8                      |
| [SNT-26](https://github.com/swimmwatch/sentinel-mcp/issues/26) | 2         | Report a watcher that broke or expired                                | SNT-23, SNT-24 | PS-08, PS-09; design 5           |
| [SNT-29](https://github.com/swimmwatch/sentinel-mcp/issues/29) | 3         | Describe any system as a connector                                    | SNT-27, SNT-28 | Design 6                         |
| [SNT-30](https://github.com/swimmwatch/sentinel-mcp/issues/30) | 3         | Fill in a connector through a temporary link                          | SNT-29         | PS-30; design 6                  |
| [SNT-31](https://github.com/swimmwatch/sentinel-mcp/issues/31) | 3         | Use a rule through a connector                                        | SNT-29         | PS-15; design 6                  |
| [SNT-32](https://github.com/swimmwatch/sentinel-mcp/issues/32) | 3         | Delete a connector with everything that came from it                  | SNT-31         | Design 6                         |
| [SNT-33](https://github.com/swimmwatch/sentinel-mcp/issues/33) | 3         | Write a scenario once and use it again                                | SNT-31         | PS-28; design 6                  |
| [SNT-34](https://github.com/swimmwatch/sentinel-mcp/issues/34) | 3         | Follow the card of a Task on a GitHub board                           | SNT-33         | PS-19                            |
| [SNT-35](https://github.com/swimmwatch/sentinel-mcp/issues/35) | 3         | Follow a build, a pull request and security alerts                    | SNT-33         | PS-21, PS-22, PS-23              |
| [SNT-36](https://github.com/swimmwatch/sentinel-mcp/issues/36) | 3         | Connect a new system without a change of the server                   | SNT-30, SNT-33 | PS-24, PS-27                     |
| [SNT-37](https://github.com/swimmwatch/sentinel-mcp/issues/37) | 3         | Let Dot follow the card of the Task it carries                        | SNT-34         | PS-20                            |
| [SNT-38](https://github.com/swimmwatch/sentinel-mcp/issues/38) | 3         | Choose the isolation for commands on the VPS by measurement           | SNT-27, SNT-28 | Design 7                         |
| [SNT-41](https://github.com/swimmwatch/sentinel-mcp/issues/41) | 4         | Start a run of a command and end it for certain                       | SNT-39, SNT-40 | PS-13; design 7                  |
| [SNT-42](https://github.com/swimmwatch/sentinel-mcp/issues/42) | 4         | Give a command its data and take its answer                           | SNT-41         | Design 7                         |
| [SNT-43](https://github.com/swimmwatch/sentinel-mcp/issues/43) | 4         | Open the public network for commands and keep the private ones closed | SNT-41         | PS-13; design 7                  |
| [SNT-44](https://github.com/swimmwatch/sentinel-mcp/issues/44) | 4         | Give a command the real values of a connector                         | SNT-42, SNT-43 | PS-29; design 6, 7               |
| [SNT-45](https://github.com/swimmwatch/sentinel-mcp/issues/45) | 4         | Let Dot write commands and scripts as a scenario                      | SNT-44         | PS-12, PS-13, PS-22              |
| [SNT-48](https://github.com/swimmwatch/sentinel-mcp/issues/48) | 5         | Watch a part of a web page                                            | SNT-46, SNT-47 | PS-14, PS-25; design 6           |
| [SNT-49](https://github.com/swimmwatch/sentinel-mcp/issues/49) | 5         | Accept only signed calls                                              | SNT-46, SNT-47 | Design 10                        |
| [SNT-50](https://github.com/swimmwatch/sentinel-mcp/issues/50) | 5         | Turn a signed call into an event                                      | SNT-49         | PS-16; design 10                 |
| [SNT-53](https://github.com/swimmwatch/sentinel-mcp/issues/53) | 6         | Update an installation and take the update back                       | SNT-51, SNT-52 | PS-18; design 4, 11              |
| [SNT-54](https://github.com/swimmwatch/sentinel-mcp/issues/54) | 6         | Install a release candidate from the instructions                     | SNT-53         | PS-17                            |
| [SNT-57](https://github.com/swimmwatch/sentinel-mcp/issues/57) | After 6   | Publish the first release                                             | SNT-55, SNT-56 | Public release                   |

The acceptance and the refactoring of a milestone are blocked by all its Tasks. SNT-37 changes only `WORKFLOW.md`. The skill stays as it is. Before claiming SNT-39 and SNT-40, record the PS-20 trial of a small real Task run after SNT-37 merged.

| Acceptance | Scenarios that the owner tries                 | Prepared before the invitation                                                                                                                                                  |
| ---------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SNT-17     | PS-01 to PS-04                                 | A subscription that has lived for more than a day, an event that waits, an extract that shows the state of deliveries                                                           |
| SNT-27     | PS-05 to PS-11, PS-26                          | A public test source that the Session can change, a watcher near its end and one after four failures                                                                            |
| SNT-39     | PS-15, PS-19 to PS-24, PS-27, PS-28, PS-30     | Evidence from the real Task, a build that fails on purpose, a test pull request, a test alert, a private test repository, the public name of the page                           |
| SNT-46     | PS-12, PS-13, PS-29, and PS-22 for a long list | A watcher with a script that already runs on two systems, commands that loop, fill the memory and reach for files and private networks, a test repository that is read over SSH |
| SNT-51     | PS-14, PS-16, PS-25                            | A test page with a price and two sections, a sender, the public way to the receiver                                                                                             |
| SNT-55     | PS-17, PS-18                                   | A person who installed the candidate alone on an empty machine, an update that fails on purpose                                                                                 |

The owner needs about 20 minutes for an acceptance. Waiting times lie before the invitation. PS-24 is tried only if the owner decided about YouTrack by then. Otherwise SNT-36 uses the other system alone, and PS-24 is named as not checked.

| Refactoring      | Looks at                                                                                           |
| ---------------- | -------------------------------------------------------------------------------------------------- |
| SNT-18, SNT-56   | The whole code. SNT-56 also the guides and the decisions                                           |
| SNT-28 to SNT-52 | What changed since the last refactoring and what it calls, above all the borders between the parts |

## Who owns what

One Task introduces each of these. Later Tasks use it and add nothing of their own beside it.

| Subject                                                                                                                                                    | Task   |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| HTTP border, sign-in, stop order, limit of parallel requests, the two health addresses. SNT-13 adds the state of the database, SNT-15 the one of the queue | SNT-10 |
| Image of the application, rights, network rules of the VPN                                                                                                 | SNT-11 |
| Route of a deployment and its way back, measurement of the VPS                                                                                             | SNT-12 |
| Database, lock, migrations, copy, `engines.node`, full disk, callback addresses, `revoke-access`                                                           | SNT-13 |
| Schemas, size and identity of events, signature, the queue with its first attempt                                                                          | SNT-14 |
| Retries, order, ended subscriptions before sending                                                                                                         | SNT-15 |
| Named fields, lists, comparisons and limits of values, also used by the gateway                                                                            | SNT-19 |
| Contract between core and helper, address check, network rules of the gateway                                                                              | SNT-20 |
| Limits of use, `Retry-After`, cancellation of a long tool call                                                                                             | SNT-21 |
| Claim, settlement and states of a watcher, the changed fields in an event, the way create, subscribe to both events, resume                                | SNT-22 |
| Dot leaves the watched object unchanged in response to an event; the event limit is a backstop                                                             | SNT-23 |
| Removal of old data, delivery to a new subscription                                                                                                        | SNT-25 |
| Fields of a connector, interface for secrets                                                                                                               | SNT-29 |
| The page for connectors, its link, the public name                                                                                                         | SNT-30 |
| Places for values, putting a secret into a request, cutting secrets out of answers                                                                         | SNT-31 |
| Access number, deletion with history and copies                                                                                                            | SNT-32 |
| Inputs and revisions of a scenario                                                                                                                         | SNT-33 |
| The one exception from the ban on code execution, `launcher`                                                                                               | SNT-41 |
| Input and result of a command                                                                                                                              | SNT-42 |
| Network of the runs and its filter                                                                                                                         | SNT-43 |
| Handing secrets to a run                                                                                                                                   | SNT-44 |

Each Task also updates the guides, the security boundaries, the list of log events and the test traceability for what it introduces. A deployment of a new part proves its network rules on the target machine before Dot may use it.

## Limits of this plan

- Descriptions of milestones 3 to 6 are drafts. They are read again in full at the acceptance before them and corrected by what was learnt.
- The live check in SNT-16 may change the delivery. Therefore it comes before any watcher is built.
- Deployments of Sentinel MCP need no approval by themselves. The [workflow](../WORKFLOW.md#deployment) says what still does.
