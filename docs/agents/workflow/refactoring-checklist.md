<!-- setup-project-workflow 1.3.0 · project: written at the setup, yours to change -->

# Refactoring checklist

Every code rule of [AGENTS.md](../../../AGENTS.md) and the guides in [docs/engineering](../../engineering/) as an item, with what a violation looks like. Items marked + come from what the code itself showed. Whoever changes a rule there changes its item here in the same commit.

**Machine first.** `npm run check` enforces the import contracts, the ban on code execution and on standard output in `src/`, typed promises, complexity, nested calls in conditions, secrets by pattern, the layout, links and script names in the guides, the coverage thresholds and the content of the package. That needs no reading.

**One answer per item and area:** `clean` with the place that shows it, the numbers of its findings, or `n/a`.

| # | Requirement | Violation |
| --- | --- | --- |
| | **A. Architecture** | |
| 1 | To start a transport, `src/cli.ts` calls only `src/command/run-command.ts`, which calls only `src/bootstrap/run.ts`; the bootstrap starts only the selected adapter. `src/mcp/stdio/connection.ts` owns the stdio connection | Bypassing the launch chain or deciding about watchers or events in the entry point |
| 2 | One registry of event types serves every connection and transport | A registry or an event type created per connection |
| 3 | Watcher decisions follow only from explicit observations and inputs | A clock, random value or network read inside a decision |
| 4 | Execution, delivery and transport stay apart; the isolation boundary has one place | A process, callback address or HTTP detail in the code that decides |
| 5 | An exception to a lint contract is one named file with an allowed and a rejected sample | An inline `eslint-disable`; a wider pattern |
| | **B. Reuse** | |
| 6 | The SDK, Node.js and installed packages come before own code | An own parser, retry loop or protocol message that the SDK has |
| 7 | A limit, timeout or protocol name has one owner | The same number or string in two modules, or in code and a test that should import it |
| 8 | A new dependency replaces more than it brings | A package for a few lines |
| 9 | An abstraction has a use today | An option, wrapper or interface for later |
| 10 | Nothing dead stays | An export, script or test helper without a caller |
| | **C. Objects, functions and names** | |
| 11 | A name uses the words of `GLOSSARY.md`; one word per concept | Alert, message or notification for an Event |
| 12 | Calculation stands apart from state and effects | A pure rule that can only be tested through a process or stream |
| 13 | An intermediate result has a name when it is reused or its purpose is not obvious | A name that says nothing; three stages in one expression |
| 14 | A comment gives a hidden constraint or a workaround; a deliberate limit is marked `shortcut:` | A comment that repeats the code or tells its history |
| 15 | Types say what is allowed; `unknown` is narrowed once at the boundary | `any`, a cast or a non-null assertion that hides a case |
| | **D. Data and security** | |
| 16 | Every process, timer, connection and file is acquired through `withResources` | A handle that a failed start, a stop or a disconnect leaves open |
| 17 | + A stop is subscribed before anything starts | A signal lost during the start |
| 18 | Cancellation reaches every wait, and cleanup has its own limit | A promise without the signal; cleanup that can hang |
| 19 | An expected failure has a stable code and keeps its cause; the first error survives a failed cleanup | A plain `Error` for a known case; a swallowed error |
| 20 | Script source, observations, event content and what a script printed are data | Such text in an instruction, a log or an error message |
| 21 | Logs hold chosen scalar fields; the message of a foreign error is not logged | A whole object or `error.message` in a log line |
| 22 | Settings are read and checked once at the start; an error names the field, never the value | `process.env` deeper in the code |
| 23 | Limits exist for input, output, time and number wherever something foreign can grow | An unbounded buffer, list or wait |
| 24 | An event has an ID derived from the occurrence and the time of the occurrence | A random ID; the time of sending |
| | **E. Product surface** | |
| 25 | Standard output holds only protocol messages | Any other line there |
| 26 | A tool or event type is described by what it does and does not prove, with strict schemas | An open schema; a description that promises more |
| 27 | + What the server announces works for that protocol revision | A capability that the client then cannot use |
| 28 | Exit codes, setting names, tools, event types and payloads change only by a decision | A renamed field in a cleanup |
| | **F. Tests** | |
| 29 | Tests assert behaviour through the interface, each rule on one level | A test of a constant, of the folder layout or of the SDK itself |
| 30 | + A test of a guard has an accepted and a rejected sample, and fails when the guard is removed | A rule that never matched, as `#scripts/*` before the policy test |
| 31 | An expected failure names its cause and shows that nothing was left behind | A bare `toThrow()` |
| 32 | No test needs the network, real credentials or the clock of the computer | A sleep that waits for a result |
| 33 | + A test that starts a process has a limit and ends it on failure | A process that outlives the test |
| | **G. Documents and rules** | |
| 34 | Guides, traceability and the table of log events describe the code of today | A missing event; a row whose test no longer shows it |
| 35 | A decision that was hard to undo has a record in `docs/adr/` that still holds | Code that contradicts it without a new record |
| 36 | Findings are fixed, not silenced; a rule that forces worse code is changed | A new ignore, a lower threshold |

Protocol messages, tool and event contracts, exit codes and log event names are behaviour: a refactoring keeps them and reports a contradiction instead of settling it.
