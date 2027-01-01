<!-- setup-project-workflow 1.3.0 · shared: an update replaces this file; rules of this project belong in WORKFLOW.md -->
# Refactoring

Agents review each Task against its own change, so nobody compares the Tasks with each other. The refactoring does: after each milestone beside the acceptance, or, without milestones, when the owner asks. The code is checked against the [checklist](refactoring-checklist.md) and simplified without a change of behaviour.

## Steps

1. **Claim** it as a Task of its own. Where Tasks are cards, the owner creates the card or allows Dot to do it.
2. **Survey**, complex. Run the checks first. One fresh `researcher` per area reads its code once and answers the whole checklist; one more compares the areas for the groups on architecture and reuse. The first and the last refactoring read all code, the others what changed since and what it calls. No code changes. The record holds the answers, one row per item and one column per area, and the findings.
3. **Choose.** Dot reads the record and decides which findings become tickets. A critical one becomes a small Task of its own and is merged first.
4. **Specify, cut and implement** as in the route of a larger Task, with the limits below. More than about ten tickets are divided into up to three Tasks by the files they write, each with its own Session, review and merge.
5. **Second pass** by other subagents: the items with findings, and the groups on architecture, reuse and objects for the changed files.
6. **Product check** of everything merged so far, then review and merge.

## Findings

A finding names the item, file and line, and the harm: which future change has to touch several places, what can go wrong, or how many files one opens to understand one behaviour. Taste is none.

| Severity | Meaning | Decision |
| --- | --- | --- |
| Critical | A rule of the product, data or security is already broken | Corrected first, with a failing test |
| Major | The next change will probably break something or has to be made twice | A ticket |
| Minor | Reads worse than it could | Only in a file that a ticket changes anyway, unless `WORKFLOW.md` says otherwise |

## Behaviour stays

- Interfaces, stored data, texts, error codes and expected values of tests stay. Code without a test gets one before it moves.
- A defect found on the way gets its own ticket and commit.
- Every ticket leaves less than it found: fewer files, exports, lines, states or ways to do one thing. Otherwise it says why. New functions and dependencies belong to other Tasks.
- Numbers such as lines per file show where to look. They are neither goals nor gates.
- A finding seen three times has a cause: a rule, a limit or a prompt. Change the cause. One that comes back in a later refactoring gets a lint rule, a test or a line in the project's rules.
