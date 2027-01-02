# SNT-13: Preserve subscriptions across restarts

**Status:** claimed
**Mode:** automatic
**Route:** larger Task
**Card:** [SNT-13](https://github.com/swimmwatch/sentinel-mcp/issues/13)
**Blocked by:** [SNT-10](https://github.com/swimmwatch/sentinel-mcp/issues/10) (closed)
**Base:** `1d79d38b90bde444d66f78045da18e0969e44485`

The owner directed automatic claims for ready Tasks in board order, with up to five independent active Tasks. SNT-13 was the only ready card, had no start condition, and one Task was active before the claim.

## Model routing

| Role | Provider/model | Reasoning | Verification |
| --- | --- | --- | --- |
| ordinary | `openai-codex/gpt-6.2-sol` | `high` | Claim selection confirmed by readback |
| complex | `openai-codex/gpt-6.2-sol` | `xhigh` | Catalog pair confirmed; not selected in Claim |
| implementer | `openai-codex/gpt-6.2-sol` | `high` | Catalog pair confirmed; not selected in Claim |
| researcher | `openai-codex/gpt-6.1-terra` | `medium` | Catalog pair confirmed; not selected in Claim |
| reviewer | `openai-codex/gpt-6.2-sol` | `xhigh` | Catalog pair confirmed; not selected in Claim |
| simple | `openai-codex/gpt-6-luna` | `low` | Catalog pair confirmed; not selected in Claim |

## Comments

- 2027-01-02: Verified the clean base, board readiness, closed blocker, and absence of an existing claim. No subagents used.
