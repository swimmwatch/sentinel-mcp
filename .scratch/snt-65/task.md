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

## G3 checked result

- Resolved [04](issues/04-own-runtime-invariants.md) and [08](issues/08-forms-rules-and-service.md) only, integrated in that order. **6/8 resolved.** Checked head `dc5bf50cd1ac2a4179edc361590d466b70c1c683` on included current main `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0`. The publication receipt changes only task records. G4 did not start.
- Verified exact nonoverlapping ticket write sets (04: 21 raw paths including move endpoints; 08: three additions), plus six coordinator-only paths. The old diagnostics/lifecycle blobs are identical to the new leaves, and emitted factory behavior matches the original with identical scalar identity values and independent per-factory objects. The G3 instruction to repair only lost links covers one coordinator-only repair of public pointer P24 after the resource move: the rest of the crosswalk, its 98 rows and its 13-candidate read proposal are byte-for-byte unchanged. No check, owner, policy, source matrix, Forms core, G2 receipt, dependency, execution, authorization or public contract changed.
- Final offline `npm run check` exited 0: **326 unit/integration and 13 installed-package tests**, no Linux skips. Git whitespace and Conventional Commit checks exited 0. The exact **16 source plus four existing package/build inputs** matched tracked candidates; `npm ci --offline --ignore-scripts --no-audit --no-fund` and `npm run build` in the selected build-input tree both exited 0. Old flat paths were absent. This is not a Docker build, native transaction test, final product acceptance or hosted PR check.
- Focused 04: 92 + 39 existing cases passed on baseline and initial move; 15 command/Events passed before and after the correction. Focused 08: 42/42. The strict test-only decoder rejects malformed DTOs before calling the service; the owning service alone runs the declared Form and sends one cleaned typed result after a read-only check on a normalized key within the same synthetic scope. Invalid, cancelled or failed reads never cause a write. No real repository, database, external I/O or runtime consumer was added. Real constraints, same-transaction enforcement and commit outcomes remain with SNT-13 and later applicable owners.
- Standards found one minor (shared identity object lifetime); the same reviewer closed it after the two-factory correction and full gate rerun. Spec found one minor (P24 write-set accounting); the same reviewer accepted the explicit link-only receipt and verified no other crosswalk change. No open G3 findings. The separately documented unsupported malformed Promise limit from G2 is unchanged. Two implementers at `high` and both independent reviewers at `xhigh` used explicitly selected OpenAI Codex Sol. Authorized reference evidence informed 08 and its reviewers without copying raw code or locators.
- The initial and final combined receipts, selected-context manifests, focused attempts (including expected red and corrected lint/format failures), and review readbacks were retained and checked by hash in durable Task QA. Only owned build/test outputs and the two clean integrated ticket worktrees/local branches were removed. The active Task worktree, existing locked tools, G2 receipts and restricted reference appendix remain. No card, PR, merge to main or deployment. G4 requires Dot's verification.

## G4: Approved G3 and model selection

Dot directly verified G3 publication `bb20eaa27ccf9a6f326c2a2061f7843221103138`, checked head `dc5bf50cd1ac2a4179edc361590d466b70c1c683` on main `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0`, 6/8 resolved, the 326 + 13 gate and exact 16 + 4 offline compile, the 04 and 08 focused receipts, and closure of both review findings. The ordinary `openai-codex/gpt-6.2-sol` selection at `high` was confirmed. Approved work is only 05 and 06 in parallel from that same tip, integrated in that order. The restricted appendix, 98-row neutral crosswalk and 13-owner read proposal stay retained, and SNT-13's separate dependency hold remains in effect.

After the initial G4 candidate, whole-Task Standards found that copying a null-prototype Forms record could turn absent fields into inherited values, violating the already approved F1/F-S01 and ticket 07 cleaned-output contract. Dot decided in automatic mode to permit one reversible correction limited to `src/forms/form.ts` and `tests/unit/forms.test.ts`, including a deterministic regression through the existing Forms seam. Ticket 07 remains resolved; there is no new API, dependency, production consumer or other scope expansion. The same reviewer and the full combined gate must clear the correction before 8/8 is published.

