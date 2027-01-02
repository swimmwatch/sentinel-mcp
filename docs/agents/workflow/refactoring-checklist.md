<!-- setup-project-workflow 1.3.0 · project: written at the setup, yours to change -->

# Refactoring checklist

Every code rule of [AGENTS.md](../../../AGENTS.md) and the guides in [docs/engineering](../../engineering/) as an item, with what a violation looks like. Items marked + come from what the code itself showed. Whoever changes a rule there changes its item here in the same commit.

**Machine first.** Use the [required checks](../../../WORKFLOW.md#required-checks) for import contracts, the execution and stdout bans, typed promises, complexity, conditions, secret patterns, guide links and script names, coverage and package contents. Check the [ESLint configuration](../../../eslint.config.js) for the actual local settings, including `eqeqeq: smart`, and the [lint-policy fixtures](../../../tests/integration/lint-policy.test.ts) for allowed and rejected edges. Use the review below for ownership, semantics and the limits of that evidence.

**One answer per item and area:** `clean` with the place that shows it, the numbers of its findings, or `n/a`.

| # | Requirement | Violation |
| --- | --- | --- |
| | **A. Architecture** | |
| 1 | Follow the [placement map](../../engineering/imports.md#runtime-owners-and-allowed-imports): process entry → command → bootstrap → one selected adapter entry. The command owns parsing and failure mapping; the adapters own protocol and lifetime | A transport constructed directly in the command, an SDK call in bootstrap, or a type import into a private adapter module that bypasses the entry |
| 2 | Preserve the [one-registry decision](../../adr/0001-publish-watcher-events-through-mcp-events.md). Today only stdio constructs the empty registry and HTTP has none | A per-request registry, an unapproved HTTP attachment or a shipped type invented during a move |
| 3 | Watcher decisions follow only from explicit observations and inputs | A clock, random value or network read inside a decision |
| 4 | Execution, delivery and transport stay apart; the isolation boundary has one place | A process, callback address or HTTP detail in the code that decides |
| 5 | Use the [directed import contract](../../engineering/imports.md#static-policy-and-witnesses), even for type imports and re-exports. An exception is one named file with allowed and rejected samples | A same-directory or same-rank bypass, a reverse edge, an inline `eslint-disable` or a wider pattern |
| | **B. Reuse** | |
| 6 | The SDK, Node.js and installed packages come before own code | An own parser, retry loop or protocol message that the SDK has |
| 7 | A shared invariant has one owner. Equal values for independent policies do not make a shared invariant | Duplicated identity or readiness decisions; merging independent timeouts only because their numbers match; deriving a test oracle from the value under test |
| 8 | A new dependency replaces more than it brings | A package for a few lines |
| 9 | An abstraction has a use today | An option, wrapper or interface for later |
| 10 | Nothing dead stays | An export, script or test helper without a caller |
| | **C. Objects, functions and names** | |
| 11 | A name uses the words of `GLOSSARY.md`; one word per concept | Alert, message or notification for an Event |
| 12 | Calculation stands apart from state and effects | A pure rule that can only be tested through a process or stream |
| 13 | An intermediate result has a name when it is reused or its purpose is not obvious | A name that says nothing; three stages in one expression |
| 14 | A comment gives a hidden constraint or a workaround; a deliberate limit is marked `shortcut:` | A comment that repeats the code or tells its history |
| 15 | Types say what is allowed; narrow `unknown` at the boundary. For applicable operations, a strict DTO goes to the service; only its [cleaned Forms output](../../engineering/imports.md#application-operations-and-forms) may reach the typed write | `any`, a cast or non-null assertion that hides a case; coercing malformed input, ignoring unknown fields, or writing the decoded DTO |
| | **D. Data and security** | |
| 16 | Every process, timer, connection and file is acquired through `withResources` | A handle that a failed start, a stop or a disconnect leaves open |
| 17 | + A stop is subscribed before anything starts | A signal lost during the start |
| 18 | Cancellation reaches every wait, and cleanup has its own limit | A promise without the signal; cleanup that can hang |
| 19 | An expected failure has a stable code and keeps its cause internally; the first error survives a failed cleanup. Keep domain rejection, cancellation and operational failure distinct, and for storage distinguish unknown outcome from confirmed commit and known non-commit | A swallowed error, an exception exposed as input feedback, or a retry justified only by cancellation or a lost commit response |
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
| 29 | Tests assert behaviour at the interface, each rule on one level. A typed fake can show ownership, ordering and safe outcomes; real storage owners must test native transactions, recovery and readiness separately | A test of a constant or SDK internals, or treating the synthetic Forms scope as evidence of a SQLite commit or delivery |
| 30 | + A test of a guard has accepted and rejected samples and fails without the guard. In the directed lint fixtures, each intended negative rule ID disappears when only that rule is disabled in memory | A fixture fails for the wrong rule, a rule never matches (`#scripts/*` before the policy test), or production lint is weakened to pass a fixture |
| 31 | An expected failure names its cause and shows that nothing was left behind | A bare `toThrow()` |
| 32 | No test needs the network, real credentials or the clock of the computer | A sleep that waits for a result |
| 33 | + A test that starts a process has a limit and ends it on failure | A process that outlives the test |
| | **G. Documents and rules** | |
| 34 | Guides, traceability and the table of log events describe the code of today. Mark planned checks with their actual owner and scope | A missing log event, a row whose test no longer shows it, or a historical or synthetic observation presented as current production evidence |
| 35 | A decision that was hard to undo has a record in `docs/adr/` that still holds | Code that contradicts it without a new record |
| 36 | Findings are fixed, not silenced; a rule that forces worse code is changed | A new ignore, a lower threshold |

Protocol messages, tool and event contracts, exit codes and log event names are behaviour: a refactoring keeps them and reports a contradiction instead of settling it.

For storage changes, a state-dependent read, write and constraint check must share the authoritative transaction. Prove the private copy and ownership, fence affected admission on failure and recover before retrying an unknown write. For delivery changes, require confirmed commit and release before any wakeup or send. See the [deferred owners and evidence](../../engineering/test-traceability.md#future-storage-and-delivery-evidence). Mark these checks N/A for a change that has no such operation, rather than claiming evidence from a different seam.

Keep the source checklist's **B43** (course-material tooling: N/A, no Sentinel analogue) separate from **G43** (milestone-wide test inventory and pruning: SNT-18). The changed-area review does not discharge that wider audit. Keep independent witnesses when removing actual duplication. See the [row accounting](../../engineering/test-traceability.md#snt-65-source-accounting).
