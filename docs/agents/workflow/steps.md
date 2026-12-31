<!-- setup-project-workflow 1.2.0 · shared: an update replaces this file; rules of this project belong in WORKFLOW.md -->
# Texts for the steps

[WORKFLOW.md](../../../WORKFLOW.md#route-larger-task) sends each text after the skill command of its step; `<id>`, `<k>` and paths are filled in. A step that may start subagents also gets the paragraph of [Roles](#roles). Every text also carries the paragraph of [Waiting](#waiting). Links are relative to this file; name the file with it.

## Prepare

> Read the Task, the sources it names and the rules of this project. Find every fact yourself and cite it; ask only decisions, all independent ones in one request, each with your recommendation. Record in the record of the Task: facts from the project, decisions taken with their reason, answers of the owner. Commit and push.

## Specify

> Use only the record of the Task and its sources. Say what the user will be able to do, the rules, the data, the interfaces that change, the places where tests attach, and what stays out. Commit as the project's rules say and push.

## Cut into tickets

> Follow [Tasks and tickets](tasks.md#a-ticket). Every ticket is one behaviour that can be checked by itself. Name blockers and mark the groups. Commit and push.

## Implement a group

> Work only group `<k>` and stop after it, whatever the skill says about the rest; open no change request. Each ticket is built by its own implementer subagent on a local branch `ticket-<id>-<NN>` in its own worktree; those branches are never pushed. An implementer reads only the inputs of its ticket, looks for an existing mechanism before writing a new one, tests as [What to test](tasks.md#what-to-test) says, runs the required checks and calls the skill `ticket-self-check` before it reports.
>
> You merge the ticket branches into the Task branch yourself, run the required checks once for the group, and push. Then fresh reviewers look at the group as [Review](../../../WORKFLOW.md#review) says. Record the result in the tickets and stop. When no ticket remains, let fresh reviewers look at the whole Task against the main branch instead of the last group alone.

## Roles

Dot fills in the values from `models` and `reasoning` of `WORKFLOW.md` and leaves out roles that the step does not need:

> Start subagents only with all three fields. Implementer: `provider` …, `model` …, `reasoning_effort` …. Researcher: …. Reviewer: …. Simple work: …. Use `subagent` for them, not `subagent_fork` or `workflow`, which take no effort. An effort of `not-offered` means that you leave the field out. Continue an existing subagent only for work of its own role. If a value is refused, report the refusal and stop this part; take no other value. End your report with one line per role: model, effort, number of subagents.

## Waiting

> While only your subagents or jobs work, wait inside the turn: `wait_agent` with `timeout_ms: 3600000`, handle what arrived, wait again. End the turn when the step is finished or when you need Dot or the owner; then end it at once. This replaces a general rule of the Host to end the turn while waiting; without the tool `wait_agent` that rule stays.
