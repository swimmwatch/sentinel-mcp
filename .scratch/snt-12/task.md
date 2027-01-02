# SNT-12: Task record

**Status:** claimed
**Mode:** automatic
**Route:** larger Task
**Card:** [SNT-12](https://github.com/swimmwatch/sentinel-mcp/issues/12)
**Base:** `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0`

## Claim

- The owner authorized the whole ready queue in automatic mode and confirmed the limit of five active runs.
- The complete 50-card board showed SNT-12 as its only ready card. SNT-10 and SNT-11 were closed, and no `Starts when` condition was present. SNT-13 was the only active run and was waiting for the owner.
- The clean main copy matched the fetched `origin/main`. The Task branch was absent locally and remotely, and the base contained no Task record. The Task worktree was created from `origin/main`.
- Claim changes only this record and the Task card. Live access preflight and deployment are deferred to their gated steps. ChatGPT sign-in is owner-only. No specification or implementation was started.

## Model routes

- Ordinary: `openai-codex/gpt-6.2-sol` / `high` (confirmed for Claim).
- Complex and reviewer: `openai-codex/gpt-6.2-sol` / `xhigh`.
- Implementer: `openai-codex/gpt-6.2-sol` / `high`.
- Researcher: `openai-codex/gpt-6.1-terra` / `medium`.
- Simple: `openai-codex/gpt-6-luna` / `low`.

All pairs were verified in the model catalog. No later route was invoked.

## Comments

- 2027-01-02: Recorded the automatic Claim on the larger Task route.
