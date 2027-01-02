# DSL-54 source trace for SNT-65

This is source evidence, not proof of Sentinel implementation. The [Sentinel card](https://github.com/swimmwatch/sentinel-mcp/issues/65) supplies the disposition, check and owner for each row; this trace identifies what the source actually says and where adaptation is needed. All ticket links below point to the immutable merged tree `062eaabd0694d6f103e7a891ae6a64bc7aec12b6`. Read the full [canonical record](https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap/issues/54-safe-storage.md), [specification](https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/spec.md), and [map and adaptation register](https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/map.md#adaptation-register) together: the register covers the original mechanisms; the execution map and individual tickets carry later corrections. Source evidence and ticket-reported test outcomes are not Sentinel checks.

## Trace

| Row / pinned ticket | Source-specific evidence or correction; Sentinel adaptation boundary |
| --- | --- |
| [T01][t01] | Real packaged, typed SQLite configuration behind a lock, MIT licence; no unused dependency. T28 corrects activation and path aliases. Sentinel already chose native `node:sqlite` for SNT-13; no source storage plugin or dependency transfers. |
| [T02][t02] | Cross-process exclusive lock; a surviving lock file is not proof of a holder. Ticket's own three-OS acceptance remains unchecked even though later final-head CI is green; separate job status from individual test evidence. |
| [T03][t03] | Strict authoritative course identity, active pointers and no derived persisted values; Sentinel has subscription rather than course contracts. |
| [T04][t04] | Immutable, validated plan snapshots; T30 rejects first-plan flag on later versions. Sentinel generation and any entity version have distinct meanings. |
| [T05][t05] | Strict composition and text/image versions; T31 corrects first-preparation ID and created-text provenance. Do not copy source-specific record shapes or text thresholds. |
| [T06][t06] | Course history and file metadata validate ownership without file I/O; T30 excludes equal rules from effective change. Portable filenames were explicitly not proven. |
| [T07][t07] | Locked readiness, no fallback, bounded opening wait and separate call-triggered retry. T27 fixes alias, one-shot freshness, route loss and drain; source timing constants are not Sentinel guarantees. |
| [T08][t08] | Classified missing, damaged, newer and unavailable; preserve raw rows and healthy neighbors. T32/T33 supply reopen and medium-failure evidence, T39 bounds keys in diagnostics. |
| [T09][t09] | Stamp only confirmed fresh/known lower generation; unknown existing store cannot be restamped or unsafely mutated. T34 fixes live-parser inventory and damaged-authoritative-record fence; T42 adds missing/damaged stamp diagnosis. |
| [T10][t10] | Acknowledgement, full-disk failure and unknown-state quarantine; T35 preserves a whole unreadable original separately, T36 fixes write scope and snapshots. Sentinel must use genuine atomic SQLite transactions where related effects require them, not this source workaround. |
| [T11][t11] | Packed native composition, lifecycle and isolation; T38–T41 complete port wiring, safe diagnostics and feature-owned inventories. Source installation and runtime layout do not transfer. |
| [T12][t12] | Strict last-place schema under existing test discovery; no storage side effect. Sentinel's first consumed record needs its own schema, not this shape. |
| [T13][t13] | Service-owned narrow read port, typed fake and real SQLite adapter; source reports nonblocking duplicated bindings to revisit when schema changes. No generic repository or unused interface. |
| [T14][t14] | Source scope prepares one deciding write; pre-dispatch cancellation writes nothing, late abort cannot falsify acknowledgement, unknown is not rollback. T37 corrects same-instance read and late-abort regression. Sentinel needs real multi-effect atomicity, not source `TransactionManager` semantics. |
| [T15][t15] | Per-invocation opaque correlation and outcome, no payload/path/raw error; logging failure cannot alter outcome. Preserve Sentinel's existing diagnostic allowlist. |
| [T16][t16] | Deferred source invalidation after confirmed completion and scope release; observer failure must not trigger write retry. Sentinel additionally owns durable event/delivery consistency and post-commit delivery under its queue decision. |
| [T17][t17] | Thin actual transport adapter maps typed outcomes and cancellation; no blanket middleware. Preserve existing Sentinel wire behavior; future operations own new mappings. |
| [T18][t18] | Request DTO validation is distinct from storage records; source transport can drop unknown fields before handlers (T29), so exact unknown-field behavior is transport-specific. |
| [T19][t19] | Source list filters and pages feature-owned snapshots, including unreadable items; Sentinel's eventual list/history must define its own stable ordering and pagination. |
| [T20][t20] | Shared pure predicates only with two genuine consumers; no framework or query DSL. |
| [T21][t21] | Source delegates file/record ordering and restart recovery to a later owner and explicitly does not claim cross-record rollback. Sentinel SQLite transaction and external effects have separate boundaries. |
| [T22][t22] | Operation/worker context and cleanup deferred to real preparation and queue consumers; no worker framework now. |
| [T23][t23] | Evidence trace links typed fake service, real temporary SQLite adapter and composed binding; planned trace is not a passed check. |
| [T24][t24] | Source-specific frameworks and unavailable **source adapter** transaction features are not transferable. This is not a claim that SQLite lacks transactions. |
| [T25][t25] | Evidence-only reverse release: drain, close storage, release lock; partial startup releases only acquired resources. Sentinel already has a lifecycle owner. |
| [T26][t26] | Existing imports, test discovery, package and three-platform CI rather than a second framework. Its coverage-floor follow-up and platform checkboxes remain source-record open; final-head CI statuses alone do not prove detailed coverage-floor disposition. |
| [T27][t27] | Correction: aliased profiles fail closed, freshness consumed once, route loss distinguished from shutdown; during drain gate hidden and lock remains held. Adapt only relevant identity and readiness properties. |
| [T28][t28] | Correction: no inherited same-name gate bypass, no reused freshness on remount; database/sidecar symlink or hardlink targets remain untouched. Sentinel must establish its own filesystem policy. |
| [T29][t29] | Documentation-only source mechanism/owner matrix, existing guides and traceability; no new runtime. Source-specific transport decoder differences do not establish Sentinel decoder behavior. |
| [T30][t30] | Later version cannot use initial-version-only flag; unchanged before/after rules alone are not a change. Portable file naming remains explicitly unproven; apply only analogous real entity rules. |
| [T31][t31] | First preparation needs operation ID; created text cannot assert external provenance; Unicode threshold is source-specific. Adapt provenance/identity, not foreign data model. |
| [T32][t32] | Source reports real temporary-store reopen with null and special keys as inert raw JSON, no fixture in production archive; Sentinel must test its own encoding and archive boundary. |
| [T33][t33] | Unreadable medium, incompatible domain version and non-JSON rows are open failures, not missing rows; correction retained only validated key metadata. Sentinel diagnostics are restricted to its own safe fields. |
| [T34][t34] | Mutations to real record parser kinds/optional fields must trip generation gate; damaged authoritative record fences writes, but unrelated healthy data stays accessible. Note T45 residual inventory gap. |
| [T35][t35] | Separate acknowledged preservation precedes deciding write; failure after preservation leaves preserved copy, not fabricated rollback. Sentinel private backup and native transaction behavior are separate requirements. |
| [T36][t36] | Feature decides replacement; shared writer restricts target to its own last-place key; validated value is snapshotted before waiting. Source has residual split-guard issue noted in T45. |
| [T37][t37] | Same instance reads acknowledged value; quarantine stays unavailable; startup diagnoses once, point reads do not repeat it; late abort tested across native dispatch. |
| [T38][t38] | Real composed read/write ports and nine source-owned tables; fence newer/unknown owner without harming healthy neighbors. Neither table count nor API is a Sentinel requirement. |
| [T39][t39] | Only recognized table-specific key metadata may be logged; preservation records classified separately from feature snapshots and left untouched. Sentinel can require a stricter allowlist. |
| [T40][t40] | Source features own their table-specific formats/ownership; foreign feature storage internals remain inaccessible. |
| [T41][t41] | Composition joins owner-provided inventories without transferring their internals, retaining fence and isolation; no generic framework. |
| [T42][t42] | Existing missing/damaged stamp receives safe diagnostic and no repair/restamp; confirmed fresh store does not produce the warning. |
| [T43][t43] | Neutral typed dependent failures retain safe reason and known version metadata, without transport types. |
| [T44][t44] | Actual read port carries known required version; use generic advice only if unknown. No invented version. |
| [T45][t45] | Unknown write is distinct from ordinary read failure even if outward reason coincides; quarantine/no retry and healthy neighbor remain. **Two nonblocking source findings remain:** preservation guard spans feature and common storage; generation tooling does **not** fingerprint strict stamp and preservation payload shapes. Sentinel card's demand to cover these shapes and avoid cross-owner guard leakage is an adaptation gap to verify, not a completed source fix. |

## Transaction distinction and verification limits

The [source specification's native evidence](https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/spec.md#native-evidence-and-decision) says its particular DSH storage-domain public API exposed individual operations, not a transaction callback/handle; its underlying SQLite unit's private transaction was not a public application transaction. The recorded experiment observed a first write survive failure of a subsequent operation. Therefore the source chose one deciding write plus separately acknowledged preservation. This is an adapter restriction, **not an inherent SQLite limitation**. SNT-65's card instead assigns actual atomic related SQLite changes, rollback, unknown outcomes and recovery to the first real storage consumer; no storage API is specified here.

[DSL-54 issue #14](https://github.com/swimmwatch/dsh-learn/issues/14) is closed, and [PR #92](https://github.com/swimmwatch/dsh-learn/pull/92) merged at the pinned tree. Its public [commit history](https://github.com/swimmwatch/dsh-learn/pull/92/commits) includes final corrections T42–T45 followed by loader identifier and first-lock-attempt fixes. The public GitHub [reviews](https://api.github.com/repos/swimmwatch/dsh-learn/pulls/92/reviews?per_page=100), [review comments](https://api.github.com/repos/swimmwatch/dsh-learn/pulls/92/comments?per_page=100), and [issue comments](https://api.github.com/repos/swimmwatch/dsh-learn/issues/92/comments?per_page=100) are empty; targeted reviewer clearances are reported by the pinned ticket records, not independently visible GitHub reviews. The [final-head check runs](https://api.github.com/repos/swimmwatch/dsh-learn/commits/5f5cdb0fbb0e7cb04f68c4a3e77c480f7674f379/check-runs?per_page=100) show success for Linux, macOS, Windows, package and commits; individual lock-test logs were not examined. The PR and canonical record report Linux packed-product evidence and earlier failures/corrections; those claims were not reproduced here and are not Sentinel acceptance evidence. The ticket/map's older pending or unchecked notes must not be silently rewritten as independent final test observations.

- [Loader identifier correction](https://github.com/swimmwatch/dsh-learn/commit/7b27041857e5dd3ac82f9aa5c4334ceb6bbcedf7) namespaces the private storage, SQLite and domain entries and adds a uniqueness assertion to the archive tests. T01/T11/T28: source loader naming is **not applicable** to Sentinel; installed composition and one exclusive store remain testable through SNT-13's actual entry.
- [First lock attempt correction](https://github.com/swimmwatch/dsh-learn/commit/05e660acca00074d3759cc2d547f27148d3f2988) awaits the first lock attempt before the source loader settles, not the later storage opening. Its controlled-clock witness observes the gate before a usable route. T02/T07/T27/T28: **defer** the store-specific adaptation to SNT-13; prove that an unfinished or failed ownership/migration acquisition never produces MCP readiness or fallback. Do not copy the plugin loader or timed route policy.

[t01]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/01-package-native-sqlite.md
[t02]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/02-lock-profile-database.md
[t03]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/03-validate-course-record.md
[t04]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/04-validate-plan-versions.md
[t05]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/05-validate-published-lessons.md
[t06]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/06-validate-course-history-and-metadata.md
[t07]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/07-compose-private-store.md
[t08]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/08-read-and-classify-records.md
[t09]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/09-fence-unknown-generations.md
[t10]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/10-write-confirmed-records.md
[t11]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/11-wire-and-verify-packed-store.md
[t12]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/12-validate-last-place.md
[t13]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/13-use-last-place-repository.md
[t14]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/14-confirm-one-record-write-scope.md
[t15]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/15-correlate-write-diagnostics.md
[t16]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/16-track-post-commit-events.md
[t17]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/17-track-request-error-adapters.md
[t18]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/18-track-input-forms.md
[t19]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/19-track-filtering-and-listing.md
[t20]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/20-track-specification-predicates.md
[t21]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/21-track-ordered-recovery.md
[t22]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/22-track-worker-operation-context.md
[t23]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/23-track-test-traceability.md
[t24]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/24-record-inapplicable-frameworks.md
[t25]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/25-track-resource-lifecycle.md
[t26]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/26-track-import-and-ci-gates.md
[t27]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/27-fix-private-store-review-regressions.md
[t28]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/28-fix-native-sqlite-activation.md
[t29]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/29-adapt-agent-guidance.md
[t30]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/30-fix-plan-and-history-invariants.md
[t31]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/31-fix-published-lesson-invariants.md
[t32]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/32-prove-portable-native-record-reopen.md
[t33]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/33-classify-native-storage-open-failures.md
[t34]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/34-fix-generation-inventory-and-write-fence.md
[t35]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/35-preserve-unreadable-last-place.md
[t36]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/36-fix-last-place-write-boundary.md
[t37]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/37-read-acknowledged-last-place.md
[t38]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/38-wire-last-place-ports.md
[t39]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/39-bound-storage-startup-diagnostics.md
[t40]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/40-own-course-table-contracts.md
[t41]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/41-compose-owned-course-inventory.md
[t42]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/42-diagnose-existing-generation.md
[t43]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/43-type-dependent-storage-errors.md
[t44]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/44-report-required-version-on-read.md
[t45]: https://github.com/swimmwatch/dsh-learn/blob/062eaabd0694d6f103e7a891ae6a64bc7aec12b6/.scratch/dsh-learn-roadmap-54/issues/45-type-native-write-outcomes.md
