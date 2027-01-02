# SNT-65: read-only reconciliation before merge

This is the read step, not approval or a card edit. Checked main `a5a0cef507eb71ac52de5bb8c96acc479bc0cab0` is included in engineering checkpoint `fa07210c77f0158e9291dd8f0ff7f69fbacf5163`. The authorized board read found 46 other open cards, SNT-12 through SNT-57. The comparison used all 46 frozen descriptions, blockers and owner comments, the relevant current public scopes, and the published SNT-12 and [SNT-13 G1](https://github.com/swimmwatch/sentinel-mcp/blob/8435ea2505a2062466d7b8a25395488a8c17ef2f/.scratch/snt-13/task.md#L56-L69) records and tickets. The checked Task is still `claimed`. Its eight implementation tickets remain resolved.

The [source matrix](source-matrix.md) has **47 unique deferred IDs and 64 ID-to-owner links**. The owners are existing open cards. Cross-listed IDs are compared at each owner, not double counted as requirements. The additive Forms trace, [98-row neutral crosswalk](reference-crosswalk.md), [engineering guidance](engineering-rule-crosswalk.md), and SNT-18's separate milestone review are not additions to the 47 count. No external example is evidence that Sentinel storage, delivery or execution works. At Prepare/Specify, authorized owners may obtain relevant examples through approved channels and record what was not available. Public proposals cite only Sentinel.

## Trace of the 47 deferred rows

The distinctions are **body** (explicit today), **source** (retained existing scope or applicable specification), **future proof** (implementation has not yet been checked on its adapted base), **gap** (the text could lead to different implementation or acceptance), and **conditional** (do not create a feature to satisfy a source example). Links to card text in this document refer to the open public issue, not a mutable snapshot used for approval.

### SNT-13 — native store, subscriptions and access cut-off

The [card](https://github.com/swimmwatch/sentinel-mcp/issues/13) and its retained G1–G4 specification were read. G1 01–02 remains complete on its prior base only: 259 unit/integration and 21 distribution cases. The new [application and storage contract](../../docs/engineering/imports.md#application-operations-and-forms) and [G1 transition](../../docs/engineering/imports.md#snt-13-transition-from-the-g1-checkpoint) do not replace that receipt or authorize G2+. Adapt only after verified SNT-65 merge and repeat the named focused and full checks before continuing. Published G1 source file paths describe their original tree.

| ID | Coverage and remaining obligation |
| --- | --- |
| A06 | Gap: the card describes a table behind the SDK, not a typed service/repository port with SQL and persisted rows inside storage. |
| A17 | Gap: existing atomic revocation does not by itself prove a state-dependent check of authoritative current state inside the same short transaction. |
| T01 | Body and G1 source: Node range, native SQLite and packaged boot are specified. Repeat on the adapted base; no additional native dependency. |
| T02 | Body plus G1 ownership/release source: exclusive private owner, concurrent refusal and reopen. Independent stores and abnormal release remain future proof when applicable. |
| T03 | Gap: saving a subscription is not proof of strict shape, key and owner for authoritative persisted records. |
| T04 | Source: the subscription generation and schema version are distinct; refresh and new lifecycle retain their specified behavior. No scenario snapshot type here. |
| T06 | Gap: callback admission does not cover independent strict metadata and association checks before effects. |
| T08 | Gap: a readable no-row result must not hide an unavailable, corrupt or incompatible store or row. |
| T09 | Gap: creation/migration is specified; unknown format or absent existing stamp must not turn it into a fresh store or authorize a write/restamp. |
| T10 | Body/source: copy, rollback and restart. Gap: unknown outcome is not rollback/read failure; verify private WAL-inclusive copy on isolated data, not a new restore command. |
| T11 | Source: one runtime composition and an installed-package seam; a real owned store and packaged restart are future adapted proof, not a synthetic pass. |
| T12 | Gap: actual persisted shape, missing/extra values and mismatched key need operator-level negative evidence, not just a list of columns. |
| T13 | Gap: typed narrow port and comparable operation outcomes on a fake and native SQLite; no generic CRUD. |
| T14 | Body/source: atomic revoke. Gap: confirmed commit, established non-commit and unknown outcome, including late cancellation, need separate native evidence. |
| T27 | G1 source: readiness before drain and owner-held scope. Resource freshness and substituted path/identity remain future proof if applicable. |
| T28 | G1 source: protected own path and sidecars. Alias/concurrency checks preserve unrelated DB/WAL/SHM; not exhausted by a busy result. |
| T30 | Source: refresh preserves subscription generation and ending then recreating starts a new one. Check no-op/stale generation at the actual operation without imposing scenario revision. |
| T32 | Source/future proof: own temporary store round-trip, special keys treated as data, and no fixture included in the installed artifact. |
| T33 | Gap: a generic readable error does not distinguish absent, corrupt, inaccessible and incompatible states without leaking values. |
| T34 | Gap: inventory actual persisted representations, including stamp, and fence changed/unknown shapes without mutating valid neighboring data. |
| T35 | Source: preserve the original and make a private consistent copy before migration. Verification on a disposable copy is not authority for automatic restore. |
| T36 | Gap: freeze validated operation values before waiting and keep writes within the owning contract. |
| T37 | Gap: prove read after confirmed commit and late abort/unknown cases; do not make a new effect to resolve uncertainty. |
| T38 | Gap: real packaged bindings must read/write only the owner's contract, not neighbor tables or private surfaces. |
| T39 | Source: fixed safe diagnostic categories and no raw keys/paths; the failing diagnostic path must not alter stored content. |
| T40 | Gap: storage owns its SQL/format, and lint and adapter evidence enforce the private feature boundary. |
| T41 | Gap: one composition connects real typed bindings without conferring cross-owner access, including on failure. |
| T42 | Gap: an existing missing/damaged stamp does not make the store fresh or authorize restamping. |
| T43 | Gap: distinguish safe categories and a known required version through the real operation without leaking storage/protocol details across the port. |
| T44 | Conditional: use a proven required version only through an applicable real read port, otherwise safe fallback; no invented number or port. |
| T45 | Gap: unknown write outcome is distinct from read failure; fence only affected ownership and inventory both stamp and actual persisted formats. |

The separately approved T17/T18/F-S08 handoff applies where SNT-13 really consumes input: strict DTO at the adapter, typed command, service-owned Forms, only the complete cleaned result to the write port, and a read-only validator with state-dependent checking inside the authoritative native transaction. A fieldless operation is not required to run an empty form. The existing synthetic service test is not a native transaction witness.

### Other deferred owners

| Owner | Actual coverage, gap or conditional requirement by ID |
| --- | --- |
| [SNT-14](https://github.com/swimmwatch/sentinel-mcp/issues/14) | A17/T14/T16: card has write-before-send; distinguish atomic Event and selected delivery rows, confirmation/rollback/unknown, release before wake or send and durable recovery. T05/T31: cited Event schema, identity, origin and size already apply. T40/T41: add the owning port and composition boundary rather than a shared table. `server_test` is fieldless. |
| [SNT-15](https://github.com/swimmwatch/sentinel-mcp/issues/15) | T16: durable identity/ordinary retry already covered; unknown local outcome must not permit blind retry. T21: design separates a completed attempt and an unsaved attempt, not unknown persistence and failed remote response. T22: ownership, bounded stop and durable recovery are separate from mere one-in-flight. No forced Forms operation. |
| [SNT-19](https://github.com/swimmwatch/sentinel-mcp/issues/19) | T20: pure rules and reuse by observation already specified; cross-operation predicate requires actual reuse, no common query language. T31: design and card already identify source/type and relevant value limits. |
| [SNT-22](https://github.com/swimmwatch/sentinel-mcp/issues/22) | T22: cited settlement design already allocates claim, revision, cancellation and ownership in restart; the missing witness is that loss of permission to finish one check does not change a neighboring observation. No new worker interface. |
| [SNT-24](https://github.com/swimmwatch/sentinel-mcp/issues/24) | T18: reject unknown fields already; applicable mutation needs strict DTO, service-owned Forms, presence and cleaned-only write. T19: real cursor is specified; stable tie-break, applied scope and repeat-page observations are distinct. T20: do not infer a shared predicate language from listing. |
| [SNT-25](https://github.com/swimmwatch/sentinel-mcp/issues/25) | T06: body already ties event and live generation; require no write when actual relation or metadata is invalid. T19: history and cursors have a source; when this Task owns a changed history query, use storage ordering, tie-break and bounded pages, not an added query mode. |
| [SNT-29](https://github.com/swimmwatch/sentinel-mcp/issues/29) | T18: unknown fields/incorrect type already have a source. The direct application operation must use the same service-owned Forms path and persist only the complete cleaned type, without revealing secrets. |
| [SNT-30](https://github.com/swimmwatch/sentinel-mcp/issues/30) | A07: existing no-secret-read requirement is not a browser-safe import graph/package witness; constrain only actual browser code. T18: strictly decode submission; use service-owned Forms, not a second browser-owned engine or persistence DTO. |
| [SNT-33](https://github.com/swimmwatch/sentinel-mcp/issues/33) | T04: scenario revision and immutable active observation are already covered by design and card. T30: determine/test first revision, real change, equivalent save and stale conflict without deciding the future version policy here. |
| [SNT-41](https://github.com/swimmwatch/sentinel-mcp/issues/41) | T22: existing launch, limits, cancellation, ownership, refusal and cleanup/restart scope apply. No new runner or permission follows from SNT-65. |
| [SNT-53](https://github.com/swimmwatch/sentinel-mcp/issues/53) | T21: three update paths, queue preservation and failure order specified; verify actual file-effect ordering. T35: make and verify a private WAL-inclusive copy and do not destroy an unreadable original; no stale restore after opening. |
| [SNT-57](https://github.com/swimmwatch/sentinel-mcp/issues/57) | A35: [contributor release guidance](../../CONTRIBUTING.md#review-and-release-notes) distinguishes user-visible PR-linked notes from internal changes; the card already requires an actual release page. A36: owner authorizes exact release version/artifact/channel; no publication is implied. A37: artifact/manifest effects; A38: new entry and correct PR; A39: substantive exceptions; A40: manual/hosted merge and duplicate behavior; A43: safe ranges and failures. The last five matter only if the corresponding policy, gate, exception or merge need is approved or actually used. Do not add a changelog gate or release automation to fill a row. |

## Other open cards

These are read results relative to SNT-65 only. They are not acceptance, review of all past policy decisions or proof of a later product scenario.

| Card | Read result and reason |
| --- | --- |
| SNT-12 | ok — the retained installation guides are not an installation, rollback or live acceptance; its receipts and scope remain separate. |
| SNT-16 | ok — real delivery, renewal and behavior after a day still need the owner's actual trial. |
| SNT-17 | ok — first milestone acceptance and blocking live evidence remain separate. |
| SNT-18 | ok — still the broad milestone audit, including the deferred checklist item G43. SNT-65 checked its own changes only. |
| SNT-20 | ok — reader comparisons and actual source failure/limits are not replaced by import lint or synthetic Forms. |
| SNT-21 | ok — first polling owner, stop and scheduling checks remain with the implementation. |
| SNT-23 | ok — existing delivery lifecycle, repeat and restart remain specified, with no change to the owner. |
| SNT-26 | ok — proof of deadlines and failure behavior stays with the real operation. |
| SNT-27 | ok — the existing milestone acceptance scenarios and blockers remain, not replaced by local package evidence. |
| SNT-28 | ok — already links the live engineering checklist; no need to duplicate the new layout or ownership rules. |
| SNT-31 | ok — existing future gateway and encoding scope, with no new transport or secret-handling rule implied by SNT-65. |
| SNT-32 | ok — deletion/access semantics and their proof remain with the existing operation. |
| SNT-34 | ok — scenario and expected observation remain; SNT-65 did not add it. |
| SNT-35 | ok — scenario proof and list limits remain under the already linked milestone contract. |
| SNT-36 | ok — second-system acceptance with no new server code remains conditional as described. |
| SNT-37 | ok — workflow-only scenario, no runtime or Forms obligation added to it. |
| SNT-38 | ok — isolation decision and real measurement remain separate; import lint is not isolation. |
| SNT-39 | ok — third milestone acceptance remains distinct from synthetic Forms evidence. |
| SNT-40 | ok — the current checklist applies through its existing reference; behavior-conserving review is still required. |
| SNT-42 | ok — execution feature remains future; SNT-65 did not authorize execution or change the owning boundary. |
| SNT-43 | ok — real network/isolation proof remains with the later authorized owner; previous trials are not SNT-65 evidence. |
| SNT-44 | ok — future value transport stays in its own boundary and inherits ordinary service rules only where applicable. |
| SNT-45 | ok — scenarios with commands and existing version/acceptance obligations remain; reusing Forms does not grant execution. |
| SNT-46 | ok — actual milestone and isolation acceptance on its own approved environment remain future. |
| SNT-47 | ok — architecture/checklist details are inherited; accepted execution and network behavior are not changed here. |
| SNT-48 | ok — relevant page limits and result behavior are defined in the cited design, not by Forms alone. |
| SNT-49 | ok — receiver boundary and fake-core evidence remain distinct from actual durable storage. |
| SNT-50 | ok — real checked write-before-reply and typed boundaries are in the cited design; no new deployment path. |
| SNT-51 | ok — owner explicitly chooses and accepts the live scenario; not covered by the local package. |
| SNT-52 | ok — common mechanism, unchanged behavior and area review still governed by the linked checklist. |
| SNT-54 | ok — independent candidate installation still belongs here; the offline install is not hosted or live acceptance. |
| SNT-55 | ok — milestone acceptance and the separate owner decision about release remain. |
| SNT-56 | ok for SNT-65 — whole-project review inherits the changed checklist; a pre-existing wording caveat is noted below. |

The SNT-56 criterion already refers to a blocking task. Its cited [refactoring workflow](../../docs/agents/workflow/refactoring.md#findings) controls the critical case: a genuinely critical finding is fixed with a failing witness and merged first, not merely filed and treated as satisfied. The wording predates SNT-65; no new correction or board dependency is proposed in this read. SNT-31's future secret handling is likewise not changed: a bounded handoff is not durable storage; no new credential handling or assertion about an implementation is inferred.

## Repository readback

[The toolchain guide](../../docs/engineering/toolchain.md#deferred) previously listed Streamable HTTP as still deferred, although the [current server contract](../../docs/engineering/mcp-server.md#streamable-http) and the existing [installed-product check](task.md#separate-installed-product-check) prove the opt-in owner-only transport, liveness and readiness. The scope-only correction removes Streamable HTTP from the deferred list, says that it already exists and leaves event delivery and future-resource readiness checks with their consuming tasks. No code, workflow or card changed. Scoped Prettier, 77 documentation cases and Git checks exited 0; the earlier product evidence was not rerun or relabelled for this docs-only change.

## Proposed exact Russian patches

For separate owner approval, after verification of this read. Space-prefixed lines are exact frozen context. Every `-`/`+` pair is a replacement, and an isolated addition follows the indicated context. No new acceptance bullet, title, status, order, owner or blocker is proposed. Unmentioned body text stays verbatim.

### SNT-13 — service boundary and native storage evidence

The linked evidence covers the strict real record and owner boundaries, native constraints and state-dependent effects, and known/unknown outcomes without broadening the old G1 scope or creating a restore command. Existing Forms policy and the state check apply only at a real operation. The criterion adds distinct native cases and safe recovery, not a generic failure label.

```diff
 - Команда `revoke-access` завершает все подписки и отклоняет выданные раньше токены.
+- Применять [границы Forms и хранения](https://github.com/swimmwatch/sentinel-mcp/blob/main/docs/engineering/imports.md#application-operations-and-forms) и [проверки реального хранилища](https://github.com/swimmwatch/sentinel-mcp/blob/main/docs/engineering/test-traceability.md#future-storage-and-delivery-evidence). Для операции с применимым вводом адаптер проверяет вход, а сервис запускает Forms и передаёт очищенные данные в узкий интерфейс хранения. Зависимая от текущего состояния проверка и запись выполняются в одной транзакции.
```

```diff
-- [ ] Проверены обе границы `engines.node`. Второй процесс с той же базой останавливается с понятной ошибкой. При сбое записи сервер не готов и ничего не подтверждает.
+- [ ] Проверены обе границы `engines.node`. Второй процесс с той же базой останавливается с понятной ошибкой. При сбое записи сервер не готов и ничего не подтверждает. На реальной SQLite проверены подтверждённая запись, установленный откат и неизвестный исход: в последнем случае затронутые операции не возобновляются и запись не повторяется до проверенного восстановления и чтения состояния. Повреждённое или неизвестное состояние не выдаётся за пустую базу и не меняется.
```

### SNT-14 — A17, T14, T16, T40, T41

Write-before-send is not atomic Event and delivery state or post-commit release. Preserve the existing first-send scope, not retry from SNT-15.

```diff
 - [Дизайн](https://github.com/swimmwatch/sentinel-mcp/blob/main/docs/technical-design.md), разделы 8 и 9, [ADR 0004](https://github.com/swimmwatch/sentinel-mcp/blob/main/docs/adr/0004-send-events-from-our-own-queue.md).
+- [Границы хранения и доставки](https://github.com/swimmwatch/sentinel-mcp/blob/main/docs/engineering/imports.md#native-storage-and-delivery-handoff): форматы принадлежат своим возможностям; сборка связывает реальные адаптеры через узкие интерфейсы, без доступа к внутренностям соседней возможности.
```

```diff
-- [ ] Событие записано до отправки. Без подписчика оно остаётся в базе. Тело свыше 256 КиБ не уходит.
+- [ ] Событие и выбранные доставки записываются вместе в той же короткой транзакции, в которой проверяется актуальное состояние подписок. Отправка и пробуждение возможны только после подтверждения записи и выхода из транзакции. При сбое пробуждения запись не повторяется и находится после повторного открытия базы. Без подписчика событие остаётся в базе. Тело свыше 256 КиБ не уходит.
```

### SNT-15 — T16, T21, T22

Do not conflate unknown local persistence with an external timeout. Preserve the existing retry and one-in-flight contracts; prove isolation of an individual lost attempt, not of server shutdown.

```diff
-- [ ] Остановка до отправки, во время неё и до записи ответа не теряет событие. Повтор приходит с тем же номером и тем же телом.
+- [ ] Остановка до отправки, во время неё и до записи ответа не теряет событие. Повтор приходит с тем же номером и тем же телом. При неизвестном исходе записи результата автоматического повтора нет до проверенного восстановления и чтения состояния.
```

```diff
-- [ ] Одновременно отправляется не больше одного события на подписку.
+- [ ] Одновременно отправляется не больше одного события на подписку. Потеря владения одной попыткой не меняет состояние другой доставки.
```

### SNT-22 — T22

Existing settlement rules already cover stale claim, revision, limits and restart; a whole-process stop alone does not demonstrate separate ownership.

```diff
-- [ ] Остановка сервера в любой точке проверки не теряет записанное событие и не создаёт второй записи. Повтор доставки сохраняет прежний номер.
+- [ ] Остановка сервера в любой точке проверки не теряет записанное событие и не создаёт второй записи. Повтор доставки сохраняет прежний номер. Потеря права завершить одну проверку не меняет состояние другого наблюдения.
```

### SNT-24 — T18, T19

The cursor and strict schema already have a source. The addition identifies the service Forms seam and stable storage-side pages, not new filters or list modes. T20 stays local unless a real second use is demonstrated.

```diff
 - Изменение проверяет номер версии, чтобы два действия не затёрли друг друга.
+- [Операции и формы](https://github.com/swimmwatch/sentinel-mcp/blob/main/docs/engineering/imports.md#application-operations-and-forms): проверка входа начинается на границе; сервис запускает Forms для применимых записывающих операций и передаёт на запись только очищенный результат. Фильтры и устойчивый порядок применяются в хранилище до разбиения списка на страницы.
```

```diff
-- [ ] Список показывает все наблюдения с источником, состоянием, последним успехом, следующей проверкой и остатком срабатываний.
+- [ ] Список показывает все наблюдения с источником, состоянием, последним успехом, следующей проверкой и остатком срабатываний. При одинаковых ключах порядка на неизменных данных страницы не пропускают и не повторяют записи.
```

```diff
-- [ ] Устаревший номер версии и неизвестное поле отклоняются.
+- [ ] Устаревший номер версии, неизвестное поле и недопустимые значения, пропуски или null отклоняются без изменения состояния. Отсутствие поля не считается переданным null.
```

### SNT-25 — T06

Add the safe negative on relationship/metadata before creating a delivery. T19 is applicable to a changed real history query, not reason to add one to this card.

```diff
-- [ ] Для непринятых событий за 7 дней создаётся одна доставка на новое поколение со сроком до суток. Уже принятые и события удалённых наблюдений пропускаются, в том числе если их приняли в ожидании отправки.
+- [ ] Для непринятых событий за 7 дней создаётся одна доставка на новое поколение со сроком до суток. Уже принятые и события удалённых наблюдений пропускаются, в том числе если их приняли в ожидании отправки. Чужая связь или неверные метаданные не приводят к записи доставки.
```

### SNT-29 — T18

The strict input schema already has a source; the gap is Forms ownership and equivalent direct-service validation before a write.

```diff
 - Секрет может ввести и Dot, если вы дали его в беседе. Ответ говорит, что ChatGPT его теперь знает.
+- Вход проверяется на границе, а сервис запускает существующие Forms, в том числе при прямом вызове. На запись передаются только полностью проверенные и очищенные значения. Если запись зависит от текущего состояния, проверка и запись выполняются в одной транзакции.
```

```diff
-- [ ] Поле без описания, неверный тип и повтор имени отклоняются с понятной причиной.
+- [ ] Поле без описания, неверный тип и повтор имени отклоняются с понятной причиной без изменения данных, в том числе при прямом вызове сервиса.
```

### SNT-30 — A07, T18

No access to saved secrets does not itself enforce the browser build boundary or the Forms write seam. Existing version activation and secret storage order stay unchanged.

```diff
 - Заодно попробовать: может ли Dot открыть ссылку в своём браузере и заполнить её сохранённым паролем ChatGPT.
+- Браузерный код и общие типы не зависят от Node или внутренних модулей сервера. Отправка строго проверяется на границе; сервис запускает Forms и передаёт на запись только очищенный результат.
```

```diff
-- [ ] Просроченная, использованная и чужая ссылка дают одинаковый отказ без сведений о коннекторе. Если Dot изменил поля, пока страница открыта, сохранение отклоняется.
+- [ ] Просроченная, использованная и чужая ссылка дают одинаковый отказ без сведений о коннекторе. Если Dot изменил поля, пока страница открыта, сохранение отклоняется. Неизвестные поля и недопустимые значения, пропуски или null отклоняются без записи.
-- [ ] Секрета нет в журналах, базе и беседе, ссылки нет в журналах сервера и прокси. Снаружи доступна только эта страница.
+- [ ] Секрета нет в журналах, базе и беседе, ссылки нет в журналах сервера и прокси. Проверка браузерной сборки исключает зависимости от Node и серверных внутренностей; в артефакте и ответе страницы нет сохранённых секретов. Снаружи доступна только эта страница.
```

### SNT-33 — T30

T04 stays covered. The new acceptance text requires distinguishing four cases without deciding whether a no-op changes a revision number.

```diff
-- [ ] Правка сценария не меняет работающее наблюдение, пока его не обновили.
+- [ ] Правка сценария не меняет работающее наблюдение, пока его не обновили. Контракт версий определяет и различает первое сохранение, повтор без изменений, действительную правку и конфликт устаревшей версии; все четыре случая проверены.
```

### SNT-53 — T21, T35

The three update paths are already named. Add acceptance evidence for file-step failure, the private WAL-consistent copy, and preservation of the unreadable original during recovery.

```diff
-- [ ] Ошибка новой версии до открытия возвращает прежнее состояние.
+- [ ] Ошибка новой версии до открытия возвращает прежнее состояние из проверенной приватной копии, включающей подтверждённое состояние WAL.
```

```diff
-- [ ] Восстановление из старой копии завершает все подписки и не повторяет номера событий.
+- [ ] При повреждении базы нечитаемый оригинал не уничтожается; восстановление из старой копии завершает все подписки и не повторяет номера событий.
-- [ ] `docs/deployment.md` описывает все три пути, каждый выполнен на копии данных.
+- [ ] `docs/deployment.md` описывает все три пути, включая безопасный порядок действий при сбое между файловыми шагами. Каждый путь проверен на приватной копии данных, в том числе после повторного открытия.
```
