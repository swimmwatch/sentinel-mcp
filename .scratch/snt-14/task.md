# SNT-14: First synthetic test event

**Status:** claimed
**Mode:** automatic
**Route:** larger Task
**Card:** [SNT-14](https://github.com/swimmwatch/sentinel-mcp/issues/14)
**Card title:** Первое тестовое событие с правильной подписью
**Blocked by:** [SNT-13](https://github.com/swimmwatch/sentinel-mcp/issues/13) (closed)
**Base:** `9ae5d66ee813fae3b6d1fd0ab67240f9c19f9644`

The owner directed automatic claims in board order for ready Tasks, with at most five independent runs. SNT-14 was the only ready card, with no additional start condition. Its only blocker closed after [PR #67](https://github.com/swimmwatch/sentinel-mcp/pull/67) merged. One independent Task was active before the claim. The local Task branch, worktree and record did not already exist, and the remote claim lookup returned exit 2 (no branch).

## Model routing

| Role | Provider/model | Reasoning | Verification |
| --- | --- | --- | --- |
| ordinary | `openai-codex/gpt-6.2-sol` | `high` | Claim selection confirmed by readback |
| complex | `openai-codex/gpt-6.2-sol` | `xhigh` | Configured pair checked; not selected in Claim |
| implementer | `openai-codex/gpt-6.2-sol` | `high` | Configured pair checked; not used in Claim |
| researcher | `openai-codex/gpt-6.1-terra` | `medium` | Configured pair checked; not used in Claim |
| reviewer | `openai-codex/gpt-6.2-sol` | `xhigh` | Configured pair checked; not used in Claim |
| simple | `openai-codex/gpt-6-luna` | `low` | Configured pair checked; not used in Claim |

## Boundary for later preparation

Plan the first synthetic test event's format, persistence and validation using a local fixture only. SNT-13's real callback gate stays closed. No live ChatGPT, real callbacks, external product traffic, secret or account access, offensive probing, bypass, untrusted script execution, deployment, release, retries or observation events. Claim makes no public contract or runtime dependency decision. The proposed card wording is pending a separate owner correction; the issue body is unchanged.

## Comments

- 2027-01-02: Claimed in automatic mode under the owner's queue instruction. The locked tool install succeeded offline with scripts disabled. Claim only; Prepare, implementation and product tests were not started.
