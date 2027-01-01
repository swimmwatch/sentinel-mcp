# SNT-11: Run the core in a fail-closed VPN container

**Status:** claimed
**Mode:** automatic
**Card:** [SNT-11](https://github.com/swimmwatch/sentinel-mcp/issues/11)
**Blocked by:** none
**Starts when:** none

## Scope

- Build the current stdio core into a pinned image. Run it as non-root with a read-only filesystem, least privilege, and CPU, memory, and process limits. Publish no ports.
- On a local synthetic VPN and DNS stand, verify that application traffic and name resolution use only the tunnel. If the peer, route, or VPN network fails, no application traffic, including IPv6 and DNS, may escape; only the intended encrypted channel to the VPN peer is allowed. Only the VPN container may change its network configuration.
- Document how to build, start, and stop the setup. If a suitable local stand is unavailable, the owner provides it; continue the work that does not depend on that stand.
- No real VPN credentials, live external probing, deployment, changes to the shared VPS or Docker configuration, `sudo`, or execution of untrusted scripts. Selecting a new isolation technology requires the owner's approval. HTTP and live tunnel verification are outside this Task.

## Route and models

Recommended: the larger Task route in automatic mode, because it spans an image, fail-closed networking, a synthetic verification stand, and operator documentation. Claim only; no Prepare or implementation in this step.

The configured provider is `openai-codex`. The model and reasoning pairs were checked: ordinary and implementer `gpt-6.2-sol` / `high`; complex and reviewer `gpt-6.2-sol` / `xhigh`; researcher `gpt-6.1-terra` / `medium`; simple `gpt-6-luna` / `low`. The ordinary route was confirmed; the other pairs are recorded as configuration, not as launched work.

## Comments

- 2027-01-01 20:40:30 UTC: The owner authorized taking the entire ready queue in automatic mode.
- 2027-01-01 20:42:17 UTC: The owner explicitly authorized five independent ready Tasks at once, overriding the written cap of one. Merges remain serialized, and an acceptance and its refactoring count as one run.
- 2027-01-01 20:54:57 UTC: The owner confirmed the cap of five as a permanent workflow change to be recorded separately. This Task does not edit the workflow.
- 2027-01-01 UTC: Verified on the owner’s board that SNT-11 was queued and open, with no blockers or separate start condition. Created `task-snt-11` from current `main` for the Claim.