## Changed-area checklist

These are per-item conclusions for the changes in this Task, not the milestone audit owned by SNT-18. See the [refactoring checklist](../../docs/agents/workflow/refactoring-checklist.md) and [coverage table](../../docs/engineering/test-traceability.md). Planned storage and delivery evidence remains with the actual consumer.

| Item | Disposition and evidence |
| --- | --- |
| 1 | Clean: [bootstrap](../../src/bootstrap/run.ts) owns the single mode binding; [import contract](../../docs/engineering/imports.md#runtime-owners-and-allowed-imports) lists the exact adapter entries. |
| 2 | Clean: stdio [owns the empty registry](../../src/mcp/stdio/run-stdio.ts); installed discovery lists no production Event type and HTTP has none. |
| 3 | N/A: no Watcher decision, scheduler or observation capability was added. |
| 4 | Clean: separation is enforced for current static owner edges. Execution and production delivery stay out of this Task. |
| 5 | Clean: the [real policy fixtures](../../tests/integration/lint-policy.test.ts) exercise named edges and reject reverse/private crossings; no new execution exception. |
| 6 | Clean: transports still use the same SDK and Node facilities; the new isolated Forms engine and rules add no production adapter or replacement protocol. |
| 7 | Clean: [MCP identity](../../src/metadata.ts), readiness and limits have distinct owners. Independent lifecycle deadlines remain separate. |
| 8 | N/A: dependencies, lock and manifest are unchanged. |
| 9 | Clean: Forms reuse is witnessed through a single [synthetic service](../../tests/integration/forms-service.test.ts); no DI container or fake production port. |
| 10 | Clean: earlier flat modules were removed in the moves; the intentionally unbound Forms interface has direct unit and synthetic use witnesses. |
| 11 | Clean: existing protocol and domain names are retained; Event and Notification are distinct in the delivery handoff. |
| 12 | Clean: Forms and its rules have no I/O, and the synthetic service owns its read-only lookup and write boundary. |
| 13 | Clean after Standards correction: the rule names intermediate lexical path values; path handling remains in its static owner. |
| 14 | Clean with recorded limit: comments cover unchanged lifecycle constraints and the previously recorded unsupported malformed async Promise; no new use of such callbacks. |
| 15 | Clean after whole-Task correction: strict DTO/cleaned type checks include exact field presence, including detached own-only Forms values; native adoption has separate proof obligations. |
| 16 | Clean: unchanged [resource scope](../../src/lifecycle/resources.ts) and its existing regression suite observe acquisition/release. |
| 17 | Clean: startup and stop order remain covered by the existing HTTP and stdio tests; no new resource owner. |
| 18 | Clean: existing fixture deadlines and releases remain, and Forms observes its supplied signal without awaiting asynchronous work. |
| 19 | Clean for current code: old safe runtime codes and Forms validation/cancellation/operational outcomes remain distinct. Native write outcomes are documented for real adopters, not claimed here. |
| 20 | N/A for execution/input from a Watcher: none added. Existing Events error test still verifies redaction. |
| 21 | Clean: [logger](../../src/diagnostics/logger.ts) and existing tests preserve the scalar diagnostic contract. |
| 22 | Clean: [settings reader](../../src/configuration/read.ts) remains the owner of setting validation and safe field errors. |
| 23 | Clean for current boundaries: HTTP caps are preserved; Forms rules have independent byte/code-point and whole-input witnesses. |
| 24 | N/A: no production Event-occurrence ID is created by this Task. Existing synthetic Event identity remains covered. |
| 25 | Clean: CLI remains the process-stream owner and the installed suite verifies protocol stdout. |
| 26 | N/A for new tools/Event types: none are shipped. No feature or public contract was inferred from the synthetic tests. |
| 27 | Clean: installed and in-memory tests retain legacy hiding and modern Events advertisement only where the current adapter supports it. |
| 28 | Clean: the existing CLI, HTTP and stdio contract witnesses were retained and passed the group gate. |
| 29 | Clean: policy, engine, service fixture and packaged behavior use separate owned interfaces; the fake is not SQLite evidence. |
| 30 | Clean: the inert [lint fixtures](../../tests/integration/lint-policy.test.ts) show accepted/rejected paths and loss of the intended diagnostic with only the new rule turned off in memory. |
| 31 | Clean: existing stop/drain tests and synthetic invalid/cancel/read-failure witnesses check specific outcomes and absent effects. |
| 32 | Clean: checks are offline and synthetic; only existing owned HTTP loopback fixtures, no external service or real credential. |
| 33 | Clean: installed test child lifetimes remain bounded and awaited and fixture ports checked on release. |
| 34 | Clean for current guides after the conditional Forms-pipeline update. Historical ticket 01 still has four links to three source paths that resolved at G1 but moved later; retain that closed ticket unchanged and read those links against G1. |
| 35 | Clean: [ADR 0006](../../docs/adr/0006-organize-runtime-by-feature.md) records the current choice without replacing the existing Events, isolation or queue decisions. |
| 36 | Clean: no suppression, lowered threshold or weakened rule. Targeted review fixes stayed within the approved files and existing gates. |

Additional storage/delivery checklist: N/A to this implementation; its proof is assigned to SNT-13/14/15 in the handoff. Source B43 stays N/A; G43 remains the separate SNT-18 audit. The historical ticket 01 link limitation above is not a current guide or compatibility failure.

## G4 checked result

- Resolved [05](issues/05-enforce-directed-imports.md) and [06](issues/06-document-architecture-handoff.md), integrated in that order. **8/8 tickets resolved; the Task remains active.** Checked head `ffbf65ac75cd6c90f87c60320c9790093a870c9d`, including current main `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0`. The final receipt changes only task records. Exact final scope: three 05 paths, seven 06 paths, three coordinator records and the two separately authorized Forms correction paths. No other runtime file, manifest, guard, workflow, archive/context path or Task changed.
- `sentinel/source-boundaries` is a source-only static architecture rule: 16 named roles and descending explicit edges, static imports, type-only and re-export forms including literal import types, exact external dependency ownership and erased-only Forms rules → engine. The configured lint fixture suite passed **66/66**, including **35 comparisons** with only the new rule disabled in memory for the negative witnesses. Existing execution, stdout, dependency and type/size checks remain; the rule does not resolve modules, follow transitive dependencies, loaders or symlinks, or provide an isolation boundary. The guidance and ADR describe service-owned Forms, typed DTO/cleaned-only writes and real transaction evidence for SNT-13+, not a native DB claim.
- Final offline `npm run check` exited 0: **371 unit/integration and 13 installed-package tests**, no Linux skips. This includes 77 documentation and 36 Forms unit tests. Git whitespace and Conventional Commit checks exited 0. Exact context extraction (16 source + four existing package/build inputs), `npm ci --offline --ignore-scripts --no-audit --no-fund`, offline `npm run build` and output readback exited 0; only the authorized Forms core input hash changed from G3. No image, container, native database, live service, deployment or CI run was attempted. This local group gate is not the independent product acceptance.
- G4 Standards found two minors (path readability and skipped-stage wording); G4 Spec found one minor (alias suffix classification). Same reviewers closed all three after targeted changes. Whole-Task reviewers closed the shared Forms presence major on the two-file scope exception and the checklist accounting minor in this record. The previously noted historical G1 link limitation remains nonblocking, as does G2's documented unsupported malformed Promise. No other open findings. Two implementers for G4, one targeted Forms corrector at `high`, and four independent group/whole-Task reviewers at `xhigh` used explicitly selected OpenAI Codex Sol.
- Initial and final offline receipts, corrected focused checks, red and intermediate failures, scope and both review rounds are retained in durable Task QA with SHA-256 readback. The 89-row matrix, Forms trace, 98-row neutral crosswalk, retained restricted appendix, 13-owner later read proposal and G2/G3 receipts remain unchanged. Only the owned temporary builds/fixtures and three integrated ticket worktrees/local branches were removed. The active Task worktree and existing locked tools remain. No card, PR, merge to main, deployment or SNT-13 resumption. After Dot verifies this receipt, the next separate workflow stages are Check the product and later `reconcile-tasks read`; neither started here.

## Separate installed product check

Dot directly verified G4 publication `1e7d2a4139450afc8d86b0ba67c69dd033c0ed0f`, checked parent `ffbf65ac75cd6c90f87c60320c9790093a870c9d` and 8/8 implementation tickets. The ordinary `openai-codex/gpt-6.2-sol` selection at `high` was confirmed for this step. This separate functional attempt ran from clean commit `1e7d2a4139450afc8d86b0ba67c69dd033c0ed0f` (tree `a668dc24873099db3c5612d3cc664187b36743c4`) with refetched main `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0` included; Node `v24.22.3`, npm `11.19.1`.

- `npm run build --silent` exited 0 (90 s cap). The [existing installed-package suite](../../tests/e2e/package.test.ts) ran separately with one worker (180 s cap), reusing its offline pack/install helper and synthetic HTTP fixture. A Task-local receipt adapter forwarded `npm pack --json` and `npm install` unchanged with `--offline --ignore-scripts --no-audit --no-fund` and an owned cache; both exited 0. No tracked tests or product code changed. The 13 existing cases passed without skips, and the same installed executable passed two supplemental observations, both with exit 0. No unrelated unit or integration suite was repeated.
- The tested archive `sentinel-mcp-0.0.0.tgz` was 40,242 bytes and contained 67 files: compiled output plus the manifest, README and license. SHA-256 `6a029384f2fca24e90cf695a61fb519822bdeb45ce9eefe91568d9e3931beb2b`; npm's SHA-512 integrity also matched the same bytes at install. Installed manifest SHA-256 `275d265b045a16b9d2aa57ec5926ea9cea9793a572aa5d50189eb9c7b954406c` matched source, including name/version, `bin`, sole `./package.json` export, internal import mapping, private flag and locked runtime declarations. Installed `dist/cli.js` SHA-256 `cb3781ef4e7f8a1a0eb827a16b657b3865a396361169d4a66ddf8b69a4c8888b` matched the checked build. The suite ran the declared target via Node; it did not invoke the npm `.bin` shim.

| Expected local behavior | Observed on the installed artifact |
| --- | --- |
| Command and identity are unchanged; help does not start HTTP. | Package and MCP identity were `sentinel-mcp` / `0.0.0`; version and help exited 0. Configured HTTP ports stayed unused by help and default stdio. |
| Modern discovery advertises the empty Events registry and has no tools. | Modern stdio discovery advertised Events and `events/list` returned `[]`. Tools were not advertised; the explicit `tools/list` received method not found. The legacy SDK client connected, read identity and pinged. |
| Normal EOF and process signals finish cleanly, with stdout reserved for protocol while serving. | EOF, `SIGINT` and `SIGTERM` exited 0 with protocol-only stdio stdout; the existing injected resource-leak fixture exited 1 rather than hanging. |
| Wrong argument and wrong setting are safely refused. | Argument exit 2 and setting exit 1, empty stdout and fixed diagnostic categories without either synthetic input value. |
| Opt-in HTTP works for the configured synthetic owner and releases its resources. | Existing owned fixture verified readiness 200, stateless modern discovery with the same identity and no session ID, empty HTTP stdout and no echo of synthetic authorization/settings in diagnostics. Repeated `SIGTERM` did not interrupt the held request before drain. The fixture waited for child exits and rebound its owned ports. |

Independent receipt readback by `openai-codex/gpt-6.2-sol` at `xhigh` verified commit and manifest linkage, the offline archive/install chain, the expected/actual observations and cleanup, with these evidence limits: HTTP denial of a non-owner was not exercised on the installed artifact; the negative HTTP cases remain prior integration evidence only. No alternative HTTP fixture or service was used. Forms has no production consumer; its existing synthetic service witness was not rerun here and does not prove a native transaction or new operation. Neither this run nor G4 establishes live callback/sign-in, native SQLite, cross-platform/hosted CI, image or deployment acceptance.

Sanitized receipts and SHA-256 manifests were retained in durable Task QA. The existing suite removed the archive and consumer; empty temporary workspace, disposable cache and the owned build output were removed. Existing locked tools, prior G4 evidence and the restricted reference appendix remain. No PR, merge, card edit, reconciliation read or SNT-13 resumption. The owner additionally requested a separate engineering-rule documentation checkpoint before any reconciliation, PR or merge; it does not change this product receipt.

## Engineering-rule checkpoint scope and decision

The owner asked on 2027-01-02 at 15:26:06 MSK to trace all applicable engineering rules, not just the already checked architecture and Forms rules. At 15:29 MSK the owner added a read-only check for automatic readability formatting and an idiomatic Sentinel implementation. The original 89 source rows, additional Forms trace, neutral 98-row crosswalk, retained private evidence and 13-owner later read remain separate and unchanged. The new [engineering-rule crosswalk](engineering-rule-crosswalk.md) places each reusable intent with its actual Sentinel owner or records why it does not apply; no private locator or raw source content is published.

At **2027-01-02 15:42:15 MSK (UTC+03:00)** the owner approved Prettier plus a compatible pinned development-only ESLint Stylistic package using the normal dependency route. A declaration may be followed directly by an `if`; a suitable user-written blank line is also allowed. Require an empty line after the complete `if`/`else if`/`else` statement when a sibling follows, and before `return` when a sibling precedes it. Do not separate `else` from its `if`, add useless block-edge padding, or change evaluation order. Keep Prettier for wrapping and use one explicit project format command that applies safe layout fixes and then Prettier. The private evidence includes the owner's exact wording. No runtime dependency, protocol/authorization change or new workflow gate was approved.

## Checked engineering-rule checkpoint

- Checked `55845177d9504c1ee445c2499a2721c28d476c06`, with current main `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0` included. The [neutral crosswalk](engineering-rule-crosswalk.md) accounts for **133 inventory rows** (71 overview and 62 individual), plus **17 configuration/syntax details** and **four readability-evidence rows**. The private read verified 329 generated guidance lines (no line 330), 294 separate authoring lines, 118 configuration lines and 106 import-check lines. The other reference's visible current/pinned server commands used standard Go formatting and a separate non-mutating check; the scoped tree, docs/tooling and history-subject audit did not establish a special blank-line tool. The requested comparison ref was unavailable via the authorized read. No general absence or historical parity is claimed. Exact source paths, revision identifiers, supporting files and readback are retained only in restricted Task QA.
- [Agent and engineering guides](../../AGENTS.md), the [review checklist](../../docs/agents/workflow/refactoring-checklist.md) and [test trace](../../docs/engineering/test-traceability.md) now cover meaningful intermediate variables, guard order and lazy callbacks, object lifetime and reuse, multiline calls and typed options, dependency assessment, fixture ownership and specific failure assertions, and evidence and cleanup. The service-owned Forms, strict DTO and cleaned-only repository input rules remain. Bound SQLite inputs, additive migrations, real transaction evidence, stable listing and structured outbound query parameters belong to actual approved future operations. No Python tool, generator, ORM contract, arbitrary parameter-count break or private example payload was imported.
- The [ESLint configuration](../../eslint.config.js) adds only `@stylistic/padding-line-between-statements` on `src/**/*.ts`, with `if` → any sibling and any sibling → `return`. [The format script](../../scripts/format-runtime.ts) filters to that one rule before applying layout fixes; `npm run format` then runs Prettier. Ordinary `lint` still reports unrelated errors; parse or configuration failure stops the formatting path before writes. Do not impose argument-newline lint on Prettier. Normal wrapping, width target 110, strict TypeScript and existing complexity/import/condition/security settings are unchanged. `@stylistic/eslint-plugin` **6.1.2** is pinned development-only, MIT, compatible with the installed Node 24 and ESLint 10.17; official metadata and locked install were checked. No other lock entry or runtime dependency changed. Compared with the published product tree, the only runtime edits are **180 added blank lines across 12 files**. Parsed TypeScript structure, nonblank source and emitted JavaScript apart from blank lines match. No runtime, public contract or authorization behavior changed.
- The first `npm run check` itself exited 0, but its wrapper exited 1 on a disallowed commit type in the unpublished candidate. Rebuilt only that unpublished commit with an allowed subject and an identical tree. Standards also found the initial layout-only CLI could still stop Prettier on unrelated lint errors; this is corrected and witnessed. Both independent Standards and Spec reviewers confirmed all findings closed, including corrected examples, `ENG-READ-02`, checklist and scope wording. The independent source reviewer verified the 133 source joins and flagged coverage qualifications subsequently fixed in the crosswalk. Prior G4 limitations remain as recorded.
- Final offline `npm run check` — **379 unit/integration + 13 installed cases**, exit 0. This includes **74 configured lint-policy, 13 compound-condition and 77 documentation cases**. Both `npm run format` passes preserved every tracked byte; expected red, guard-off, parser/configuration refusal and ordinary-lint independence were retained. Git whitespace and Conventional Commit checks, exact context offline install/build (**16+4**), and local `npm run security` and `npm run lint:workflows` all exited 0. The dependency audit reported zero advisories and 217 verified registry signatures. These are local workflow commands, not hosted CI.
- The separate installed check at `2d7c3a0` remains intact. For this checkpoint it was repeated independently on `5584517`: offline build, pack, same-archive install, 13 cases and two supplemental observations all exited 0. New archive SHA-256 `feab4cdcc694b6e96753f77304d6b7eee08ca086e97596cdfc66dca0c822eb84`; same archive verified at install. Installed manifest SHA-256 `e0765f3871bff2085d3317098e9e743ee062dc500e80c016d89be528c96cdf8b`; installed CLI SHA-256 `cb3781ef4e7f8a1a0eb827a16b657b3865a396361169d4a66ddf8b69a4c8888b` still matches the earlier entry and current build. Same synthetic stdio, safe argument/settings refusals and owned HTTP readiness/discovery/drain observations; ports released. Independent readback confirmed identity, archive linkage and limits. No npm `.bin` invocation, installed non-owner HTTP check, Forms production consumer, native DB, live acceptance, image or deployment.
- The exact diff, failed and successful attempts, before/after fixtures and reviewed evidence were retained by SHA-256. Only owned disposable build/consumer/cache resources and four integrated engineering worktrees/local branches were removed; the Task worktree, locked tools and private appendices remain. All eight implementation tickets remain resolved and the Task remains `claimed`. No PR, merge, card edit or SNT-13 resumption. After Dot verifies this checkpoint, separately read the proposed 13 affected owners and request approval of the exact correction list before any card write.

## Open-card reconciliation read

Dot directly verified engineering publication `fa07210c77f0158e9291dd8f0ff7f69fbacf5163` and its checked parent `55845177d9504c1ee445c2499a2721c28d476c06`. Merge step 2 read all **46 other open board cards**, with blockers and owner comments, using main `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0` already included. The [read record](reconcile-read.md) captures all **47 unique deferred rows / 64 assignments to 13 real open owners**, scope sources and exact independently reviewed Russian patches. **10 proposed / 36 with no patch / 0 unchecked.** No card changes were made.

- SNT-12 — ok: independent installation and rollback/live proof remain.
- SNT-13 — proposed: service Forms, typed native-storage boundary, known/unknown outcomes and safe reread; [exact patch](reconcile-read.md#snt-13--service-boundary-and-native-storage-evidence). G1 retained, G2+ held.
- SNT-14 — proposed: owned formats, atomic Event/delivery and confirmed post-commit handoff; [exact patch](reconcile-read.md#snt-14--a17-t14-t16-t40-t41).
- SNT-15 — proposed: distinguish unknown local result and lost ownership of one attempt; [exact patch](reconcile-read.md#snt-15--t16-t21-t22).
- SNT-16 — ok: still real delivery, renewal and later acceptance.
- SNT-17 — ok: acceptance and blocking live evidence remain separate.
- SNT-18 — ok: still the milestone-wide audit, including G43.
- SNT-19 — ok: T20/T31 don't add a cross-operation predicate; current cited design covers the same evaluation.
- SNT-20 — ok: real reader comparisons are not replaced by lint or Forms.
- SNT-21 — ok: polling, bounds and stop still belong to that owner.
- SNT-22 — proposed: losing one settlement must not change another observation; [exact patch](reconcile-read.md#snt-22--t22).
- SNT-23 — ok: delivery lifecycle and restart remain specified.
- SNT-24 — proposed: service Forms and presence, stable pages at the real list; [exact patch](reconcile-read.md#snt-24--t18-t19).
- SNT-25 — proposed: refuse a foreign association or bad metadata without a delivery write; [exact patch](reconcile-read.md#snt-25--t06). T19 conditional on actual history-query work.
- SNT-26 — ok: operation deadlines and failure evidence remain.
- SNT-27 — ok: milestone scope and blockers unchanged.
- SNT-28 — ok: already inherits the current checklist.
- SNT-29 — proposed: enforce the service Forms and write seam in direct calls; [exact patch](reconcile-read.md#snt-29--t18).
- SNT-30 — proposed: browser-safe artifact and strict submission/service Forms; [exact patch](reconcile-read.md#snt-30--a07-t18).
- SNT-31 — ok: inherited gateway and encoding scope, no new credential route.
- SNT-32 — ok: deletion and access semantics unchanged.
- SNT-33 — proposed: establish and verify first, equivalent, changed and stale revisions without choosing a new version policy; [exact patch](reconcile-read.md#snt-33--t30).
- SNT-34 — ok: scenario and observation remain separate.
- SNT-35 — ok: existing scope and list limits stand.
- SNT-36 — ok: second-system acceptance remains conditional.
- SNT-37 — ok: workflow-only scenario, no runtime delta.
- SNT-38 — ok: isolation decision and real measurement remain separate.
- SNT-39 — ok: synthetic evidence does not settle milestone acceptance.
- SNT-40 — ok: inherited checklist and behavior conservation.
- SNT-41 — ok: T22 already covered by launch and cleanup ownership; no new execution permission.
- SNT-42 — ok: future execution scope unchanged.
- SNT-43 — ok: separate isolation proof remains required.
- SNT-44 — ok: future value transport stays in its own boundary.
- SNT-45 — ok: scenario/command and version rules remain.
- SNT-46 — ok: later actual acceptance remains separate.
- SNT-47 — ok: inherits the checklist, no boundary change.
- SNT-48 — ok: cited page-limit and result contracts still govern.
- SNT-49 — ok: fake-core receiver proof is not real durable storage.
- SNT-50 — ok: existing real write-before-reply contract governs.
- SNT-51 — ok: owner still chooses and accepts the live scenario.
- SNT-52 — ok: unchanged behavior and area review still governed by the linked checklist.
- SNT-53 — proposed: failure ordering, verified private WAL-inclusive copy and preservation of the unreadable original; [exact patch](reconcile-read.md#snt-53--t21-t35).
- SNT-54 — ok: separate candidate installation remains.
- SNT-55 — ok: milestone acceptance and owner publication decision remain distinct.
- SNT-56 — ok for SNT-65: whole-project review inherits the checklist. The prior wording on critical findings is separately noted, not silently corrected.
- SNT-57 — ok: owner release decision and current notes guidance already cover the applicable scope; optional gate rules are not authorization to create a gate.

Independent review narrowed proposed criteria and dropped duplicate or conditional wording (including SNT-19, 41 and 57). The [toolchain guide](../../docs/engineering/toolchain.md#deferred) wrongly still listed Streamable HTTP as deferred; docs-only commit `b4be3d8ce0af7106bcb960889f51b71fa71ae32b` corrected it against the existing transport contract and prior installed receipt. Scoped Prettier, 77 documentation cases and Git checks exited 0; no product check, real service, hosted CI or merge was run for this read. The candidate snapshots and read reports were retained by hash in protected Task QA. Restricted source appendices, prior product and engineering receipts remain intact. Exact wording and card list require owner approval in a separate step. No PR, merge, deploy, blocker/card edit, or SNT-13 G2+ resumption. The Task is still `claimed`.
