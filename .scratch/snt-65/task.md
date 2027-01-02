# SNT-65: Module boundaries and storage contracts

**Status:** claimed
**Mode:** automatic
**Route:** larger Task
**Card:** [SNT-65 #65 — Архитектурная основа: границы модулей и контракты хранения](https://github.com/swimmwatch/sentinel-mcp/issues/65)
**Branch:** `task-snt-65`
**Base:** `origin/main` at `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0`

## Claim facts and decisions

- The owner's direction of 2027-01-02 at 08:57:53 UTC combines all DSL-61 and DSL-54 provisions as adapted to Sentinel, puts this Task first among ready cards, and starts it before other Tasks are adapted. The Claim uses the owner's explicit `automatic` selection.
- The approved [workflow](../../WORKFLOW.md#route-larger-task), [project rules](../../AGENTS.md), [claim commands](../../docs/agents/workflow/commands.md#claim), and [board rules](../../docs/agents/workflow/board.md) apply. The clean main copy was checked and fast-forwarded as needed; the new Task worktree was entered at the verified base. The existing locked tools were installed offline with lifecycle scripts disabled; manifests and locks did not change.
- Before the claim the card was open, first in `Очередь` and first ready, with no blockers or additional start condition. The remote branch check returned exit 2, the local branch name was free, and active runs were SNT-12 and SNT-13 (2 of 5, no pair).
- The issue body reported `updatedAt: 2027-01-02T09:10:41Z`; SHA-256 of the UTF-8 body is `5ffd483136cf8e70189c04ae48a37e3a94a957e6d82eeb064e7113ff9e6a9555`. There were no issue comments at the read. The body contains four acceptance criteria and 89 verified distinct matrix entries: A01–A44 and T01–T45. The criteria cover the module layout and lint-enforced directions, unchanged behavior through typed boundaries and contract checks, complete matrix dispositions and owners, and aligned documentation and transition evidence.
- SNT-13 finishes only its existing G1. Its G2 remains on hold until the architecture lands; SNT-13 then adapts its own branch and repeats its affected checks. The live acceptance remains with SNT-12. This Task changes no other card, worktree or branch.

## Authoritative inputs

- [DSL-61 issue #85](https://github.com/swimmwatch/dsh-learn/issues/85), [canonical task record](https://github.com/swimmwatch/dsh-learn/blob/88fe0db79fbf04bb8c7aef9af4c92f9a84783407/.scratch/dsh-learn-roadmap/issues/61-code-structure.md), [PR 91](https://github.com/swimmwatch/dsh-learn/pull/91), [architecture](https://github.com/swimmwatch/dsh-learn/blob/88fe0db79fbf04bb8c7aef9af4c92f9a84783407/docs/ARCHITECTURE.md), and [later refactoring checklist cited by the card](https://github.com/swimmwatch/dsh-learn/blob/d933646f75edd2783e272a75e86e4f6bef177c0c/docs/agents/refactoring-checklist.md).
- [DSL-54 issue #14](https://github.com/swimmwatch/dsh-learn/issues/14), [canonical task record](https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap/issues/54-safe-storage.md), [PR 92](https://github.com/swimmwatch/dsh-learn/pull/92), [specification](https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/spec.md), [adaptation register](https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/map.md#adaptation-register), and [T01–T45](https://github.com/swimmwatch/dsh-learn/tree/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues).
- Sentinel references at the claim base: [engineering import contracts](../../docs/engineering/imports.md), [lint](../../eslint.config.js), [roadmap owners](../../docs/roadmap.md#who-owns-what), [technical design](../../docs/technical-design.md#4-data), [event queue decision](../../docs/adr/0004-send-events-from-our-own-queue.md), [HTTP transport](https://github.com/swimmwatch/sentinel-mcp/blob/a5a0cef507eb71ac52de5bb8c96acc479bc0cab0/src/http.ts), [resource lifecycle](https://github.com/swimmwatch/sentinel-mcp/blob/a5a0cef507eb71ac52de5bb8c96acc479bc0cab0/src/resources.ts), and [test traceability](../../docs/engineering/test-traceability.md). The card's source references and matrix are inputs, not evidence that the planned checks have passed.

## Frozen scope

- Organize existing code by actual responsibility, with one composition point and explicit typed service/storage and transport boundaries where there are real responsibilities. Preserve observable product behavior and public contracts. Change only the applicable engineering docs, contracts, CI checks and synthetic local own-product tests. No speculative layer, storage implementation or new runtime capability.
- No new features, watcher execution, network probing, real secrets, account access, external service use, new or changed dependencies, or deployment. The GitHub operations required for Claim are workflow operations, not product access or testing. Access preflight is not applicable: architecture needs nothing from `.local/access`; do not open it or run its check script.
- SQLite ownership, native transactions, recovery and private-copy checks stay with the first storage consumer, SNT-13. Post-commit publishing, delivery and retries stay with SNT-14 and SNT-15. Other deferred and non-applicable provisions stay as dispositions in the matrix, not product work here.

## Model selections

| Work | Provider | Model | Reasoning effort | Evidence |
| --- | --- | --- | --- | --- |
| Ordinary | `openai-codex` | `gpt-6.2-sol` | `high` | Confirmed selection; catalog checked |
| Complex | `openai-codex` | `gpt-6.2-sol` | `xhigh` | Catalog checked; actual selection confirmed by Dot before Prepare |
| Implementer | `openai-codex` | `gpt-6.2-sol` | `high` | Catalog checked; request on each call |
| Researcher | `openai-codex` | `gpt-6.1-terra` | `medium` | Catalog checked; request on each call |
| Reviewer | `openai-codex` | `gpt-6.2-sol` | `xhigh` | Catalog checked; request on each call |
| Simple | `openai-codex` | `gpt-6-luna` | `low` | Catalog checked; request on each call |

Pass `provider`, `model`, and `reasoning_effort` together on every subagent call. No subagent was started at Claim.

## Prepare: facts, decisions and limits

- Required inputs: the [exact 89-row card matrix](source-matrix.md), [DSL-61 A01–A44](dsl-61-evidence.md) and [DSL-54 T01–T45](dsl-54-evidence.md). IDs, order, owner and check fields, section hash, and joins to the pinned source traces were verified. Source corrections and the original review/check limits remain attached; no source is treated as production acceptance.
- The [Prepare decisions and facts](prepare.md) map all 11 existing modules and name the internal future entry points and directional import checks. They separate preserved CLI, stdio and HTTP behavior, actual seams and future owner obligations. SNT-13's published checkpoint records G1 complete; G2+ is held until the SNT-65 merge and SNT-13's own adaptation. SNT-14/15 retain event/queue and send/retry. No code change, generic repository or new capability is part of Prepare.
- Automatic decisions use the narrow, reversible option: one composition point, feature-owned transport interfaces, one ESLint policy in the existing gate and tests at genuine seams. Keep the existing public contract and security policies; no new owner decision is open. SNT-13's exact real callback rule is outside this Task and stays closed there. No new glossary entry or architecture decision record was needed for the planning artifact itself.
- Existing baseline checks passed: `npm run check:static`, 44 focused local tests, and 7 offline installed stdio checks (4 outside that selection). No live service, HTTP probe, external account, database, watcher execution, access check or deployment. The later full acceptance of the changed architecture is pending; these checks only establish a baseline.
- Prepare used two source researchers (`openai-codex/gpt-6.1-terra`, `medium`) and one Prepare reviewer (`openai-codex/gpt-6.2-sol`, `xhigh`); no code implementer or simple subagent. All launches explicitly set provider, model and reasoning effort.

## G1: One bootstrap for the existing modes

- Dot approved the [specification](spec.md) and [ticket map](ticket-map.md) at Cut `9181c8edb48882045e06f0a5f2051d029d10ce4e`. [Ticket 01](issues/01-compose-existing-modes.md) is resolved; 1 of 6 tickets. This group moves the command, connects typed stdio/HTTP through one bootstrap and adds only the two missing installed observations. The command import is the only change in the CLI and the six integration callers. Runtime dependencies, manifests, build recipe, execution rules, HTTP/configuration/stdio internals and public behavior are unchanged.
- Checked group head: `4b2cf2794b1a0e3bbf5a7b7da9228a0c02902fef`; included main `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0`. The final record adds no product changes. The coordinator verified the complete write set against Cut, including the import-only edits. The allowed build inputs replace the old command path and add only the new bootstrap, moved command and stdio entry; no deny rule, wildcard or unrelated input changed. Only the scheduled interim guidance and this Task's evidence links/records were edited alongside the ticket.
- Post-correction offline `npm run check`: exit 0 (typecheck, ESLint, formatting, 249 unit/integration and 13 installed-package cases; no Linux skips). `git diff --check` and the Conventional Commit check: exit 0. The exact filtered context has 13 source and four package/build inputs with identical hashes before and after the test corrections. Offline `npm ci --offline --ignore-scripts --no-audit --no-fund` and `npm run build`: exit 0; the declared binary and new compiled paths exist and the old command output does not. This checks build inputs, not an image or a container. Hosted `required` and the separate later product acceptance have not run. Conditional online checks were not triggered by this group.
- Independent Standards review recorded two major findings (bounded stdio subprocess waits and verified teardown; hard invalid-setting timeout before stderr access) and three minor findings (startup direction in the checklist, historical e2e lines, and independent revision fixture). Spec review recorded one minor, the shared checklist finding. Both original reviewers checked the targeted fixes and closed their findings. Test-helper failure branches were checked by inspection, not by new fault injection.
- The initial command verification wrapper exited 1 because its disposable temporary area contained an owned Node compile cache; the test subprocess had passed. A repeat without that cache passed. Both full gate attempts, focused receipts, first failed wrapper, selected-input SHA-256 manifest, reviews and corrections were retained and checked by hash in durable Task QA. Only owned outputs and the clean integrated ticket worktree/local branch were removed; fixtures awaited children and verified owned listener release. The active Task worktree and its pre-existing locked tools remain. No card change, pull request, deployment or merge to main.
- G1 models: ordinary `openai-codex/gpt-6.2-sol` at `high` confirmed; one implementer at `high`, two independent reviewers at `xhigh`, the latter rechecking their own findings. Each launch explicitly chose provider, model and reasoning effort. No researcher or simple subagent was needed.

## Next step

Dot verifies the published G1 record and gate before starting G2 (tickets 02 and 03). Neither has started. SNT-13's unrelated G2+ hold remains tied to the verified SNT-65 merge, not this group.

## Comments

- 2027-01-02: Verified the issue, first ready position, no blockers, free branch name and 2 active runs against the limit of 5; recorded the Claim and its scope.
- 2027-01-02: Prepared and cross-checked the 89-row input, proposed the ownership and import map, recorded future storage and delivery obligations, and checked the unchanged local baseline. No open question blocks Specify.
- 2027-01-02: Integrated and resolved only ticket 01 after both review rechecks and the full post-correction local gate. G2 waits for Dot's verification.

## Forms specification delta after G1

Dot read and verified published G1 `514b7b58a0b390618e9983782d7267c09459aee3`, checked parent `4b2cf2794b1a0e3bbf5a7b7da9228a0c02902fef` on main `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0`: 1/6 resolved, 249 unit/integration and 13 distribution checks, offline exact-context compile, and both reviewer rechecks closed. Those results remain the G1 record, not evidence for Forms. G2 did not start.

- 2027-01-02 at 13:09:06 MSK (10:09:06 UTC), owner: «Можно перенести вот этот базовый механизм форм с валидаторами и использовать его там, где нужно».
- 2027-01-02 at 13:09:20 MSK (10:09:20 UTC), owner: «Формы валидатора должны использоваться внутри сервиса.»

The owner authorizes implementing the reusable, service-owned Forms engine in SNT-65, not adding public endpoints or moving actual storage or operation ownership into this Task. The [English delta](spec.md#owner-approved-forms-delta) and [additive T17/T18 trace](forms-source-trace.md) keep earlier requirements in effect outside the explicit expansion. The restricted source is recorded without its project identity in these public artifacts. SNT-13 is the first applicable production consumer; SNT-14 and later real input owners adopt it where needed. No card, existing ticket, production code, G1 evidence or earlier matrix row changes here. Stop after publication for Dot to read the delta; recut and all implementation remain held.

One researcher read the pinned sources using `openai-codex/gpt-6.1-terra` at `medium`; one independent reviewer used `openai-codex/gpt-6.2-sol` at `xhigh` and confirmed closure of the named-partial, cancellation/failure, and import-edge clarifications. The initial local CLI lookup failure and successful authorized retry are in the hash-verified sanitized research receipt. Source and product tests were not run during Specify.

## G2: Approved recut and model selection

Dot read and approved the published [recut](ticket-map.md) at `1ac99b004f64d440a17e175fbb1104e2c5731e14`, including the changed criteria for 05 and 06 and new 07 and 08. G1 is unchanged at 1 of 8 resolved on entry. The ordinary `openai-codex/gpt-6.2-sol` selection at `high` was confirmed. Three implementers use the same provider/model at `high`, and independent Standards and Spec reviewers at `xhigh`. The approved group is only 02, 03 and 07, in that integration order. G3 and SNT-13's separate dependency hold remain in effect.

## G2 checked result

- Resolved [02](issues/02-own-stdio-adapter.md), [03](issues/03-own-http-adapter.md) and [07](issues/07-forms-engine.md) only, integrated in that order. **4/8 resolved.** Checked head `4830a1b6d694b0e7da5dd54b426ca445b059ee5c`, including current main `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0`. The receipt changes only Task records. G1 is unchanged; G3 did not start.
- Scope was checked against the exact sets in the [recut](ticket-map.md#exact-write-sets): stdio connection/registry movement and their callers/guide (02); HTTP/configuration relocation, typed adapter seams and configuration unit import (03); Forms engine and its unit suite only (07). Independent emitted-body comparison verified unchanged executable statements in moved transport/configuration and their runtime callers. The coordinator alone updated the exact allowlist, interim checklist path and Task evidence. No dependency, execution, authorization, external service, public contract or other Task change.
- Final offline `npm run check` exited 0: **284 unit/integration and 13 installed-package tests**, no Linux skips. `git diff --check` and the Conventional Commit checks exited 0. The exact **15 source plus four existing package/build inputs** matched the allowlist. Locked offline `npm ci --offline --ignore-scripts --no-audit --no-fund` and `npm run build` exited 0 in the selected-input stand. Emitted G2 paths existed, old flat names and the future rules module did not. No Docker, image, live or deployment test, next-stage product acceptance, or PR `required` run.
- Focused evidence: 02 baseline and final 5/5; 03 baseline and final 68/68; 07 initial 26/26 and final 35/35. Expected red regressions and corrected intermediate type/lint failures were retained, along with all three combined checks. Checked Forms outcomes distinguish absence/null/zero, validation/cancellation/operational failure and fully cleaned value. The core is dependency-free and has no production consumer; later service and native transaction witnesses are not claimed here.
- Standards raised three major findings (overload soundness, own-only presence and async rejection observation); Spec raised three major (shared overload issue, typed issue paths and detached Date values). Two correction passes and same-reviewer rechecks closed all majors and all Spec findings. One downgraded Standards minor is listed: a malformed asynchronous Promise that prevents intrinsic rejection observation is unsupported; normal rejected Promise and cancellation are covered. No process-wide or arbitrary thenable fallback was introduced.
- Three independent implementers at `high`; both fresh review axes and targeted rechecks at `xhigh`, on the confirmed OpenAI Codex model. Sanitized receipts and SHA-256 manifests, including failed attempts and reviewed scope, are retained in Task QA. All three clean, integrated ticket worktrees/local branches and owned temporary builds/fixtures were removed; the active Task worktree and its pre-existing locked tools remain. No card change, PR, merge to main or deployment. G3 remains held for Dot; the additional reference guidance is a separate documentation checkpoint after this receipt.

## Reference guidance checkpoint after G2

Owner, 2027-01-02 at 13:41:47 MSK (10:41:47 UTC): «А ты можешь во всей этой матрице своей также оставить ссылки на примеры кода из нашего шаблона FastAPI, чтобы агент на него ориентировался и понимал, как примерно реализовывать? ... нужно учитывать специфику стека, технологии ... должна быть похожая реализация».

The [neutral crosswalk](reference-crosswalk.md) supplements all 89 original rows and nine Forms mechanisms without changing either source artifact. All 25 examples were read at the owner-supplied pin by one researcher (`openai-codex/gpt-6.1-terra`, `medium`); the exact clipped ranges and per-row locators are retained and hash-verified in restricted Task QA. Public coverage: 51 rows with an appropriate analogue and 47 reasoned N/A. The examples and their test definitions were read, not executed or treated as Sentinel evidence.

The [06 handoff criteria](issues/06-document-architecture-handoff.md) require later authorized example reads at Prepare/Specify and review of equivalent service/repository/Form behavior, preserving strict TypeScript DTOs, cleaned-only writes, native SQLite transaction guarantees, and stable errors. The [13-candidate read proposal](reference-crosswalk.md#proposed-later-reconciliation-read) is for later read-only reconciliation; no current card, blocker or owner assignment changes. Actual future texts require the owner's exact approval. This documentation checkpoint follows published G2 `d4b94f10ae7ed029a71b45f312b0daa9b4f7ff50` and changes no implementation constraints. G3 is not started and awaits Dot's verification.

Independent review of `e7eb1c6ffe348cdf05d00890d2a1be298d9e206d` rechecked all 25 pinned ranges, the 98 public/private row pairs, neutrality, and the unchanged G2 and source matrix. Its ownership finding is closed: T17 now names SNT-14, and T18 names SNT-15 only for applicable delivery validation, with both obligations carried into the proposed read. The focused documentation suite passed 75/75; direct link and fragment checks cover the Task documents outside that suite's glob. No product or reference suite was rerun. Keep the final restricted appendix and hash manifest in durable Task QA at cleanup; disclose the locator only to authorized future sessions. Neither the appendix nor its locator goes into the repository, cards or PRs.

## G3: Approved checkpoint and model selection

Dot directly verified the G2 receipt `d4b94f10ae7ed029a71b45f312b0daa9b4f7ff50` and approved the published reference checkpoint `c6b7373cf9ff8ffe15d9c6f47904a0e64b26de43`, including 98 unique rows, 51 comparable references, 47 reasoned N/A, 25 distinct examples, 75/75 documentation cases and independent review closure. The ordinary `openai-codex/gpt-6.2-sol` selection at `high` was confirmed. Approved work is only 04 and 08 in parallel from that same tip, integrated in that order. The restricted appendix and 13-owner read proposal stay retained, and SNT-13's separate dependency hold remains in effect.
