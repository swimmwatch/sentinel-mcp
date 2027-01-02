<!-- setup-project-workflow 1.3.0 · project: written at the setup, yours to change -->

# Refactoring checklist

Every code rule of [AGENTS.md](../../../AGENTS.md) and the guides in [docs/engineering](../../engineering/) as an item, with what a violation looks like. Items marked + come from what the code itself showed. Whoever changes a rule there changes its item here in the same commit.

**Machine first.** Use the [required checks](../../../WORKFLOW.md#required-checks) for import contracts, the execution and stdout bans, typed promises, complexity, conditions, runtime statement layout, secret patterns, guide links and script names, coverage and package contents. Check the [ESLint configuration](../../../eslint.config.js) for the actual local settings, including `eqeqeq: smart`, and the [lint-policy fixtures](../../../tests/integration/lint-policy.test.ts) for allowed and rejected edges and layout. Use the review below for ownership, semantics and the limits of that evidence.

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
| 6 | Reuse the first sufficient existing mechanism before writing a replacement | A custom parser, retry loop or protocol message when the SDK already covers the need |
| 7 | A shared invariant or resource has one owner for its intended lifetime. Equal settings do not join independent lifetimes or policies | Duplicated readiness decisions, constructing the same owned client for every operation, or caching independent clients together |
| 8 | A [dependency decision](../../engineering/development.md#dependencies) names the real use, alternatives, maintenance, adoption, version fit, license, transitive cost and required approval | Adding a package without a current consumer, or counting a version number as evidence of maintenance |
| 9 | An abstraction has a use today | An option, wrapper or interface for later |
| 10 | Nothing dead stays | An export, script or test helper without a caller |
| | **C. Objects, functions and names** | |
| 11 | A name uses the words of `GLOSSARY.md`; one word per concept | Alert, message or notification for an Event |
| 12 | Calculation stands apart from state and effects | A pure rule that can only be tested through a process or stream |
| 13 | [Name meaningful stages](../../engineering/typescript.md#expressions-and-conditions), including builder results passed onward. Leave clear one-stage expressions inline and preserve guards and deferred callbacks | A name that adds no meaning, three nested stages wrapped onto separate lines, or an extracted call that runs before its guard or callback |
| 14 | A comment gives a hidden constraint or a workaround; a deliberate limit is marked `shortcut:` | A comment that repeats the code or tells its history |
| 15 | Types say what is allowed; narrow `unknown` at the boundary. For applicable operations, a strict DTO goes to the service; only its [cleaned Forms output](../../engineering/imports.md#application-operations-and-forms) may reach the typed write | `any`, a cast or non-null assertion that hides a case; coercing malformed input, ignoring unknown fields, or writing the decoded DTO |
| 15a | [Use clear positional arguments or named typed options](../../engineering/typescript.md#calls-formatting-and-complexity); let Prettier wrap them and follow the configured lint limits | Several ambiguous positional flags, a wrapper added just to change layout, or a comment offered in place of passing a complexity check |
| 15b | Follow the [runtime sibling spacing](../../engineering/typescript.md#calls-formatting-and-complexity); a complete `if` and a non-first `return` are statement boundaries, not reasons to pad block edges | Running straight from an `if`/`else` chain into more work or from another statement into `return`; forcing a blank between declaration and `if` |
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
| 29 | [Test behaviour at the owner](../../../tests/README.md#writing-tests), reuse deterministic fixtures, and keep the oracle independent. A typed fake shows service decisions, not native transactions, recovery or readiness | A test of source shape outside configured policy, an expected value derived from production code, or treating the synthetic Forms scope as evidence of a SQLite commit or delivery |
| 30 | + A test of a guard has accepted and rejected samples and fails without the guard. In the directed lint fixtures, each intended negative rule ID disappears when only that rule is disabled in memory | A fixture fails for the wrong rule, a rule never matches (`#scripts/*` before the policy test), or production lint is weakened to pass a fixture |
| 31 | Assert what distinguishes the intended failure and verify the relevant effect or state after rejection | A bare `toThrow()` that could also pass on unrelated setup failure |
| 32 | No test needs the network, real credentials or the clock of the computer | A sleep that waits for a result |
| 33 | + A test that starts a process has a limit and ends it on failure | A process that outlives the test |
| | **G. Documents and rules** | |
| 34 | Guides, traceability and the table of log events describe the code of today. Mark planned checks with their owner and scope and record [actual results separately](../../engineering/development.md#verification-and-diagnostics) | A missing log event, a row whose test no longer shows it, or a startup message or synthetic observation presented as current production evidence |
| 35 | A decision that was hard to undo has a record in `docs/adr/` that still holds | Code that contradicts it without a new record |
| 36 | Findings are fixed, not silenced; a rule that forces worse code is changed | A new ignore, a lower threshold |

Protocol messages, tool and event contracts, exit codes and log event names are behaviour: a refactoring keeps them and reports a contradiction instead of settling it.

For storage changes, inject the typed repository, bind cleaned write values, and keep a state-dependent read, write and constraint check in the authoritative transaction. Use numbered additive migrations. For real list operations, apply typed sorting, filtering and access scope before pagination. Prove the private copy and ownership, fence affected admission on failure and recover before retrying an unknown write. For delivery changes, require confirmed commit and release before any wakeup or send. See the [deferred owners and evidence](../../engineering/test-traceability.md#future-storage-and-delivery-evidence). Mark these checks N/A for a change that has no such operation, rather than claiming evidence from a different seam.

Keep the source checklist's **B43** (course-material tooling: N/A, no Sentinel analogue) separate from **G43** (milestone-wide test inventory and pruning: SNT-18). The changed-area review does not discharge that wider audit. Keep independent witnesses when removing actual duplication. See the [row accounting](../../engineering/test-traceability.md#snt-65-source-accounting).
