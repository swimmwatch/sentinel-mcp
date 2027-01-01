<!-- setup-project-workflow 1.3.0 · shared: an update replaces this file; rules of this project belong in WORKFLOW.md -->
# Tasks and tickets

## A Task

One outcome that the owner can see or use, about 3 to 6 tickets, one change request. Its base form, wherever [WORKFLOW.md](../../../WORKFLOW.md#tasks-and-the-tracker) says that Tasks are described:

```markdown
# <NN or ID>: <result in a few words>

**Status:** <state> · **Blocked by:** <IDs or none> · **Starts when:** <condition>

## What and why
<What is there now, what is missing, for whom it matters, what he can do afterwards. The specification is made from this.>

## Notes for the implementer
<What he would otherwise miss: decisions already taken, places in the code, systems, limits, what to leave alone. Optional.>

## Done when
- [ ] <at most five observable results, each with its condition>

## Not part of it
<Optional.>
```

`Starts when` is optional and names a condition that is no Task, such as a release. A Task without `What and why` or without `Done when` is raw: it is prepared first.

## The record

While a Task runs, its record is one file: the Task file itself, or `<Task folder>/<id>/task.md` with a link to the card when the description lives in a card. It holds the status, the facts found, who decided what, and under `## Comments` one line per event: `- <UTC date>: <entry>`. The specification and the tickets lie beside it.

## A ticket

One behaviour or one state of a screen. It names its inputs with file and line range, the files it expects to change, and at most five criteria.

- **Planned size:** about 40 KB of documents and 10 code files to read, 300 changed lines in 6 files with tests. The numbers serve the cut before the work. During the work the implementer finishes the behaviour; only a second behaviour becomes a new ticket.
- Work of another Task and mechanisms that do not apply stay a line in the specification, no ticket.
- Tickets without a blocker between them form a group and are built in parallel.

## What to test

The project's own rules on tests win over this section. Test the code of this repository; take the tools it uses as working.

- Ours are the rules of the Task, what we hand to a tool, how we read its answer and how we handle its documented failures.
- One integration test per adapter shows that our call reaches the real tool. Every further case uses a substitute.
- Name the file of ours that changes when the test fails. Without one, leave the test out.
- Reading the documentation and source of a dependency to write our code is welcome. Testing the dependency is not.

## Facts

A fact comes with its file and line or the output of a command, checked in the installed version. Without a source it is a question. Long output goes to files; a subagent returns at most 15 lines.

## Completion and resource cleanup

Follow [Run resources and cleanup](../../../AGENTS.md#run-resources-and-cleanup).
