# SNT-65 reference checkpoint

This supplements the immutable [89-row matrix](source-matrix.md) and [Forms trace](forms-source-trace.md). It was prepared after the [published G2 receipt](https://github.com/swimmwatch/sentinel-mcp/commit/d4b94f10ae7ed029a71b45f312b0daa9b4f7ff50). Examples illustrate decisions, not requirements to copy a framework or evidence that a Sentinel check passed. The owner-approved specification, existing contracts and owner assignments still govern.

`F01`–`F25` identify concrete ranges read in an authorized pinned reference. Their private locators are retained separately in Task QA, not here or in card text. A row labeled **N/A** has no adequate analogue among the inspected ranges. Public links point to Sentinel code, tests, design or policy as labeled; design links for deferred work are not verified implementation. The added guidance does not reopen G2 or authorize G3.

Coverage: **98 unique rows**. Architecture: 16 comparable, 28 N/A. Storage/application: 27 comparable, 18 N/A. Forms mechanisms: 8 comparable, 1 N/A. The additive T17/T18 dispositions are explicitly included in their historical row IDs and counted only once each. All 25 neutral references are used; a limited analogue never substitutes for a Sentinel witness.

## Readback and translation rules

- All 25 pinned ranges were readable: 21 code/type references, three test-definition references (`F12`–`F14`) and one guidance reference (`F25`). Ten requested end lines exceeded EOF; the retained appendix uses verified ranges. The test ranges contain 41 distinct test definitions; parameterized cases were not counted separately. No reference implementation or test was executed.
- **Composition and DTOs:** adapt explicit wiring, narrow typed ports, and distinct request/persisted/output DTOs. Do not copy a service locator, DI container, broad DAL or coercing validation. Sentinel decodes strict shape, types, unknown fields and presence before invoking the service; authorized behavior and wire errors stay unchanged.
- **Forms:** `F08`/`F12` show lax conversion, cached/error-triggered validation and asynchronous callbacks, not Sentinel's typed synchronous per-run contract. `F10`'s optional rule can stop on null; Sentinel treats allowed null as presence and its separate string rule stops on exact empty text. Source mode selection can keep multiple conversion errors even in its first-error setting; apply Sentinel's explicit mode and nested-path rules instead. `F25` says to consume cleaned values, but the inspected `F05` call uses separately normalized inputs. Use only a successful cleaned result for writes in Sentinel. `F25` gives broad validation guidance while `F04` contains a rejecting DTO validation step; neither supersedes Sentinel's explicit DTO/service separation.
- **Storage and lists:** `F01` injects a scoped session, `F05` does not expose its commit/rollback scope, and `F14` defines (does not prove) a concurrent uniqueness assertion. A flush or reload in the reference is not durable commit. Preserve Sentinel's one-authoritative-connection SQLite requirements, readiness, private copies, and separate known-rollback/unknown outcomes. In applicable list operations, preserve typed filter/sort, bounds and a stable tie-break; do not copy extra paging modes by default. `F25` mentions query arguments not present in the inspected `F21` signatures. Use the actual interface, not conflicting guidance.
- **Errors and resources:** `F22` can serialize general values and messages, and `F23` maps to its own HTTP envelope; neither demonstrates Sentinel's scalar-only safe diagnostics, cancellation/operational outcomes or MCP wire mapping. `F24` illustrates releasing a slot on actual completion, not a shutdown receipt, an execution boundary or permission to launch work. The native runtime, CI, packaging, versioning, durability and deployment checks remain separately owned and are not proven by these examples.

## Architecture rows

| Row | Owner | Reference | Adaptation or gap; public illustration |
| --- | --- | --- | --- |
| A01 | SNT-65 | F01, F02 | Map the real executable composition and its collaborators, not an inventory of hypothetical layers. [Bootstrap][P01]. |
| A02 | SNT-65 | F03, F04, F05 | Separate ownership by actual adapter, typed records and operation; do not force a horizontal layout. [Ownership spec][P02]. |
| A03 | SNT-65 | F01, F02 | Wire only concrete entry adapters with explicit inputs; no runtime DI framework. [Bootstrap][P01]. |
| A04 | SNT-65 | F03, F05, F23 | Keep the decision in the operation and mapping in its adapter. Preserve cleaned-only writes even where the example does not. [Forms service contract][P08]. |
| A05 | SNT-65 | N/A | Composition examples do not enforce legal imports, re-exports or absence of cycles. [Directed-policy requirements][P03]. |
| A06 | SNT-13 | F03, F04 | Use a consumer-owned port and typed records; concrete SQL and native SQLite ownership remain outside application logic. [Data design][P06]. |
| A07 | SNT-30 | N/A | No browser-safe build or secret-free client artifact in the inspected ranges. [Connector-page ownership][P15]. |
| A08 | SNT-65, SNT-13, SNT-14 | F01, F05, F25 | Explain where real binding, operation and declaration changes belong; separate future data/Event work. [Ownership spec][P02]. |
| A09 | SNT-65 | F05, F13, F23 | Use a small end-to-end operation as an illustration; existing Sentinel client and package tests provide its actual witness. [Installed tests][P17]. |
| A10 | — | N/A | No equivalent subject-specific screen, list hooks or UI subscription. Generic typed listing is addressed in T19. [Actual list owners][P15]. |
| A11 | SNT-65, SNT-14 | N/A | The inspected code does not test generated declarations, package contents or an installed executable. [Installed tests][P17]. |
| A12 | — | N/A | No relevant generator or host dispatch experiment; no implication for MCP SDK behavior. [Server rules][P18]. |
| A13 | SNT-65 | N/A | No equivalent TypeScript naming/format/language convention in the inspected ranges. [Glossary][P26] and [TypeScript rules][P04]. |
| A14 | SNT-65 | F16, F18 | Name sort/filter and bounds at their real owner; distinguish unrelated limits rather than inheriting example values. [TypeScript rules][P04]. |
| A15 | SNT-65, SNT-13 | F03, F22, F23 | Carry typed reasons to the adapter; never derive public failures by parsing raw messages or exporting generic error data. [HTTP mapping][P20]. |
| A16 | SNT-65 | F23 (limited) | Exception-to-safe-failure mapping is relevant; arbitrary exception logging is not a scalar allowlist or stderr separation proof. [Diagnostics rules][P05]. |
| A17 | SNT-13, SNT-14 | F01, F03, F14 (limited) | A bound session and an intended uniqueness race suggest ownership, not SQLite durability, serialized outcomes or an unknown-commit policy. [Data design][P06]. |
| A18 | SNT-65 | N/A | No counterpart for the specific local complexity/size rules and their exceptions. [TypeScript rules][P04]. |
| A19 | SNT-65 | N/A | No direct allow/refuse witness for a TypeScript alias, type-only edge, re-export, dynamic import or cycle. [Directed-policy requirements][P03]. |
| A20 | SNT-65, SNT-30 | N/A | The examples do not establish local equality, compiler or browser-global restrictions. [TypeScript rules][P04]. |
| A21 | SNT-65 | N/A | Role placement is illustrative, but no equivalent placement or nested-path lint witness is shown. [Directed-policy requirements][P03]. |
| A22 | SNT-65 | F12, F13 | Distinguish tests that assert allowed/rejected behavior from a real guard-off lint witness; keep both at the relevant owner. [Testing guidance][P27]. |
| A23 | SNT-65 | N/A | No equivalent independent Standards/Spec review and recheck procedure is shown. [Workflow review][P12]. |
| A24 | SNT-65, SNT-18 | N/A | No counterpart for the per-item refactoring audit or milestone-pair responsibility. [Checklist][P22]. |
| A25 | SNT-65 | F02, F18, F24 | Real collaborators and bounded operations justify shared code; not an argument for a generic container, paging or execution framework. [Checklist][P22]. |
| A26 | SNT-65 | F04, F05 | Separate narrow data shapes and keep checks before effects. The example's manual normalization is not a cleaned-output witness. [Forms service contract][P08]. |
| A27 | SNT-65, SNT-18 | F14, F23, F24 (limited) | Examples cover local boundaries and resource operations only; do not substitute them for safety/CI or milestone audit evidence. [Checklist][P22]. |
| A28 | SNT-65, SNT-13 | F12, F13, F14 | Keep distinct rule, mocked service and real adapter test obligations. Definitions alone do not prove deployed behavior or native SQLite. [Test traceability][P11]. |
| A29 | SNT-65 | N/A | No applicable commit wording or log rule in the inspected ranges. [Workflow checks][P12]. |
| A30 | SNT-65 | N/A | No portable commit types, footers or closure convention shown by the examples. [Workflow checks][P12]. |
| A31 | SNT-65 | N/A | No verified commit-scope policy; preserve local optional scopes. [Workflow checks][P12]. |
| A32 | SNT-65 | N/A | No verified subject/body length rules; preserve the local subject limit. [Workflow checks][P12]. |
| A33 | SNT-65 | N/A | No equivalent per-commit subject check and local PR-language rule in these ranges. [Workflow checks][P12] and [PR template][P13]. |
| A34 | SNT-65 | N/A | No equivalent product PR template or closure evidence in these examples. [PR template][P13]. |
| A35 | SNT-57 | N/A | No release-note ownership or current explanation/deferral split demonstrated. [Contribution guidance][P14]. |
| A36 | SNT-57 | N/A | No adopted version/date/artifact or publication policy from the inspected code. [Release owner][P15]. |
| A37 | SNT-57 | N/A | No manifest-scoped package-content or moved-path release-note gate. [Package illustration][P17]. |
| A38 | SNT-57 | N/A | No current-PR linkage, duplicate-heading test or `Unreleased` certification. [Contribution guidance][P14]. |
| A39 | SNT-57 | N/A | No proposed exemptions or Markdown validation analogue in the reviewed ranges. [Release owner][P15]. |
| A40 | SNT-57 | N/A | No tested union merge behavior for concurrent release notes. Do not assume one. [Release owner][P15]. |
| A41 | SNT-65, SNT-57 | N/A | No equivalent verified PR-only trigger, metadata reread or future conditional gate. [Current CI][P25]. |
| A42 | SNT-65 | N/A | No verified action pins, checkout credential settings or CI permissions in scope. [Current CI][P25]. |
| A43 | SNT-57 | N/A | No safe revision/diff/metadata release-check script in the inspected ranges. [Release owner][P15]. |
| A44 | — | N/A | Foreign organizational process and approval rules remain outside Sentinel. [Local workflow][P12]. |

## Storage, application and evidence rows

| Row | Owner | Reference | Adaptation or gap; public illustration |
| --- | --- | --- | --- |
| T01 | SNT-13 | N/A | No native Node SQLite range, package artifact or real runtime minimum in the inspected ranges. [Data design][P06]. |
| T02 | SNT-13 | N/A | A session factory or duplicate-row test is not a local file lock, crash-release or second-process test. [Data design][P06]. |
| T03 | SNT-13 | F03, F04 | Separate authoritative stored shape and returned record. The example's entity, IDs and permissive conversions are not subscription rules. [Data design][P06]. |
| T04 | SNT-13, SNT-33 | N/A | No agreed entity lifetime/generation or immutable scenario snapshot analogue in the ranges. [Roadmap][P15]. |
| T05 | SNT-14 | F04, F07 (shape only) | Use the separation of declared shapes, not example version/provenance conventions; Event identity, type and limit remain Sentinel's. [Event contract][P19]. |
| T06 | SNT-13, SNT-25 | F04, F05 | Distinguish shape checks from authorized relationship lookups in the operation; no I/O in DTO decoding. [Forms service contract][P08]. |
| T07 | SNT-65, SNT-13 | F24 (limited) | Ownership lasts through completion. The example does not prove readiness, pre-bind cleanup or SQLite startup. [HTTP lifetime][P23]. |
| T08 | SNT-13 | F06, F22 (limited) | Known absence can be distinct from operational failure. Do not map corruption, incompatible versions or missing ownership to absence. [Data design][P06]. |
| T09 | SNT-13 | N/A | No checked SQLite schema stamp, fresh-store recognition or fail-closed migration guard. [Data design][P06]. |
| T10 | SNT-13 | N/A | No demonstrated durable multi-effect SQLite commit, known rollback, private copy or unknown outcome. Flush and duplicate handling do not establish this. [Data design][P06]. |
| T11 | SNT-13 | F01, F02 | Compose only real typed interfaces; rule out fixture or unrelated storage leakage on the actual installed package. [Bootstrap][P01] and [installed tests][P17]. |
| T12 | SNT-13 | F04, F07, F12 | Declare the real persisted shape and test it separately from input/domain validation. Do not copy lax validation. [Forms service contract][P08]. |
| T13 | SNT-13 | F03, F13, F14, F20 | Narrow the repository interface to real operations. Use a typed fake for decisions and a real disposable adapter for actual behavior. [Storage contract][P16]. |
| T14 | SNT-13, SNT-14 | F01, F14 (limited) | Session injection and an asserted uniqueness race are comparison points only. Real same-connection multi-effect commit/rollback, late cancellation and no I/O remain mandatory. [Storage contract][P16]. |
| T15 | SNT-65, SNT-13, SNT-15 | F22, F23 (limited) | Typed outcomes can be mapped without mirroring raw errors; the example does not prove safe scalar correlation or absence of secrets. [Diagnostics rules][P05]. |
| T16 | SNT-14, SNT-15 | N/A | No verified post-commit publication, durable outbox, generation fence or stable retry identity. [Queue decision][P07]. |
| T17 | SNT-65, SNT-13, SNT-14, SNT-24; other actual adapters as applicable | F22, F23, F25 | Preserve distinct validation, cancellation, operational and durable outcomes; map only safe known fields. The example's 422s and general error serialization are not the MCP wire contract. [HTTP mapping][P20] and [Forms delta][P08]. |
| T18 | SNT-65 engine; SNT-13 first actual consumer; SNT-14/15/24/29/30 and later actual input owners as applicable | F04, F05, F07, F08, F09, F12, F13, F25 | Keep strict DTO presence at the adapter and apply reusable typed Forms inside the service. Source lax conversion and the service not consuming cleaned values are differences, not alternatives. [Additive disposition][P28] and [Forms tests][P09]. |
| T19 | SNT-24, SNT-25 | F06, F15, F16, F17, F18, F19, F21 | Compare allowlisted filter/sort, a stable tie-break, limits and result shape on the real list. Avoid generic query DSL, extra paging modes or absent arguments claimed in guidance. [Tool design][P21]. |
| T20 | SNT-19, SNT-24 | F15, F16 (limited) | An operation owns an explicit typed predicate or operator. Share one only when there is evidenced repeat use; no general query language. [Rule and list owners][P15]. |
| T21 | SNT-15, SNT-53 | N/A | No ordering proof for file or external effects, restart recovery, or rollback of an installation. [Queue decision][P07] and [data design][P06]. |
| T22 | SNT-15, SNT-22, SNT-41 | F24 (limited) | Track owned completion and stop waiting safely. This does not prove job restart handling or qualify as a runner, network or isolation mechanism. [Shared resource lifecycle][P24]. |
| T23 | SNT-65, SNT-13 | F12, F13, F14 | Keep engine, typed-fake service and real adapter tests separate; reference definitions are not PASS results or a second test registry. [Test traceability][P11]. |
| T24 | — | N/A | Do not port the Python application framework, async DAL or process model. Their presence does not justify a dependency or imitate native transactions. [Import guidance][P03]. |
| T25 | SNT-65, SNT-13 | F24 (limited) | A slot ends on actual completion. The example does not prove application startup/drain, reverse cleanup or failure precedence. [Resource scope][P24]. |
| T26 | SNT-65 | N/A | No equivalent TypeScript lint guard, dependency/CI configuration or published package check in the reviewed ranges. [CI][P25] and [testing guidance][P27]. |
| T27 | SNT-13 | N/A | No checked owned store path, freshness proof or remount/drain lock policy. [Data design][P06]. |
| T28 | SNT-13 | N/A | No symlink/hardlink, sidecar or filesystem lock proof. [Data design][P06]. |
| T29 | SNT-65 | F25 (guidance only) | Keep one placement guide tied to actual use and tests. Where guidance and implementation differ, record the gap rather than inventing a feature. [Forms trace][P28]. |
| T30 | SNT-13, SNT-33 | N/A | Optional update fields alone do not prove no-op equality, first-version or concurrent generation rules. [Data design][P06] and [scenario ownership][P15]. |
| T31 | SNT-14, SNT-19 | F04, F07 (shape only) | Declare an operation’s own validated data shape. Event identity, provenance and rule types remain independently defined. [Event contract][P19] and [rule owners][P15]. |
| T32 | SNT-13 | N/A | A repository race definition does not show portable file reopen, inert keys or packed-fixture exclusion. [Storage contract][P16]. |
| T33 | SNT-13 | F22, F23 (limited) | Classify internal error separately from user-facing refusal. No equivalent storage-corruption or medium diagnosis demonstrated. [Storage contract][P16]. |
| T34 | SNT-13 | N/A | DTO inventory is not a persisted format/sidecar/stamp inventory and mutation fence. [Data design][P06]. |
| T35 | SNT-13, SNT-53 | N/A | No consistent private pre-migration copy or damaged-store recovery witness. [Data design][P06]. |
| T36 | SNT-13 | F03, F05, F07 | Keep replacement policy in the narrow operation and typed repository. Validate and snapshot accepted input before waiting; do not copy generic persistence access or manual raw-value use. [Forms service contract][P08]. |
| T37 | SNT-13 | F05 (limited) | A reload illustrates returning current state, not read-after-confirmed-commit, unknown result handling or late cancellation semantics. [Storage contract][P16]. |
| T38 | SNT-13 | F01, F02, F03 | Composition wires actual read/write owners. The example has no proof of native table ownership fences or installed round trip. [Bootstrap][P01] and [storage contract][P16]. |
| T39 | SNT-13 | F23 (limited) | Stable safe public refusal can be mapped separately. Startup diagnostics and scalar allowlists need their own tests. [Diagnostics rules][P05]. |
| T40 | SNT-13, SNT-14 | F03, F04, F20 | Distinguish stored rows from operation types at a narrow interface; no proof of cross-owner import bans or table fences. [Storage contract][P16]. |
| T41 | SNT-13, SNT-14 | F01, F02 (limited) | Explicit composition names actual providers. The example does not establish feature inventories, owner isolation or a durable fence. [Bootstrap][P01]. |
| T42 | SNT-13 | N/A | No existing versus fresh SQLite stamp diagnosis or safe-read decision. [Data design][P06]. |
| T43 | SNT-13 | F03, F22, F23 (limited) | Carry a typed safe category through the real port. Do not infer a required version or leak driver/HTTP data. [Storage contract][P16]. |
| T44 | SNT-13 | N/A | No checked-version read path or verified required-version fallback. [Storage contract][P16]. |
| T45 | SNT-13 | N/A | No equivalent durable unknown-write state, scoped quarantine or complete stamp/preservation inventory; generic errors are not evidence. [Storage contract][P16]. |

## Forms trace

The additive T17 and T18 dispositions are covered in their rows above; the nine independent mechanism rows below retain their own witnesses.

| Row | Owner | Reference | Adaptation or gap; public illustration |
| --- | --- | --- | --- |
| F-S01 | SNT-65 engine; real service owners | F07, F08, F09, F12 | Keep exact own-field presence, nullable/default and scoped partial semantics. Lax type conversion or null defaults cannot replace deliberate TypeScript presence. [Approved engine behavior][P08] and [unit tests][P09]. |
| F-S02 | SNT-65 | F08, F12 | Compare filtering, normalization and clean order but do not add conversion ahead of filters or expose partially cleaned values. [Engine][P10] and [unit tests][P09]. |
| F-S03 | SNT-65 | F08, F10, F11, F12 | Adapt explicit stop versus stop-with-issue. Do not treat null as the exact-empty string rule or inherit async validators. [Forms delta][P08]. |
| F-S04 | SNT-65 | F08, F09, F11, F12 | Adapt nesting and positional issue paths to typed child/list output, container short-circuit and declared index segments. [Unit tests][P09]. |
| F-S05 | SNT-65 | F08, F11, F12, F24 (limited) | Preserve separately specified mode aggregation, cancellation and mixed operational outcomes. Error grouping or limiter shielding does not prove Sentinel's combined-cause semantics. [Forms delta][P08] and [unit tests][P09]. |
| F-S06 | SNT-65 rules ticket | F10, F12 (partial) | Use appropriate typed rule shapes only. Source optional/null and trim behavior differ; the specified UTF-8/code-point limits and full-input regexp still need their own witnesses. [Rules criteria][P29]. |
| F-S07 | SNT-65 | F08, F11, F12, F25 | Adapt catalog and nested error paths, not cached per-mode evaluation, lazy error-triggered validation or source message/data serialization. [Engine][P10] and [unit tests][P09]. |
| F-S08 | SNT-65 test fixture; SNT-13 and later real owners | F03, F04, F05, F07, F13, F14, F25 | Preserve strict DTO, service-owned Forms, and cleaned-only repository writes even where `F05` does not consume cleaned output. Prove state checks and dependent writes in the same native transaction at the actual consumer. [Service contract][P08] and [fixture criteria][P29]. |
| F-S09 | — | N/A | No portability claim for Go/Python surface, dialect or async ORM semantics; do not copy an application DTO, public error envelope or UI renderer. [Additive dispositions][P28]. |

## Proposed later reconciliation read

These are 13 reference-review candidates from the [roadmap][P15], not current card findings and not an instruction to edit them. The later `reconcile-tasks read` step checks actual open board state, blockers and exact current text, then compares this matrix and the approved Sentinel contracts. Report `ok`, exact proposed Russian wording for real drift, or `unchecked`; no change until the owner approves the exact reconciled list. Do not place private locators on a card, comment or PR. If an example is relevant, the authorized implementer reads it at Prepare/Specify through the retained reference appendix or direct authorized instructions; their public source is this neutral crosswalk. Reviewers compare equivalent observable service/repository/Form behavior, not syntax, and report gaps rather than filling them with a different stack.

| Candidate | Read-only comparison focus |
| --- | --- |
| SNT-13 | T01–T14, T25 and applicable storage corrections: first real Forms adoption, strict DTO, owned native SQLite port and transactional checks; never take the session/ORM example as durable evidence. Existing dependency hold remains. |
| SNT-14 | T05, T14, T16–T18, T31, T40–T41: real Event/queue ownership, stable identity and post-commit handoff. For an applicable input, review strict DTO decoding, safe outcome mapping and service-owned Forms; no delivery evidence from the example. |
| SNT-15 | T15–T16, T18, T21–T22: verify retry/unknown outcome, completed-attempt identity and stop behavior. Review service-owned Forms only where a delivery operation has applicable input validation; no forced form on empty requests and no different external guarantee. |
| SNT-19 | T20, T31: predicate and value ownership only at actual deterministic consumers; do not inherit an ORM query framework. |
| SNT-22 | T22: watcher settlement, generations and owned bounded work, not an extra worker API. |
| SNT-24 | T17–T20: strict input/operation forms where needed, stable typed filter/sort and paging, no convenience coercion or speculative list modes. |
| SNT-25 | T06, T19: real history queries, ownership and bounded stable pages; keep typed shape independent from persisted rows. |
| SNT-29 | T18: actual connector input, service declaration and persistence ownership; no exposure of secret fields or form internals. |
| SNT-30 | A07, A20, T18: strict submission DTO separate from service Forms, browser-safe public fields only, no browser copy of engine/storage. |
| SNT-33 | T04, T30: explicit scenario revision and first/next/no-op rules, with inapplicable source snapshot behavior recorded. |
| SNT-41 | T22: resource lifetime may be a comparison, never authority for a runner, network policy or execution isolation; retain existing owner approvals. |
| SNT-53 | T21, T35: backup, recovery and update ordering need actual native/storage evidence; no applicable template deployment proof. |
| SNT-57 | A35–A41, A43: release and packaging decisions stay with their owner; the inspected ranges supply no release automation analogue. |

SNT-12 and the milestone-wide SNT-18 audit keep their separate roles. No dependent card, blocker or owner decision changes at this checkpoint.

[P01]: ../../src/bootstrap/run.ts
[P02]: spec.md#implementation-decisions
[P03]: spec.md#snt-65-02--directed-imports-and-private-interfaces
[P04]: ../../docs/engineering/typescript.md
[P05]: ../../docs/engineering/logging.md
[P06]: ../../docs/technical-design.md#4-data
[P07]: ../../docs/adr/0004-send-events-from-our-own-queue.md
[P08]: spec.md#owner-approved-forms-delta
[P09]: ../../tests/unit/forms.test.ts
[P10]: ../../src/forms/form.ts
[P11]: ../../docs/engineering/test-traceability.md
[P12]: ../../WORKFLOW.md
[P13]: ../../.github/PULL_REQUEST_TEMPLATE.md
[P14]: ../../CONTRIBUTING.md
[P15]: ../../docs/roadmap.md#who-owns-what
[P16]: spec.md#snt-65-04--storage-application-service-and-repository-contract
[P17]: ../../tests/e2e/package.test.ts
[P18]: ../../docs/engineering/mcp-server.md
[P19]: ../../docs/technical-design.md#8-events-and-delivery
[P20]: ../../src/mcp/http/dispatch.ts
[P21]: ../../docs/technical-design.md#9-tools
[P22]: ../../docs/agents/workflow/refactoring-checklist.md
[P23]: ../../src/mcp/http/run-http.ts
[P24]: ../../src/lifecycle/resources.ts
[P25]: ../../.github/workflows/ci.yml
[P26]: ../../GLOSSARY.md
[P27]: ../../tests/README.md
[P28]: forms-source-trace.md#additive-dispositions-and-witnesses
[P29]: issues/08-forms-rules-and-service.md#acceptance-criteria
