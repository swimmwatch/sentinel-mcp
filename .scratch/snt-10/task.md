# SNT-10: Owner-only HTTP access to Sentinel MCP

**Status:** claimed
**Mode:** automatic
**Card:** [SNT-10](https://github.com/swimmwatch/sentinel-mcp/issues/10)
**Blocked by:** none
**Starts when:** none
**Base:** `2db0b3d02b42e9cea1ab761e981cf7dab8e79ad1`

## Scope

Add owner-only HTTP MCP access in this repository while keeping stdio separate and working. The design already approves `@modelcontextprotocol/node` and `jose`. Checks are limited to loopback and a synthetic sign-in provider. No real sign-in or token, external target, new unapproved dependency, database, events, tools, deployment, or offensive testing.

## Route

Use the larger Task route because this is a new transport with an authentication boundary. The owner selected automatic mode; it does not grant any new access or security approvals. This step is Claim only.

| Work | Configured model | Reasoning |
| --- | --- | --- |
| Ordinary, implementer | `openai-codex/gpt-6.2-sol` | `high` |
| Complex, reviewer | `openai-codex/gpt-6.2-sol` | `xhigh` |
| Researcher | `openai-codex/gpt-6.1-terra` | `medium` |
| Simple | `openai-codex/gpt-6-luna` | `low` |

The pairs were checked against the approved workflow; the ordinary route was confirmed. No other route was started.

## Comments

- 2027-01-01T20:40:30Z: The owner authorized the entire ready queue in automatic mode, in board order.
- 2027-01-01T20:42:17Z: The owner set the cap to five independent ready Tasks running concurrently instead of one. Merges remain serialized; an acceptance and its refactoring count together as one run.
- 2027-01-01T20:54:57Z: The owner confirmed the cap of five as a permanent workflow change. That edit is separate and is not part of this Claim.
- 2027-01-01: Fresh board and dependency reads confirmed that SNT-10 was the first ready card: it was in the queue, had no blockers or start condition, and one run was active before Claim. No duplicate branch existed locally or remotely.
