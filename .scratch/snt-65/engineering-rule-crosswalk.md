# SNT-65 engineering-rule crosswalk

This engineering checkpoint changes no runtime behavior, runtime dependency, public contract or downstream owner. The 133 inventory rows are preserved below: 71 overview rows and 62 individual rows. Overlapping ranges are intentional: the overview establishes scope, while the individual rows preserve qualifications. E identifies generated-project guidance, R separate authoring guidance, C configuration and I an import-syntax implementation. The last substantive E line is 329; there is no E:330 inventory item. The supplemental C/I rows join the overview to the corresponding contract evidence by artifact and are not extra inventory rows. The trace neither runs the source tooling nor validates its behavior.

**Already** means Sentinel stated the applicable rule before this checkpoint; **equivalent** means a different Sentinel mechanism serves the same purpose within the stated limits. **Adapt** retains the relevant intent under Sentinel's own policy. **New** identifies additional guidance from the audit, with current implementation or future adoption distinguished explicitly. **N/A** means the source technology, operation or audience is absent from this scope. Links point only to public Sentinel owners.

## Checked G4 and remaining engineering guidance

- The [checked G4 record][g4] covers Sentinel's source-only directed import rule: 16 roles, explicit descending edges, exact external dependency ownership, and an erased-only Forms rules-to-engine edge. Coverage includes alias, relative and nested paths, static imports, type-only imports, re-exports and literal import types. The recorded lint suite passed 66/66, with 35 comparisons in which only the new rule was disabled in memory for negative witnesses. This isolates the source-rule diagnostic from other checks. Existing execution, stdout, dependency and type/size checks remain separate. The rule does not resolve modules, follow transitive imports, loaders or symlinks, or establish runtime isolation. See [policy and witnesses][lint] and [G4 traceability][trace].
- G4 documents the adapter/service division, service-owned Forms, typed cleaned-only write input, and the synthetic service witness. It neither implements a production Forms operation nor proves native SQLite. The earlier [architecture, storage and Forms accounting][accounting] remains 98 distinct rows (89 original plus nine additive Forms mechanisms, with shared entries counted once). That accounting and the independent [installed product check][product] remain separate evidence; the E/R/C/I trace does not replace them.
- The checkpoint's engineering-guide and layout changes are separate from G4. The linked guides now cover staged expressions, lazy callbacks, object lifetime, dependencies, verification and test ownership. The runtime layout rule is enabled as described in the [readability outcome](#readability-formatting-evidence), not inherited from either reference formatter. Guidance for future SQLite, outbound requests and listing applies only when an actual owning operation exists.
- Keep the [downstream handoff][handoff]: SNT-13 owns the first native SQLite implementation and first applicable Forms operations. Its G2+ hold remains until verified SNT-65 merge, adaptation on its own branch and successful adapted G1 checks. SNT-14 owns the first Event, coupled delivery state and first signed send; SNT-15 owns delivery progression, retries and queue readiness. They and later consumers adopt [Forms][forms] only when they own applicable inputs. SNT-12 keeps installation and live acceptance. [Other assignments][future] are unchanged, including SNT-22 settlement, SNT-24/25 real list/history and SNT-18's separate broad audit. No speculative operations, tooling or branch/card changes follow from this trace.

## Overview rows

### General, expressions and communication

| Source | Rule | Disposition and Sentinel destination |
| --- | --- | --- |
| E:1–8 | The generated project combines a Python backend with shared root tooling. | **N/A** — Sentinel is a Node/TypeScript MCP server. |
| E:11 | Limit implementation to the requested behavior and keep it easy to read. | **Already** — [dependency and reuse guidance][deps] favors the smallest sufficient solution. |
| E:12–14 | Let names and structure do the explaining; reserve comments for necessary constraints, workarounds and tooling directives rather than narration or change history. | **Adapt** — [TypeScript comments][comments] cover code constraints; the broader artifact rule is guidance, not a lint rule. |
| E:15–16 | Simplify first; explain unavoidable complexity above the source trigger, and decide comment removal separately. | **Adapt** — keep the [local limits][accounting] (cyclomatic 15, cognitive 20); a comment is not an exemption, and the source trigger of 10 does not carry over. |
| E:17–19 | Verify library guidance when necessary; trace flows with the existing index and use search for unresolved references; ask rather than guess at a missing requirement. | **Adapt** — keep [Sentinel's decision process][decisions]; documentation and search tools depend on the session. |
| E:23–25 | Apply expression rules only to changed code, including test, script and migration code. | **Already** — [TypeScript scope][ts] covers changed files; the source migration stack is absent. |
| E:26–29 | Give a meaningful name to reused or staged work and to expressions whose order, effects or ownership need to be clear; avoid names that add no meaning. | **Adapt** — [expressions][expressions] and [resources][resources] cover the main criteria; make the no-noise qualification explicit in guidance. |
| E:30–32 | Use simple lookups, calculations, conversions or literals directly where an extra name would not help. | **Already** — [expressions][expressions] permit short, clear expressions without enumerating syntax. |
| E:33–34 | Name substantive parsing, validation and normalization steps; line breaks alone do not clarify evaluation. | **Adapt** — [expressions][expressions] covers staged computation; reserve layout guidance for a separate rule. |
| E:35–39 | Inline cheap one-off conversions; construct stateful objects explicitly, reuse them within their owned lifetime, and keep purposely independent instances separate. Do not cache just to avoid construction. | **Adapt** — the [lifecycle owner][resources] is already explicit; make reuse and lifetime extension qualifications reviewable. |
| E:40–42 | Keep clear declarative library forms, while factoring meaningful computation out of them. | **Adapt** — apply [expression clarity][expressions] to declarative calls without mandating an extra variable for each one. |
| E:43–45 | A builder chain can be inline, but name its complete result before passing it on; review its arguments under the ordinary expression rules. | **New** — builder-specific guidance belongs with [expressions][expressions], not an exception to existing checks. |
| E:46–48 | Inline a small callback; name a callback with meaningful stages without turning deferred work into immediate work. | **Adapt** — [expression and evaluation guidance][expressions] applies; document the callback qualification. |
| E:49–50 | Extract within the existing branch, iteration or callback so condition, sequence, laziness and lifetime do not change. | **Adapt** — [order and guards][expressions] already apply; use the same test for deferred or repeated work. |
| E:51–87 | Examples show applications of the expression and ownership rules. | **N/A** — illustrations add no independent obligation and are not reproduced. |
| E:88–90 | Use the designated forge interface and confirm target and state before writing. | **Adapt** — use the [Sentinel workflow][pr] and explicit [publication authority][maintenance], not another forge's commands. |
| E:92–99 | Commit one logical change under the local Conventional Commit policy, with an imperative, bounded subject and reviewed stage; preserve unrelated work and publish only with authority. | **Adapt** — [maintenance][maintenance] and [workflow checks][checks] own Sentinel's exact subject/type limits and authorization. |
| E:101–112 | Trace the flow, then stop at the first adequate choice: omit unnecessary work, reuse project code, use platform facilities, reuse an installed dependency or write the smallest new code. | **Already** — [dependencies][deps] favor reuse and the platform before an addition; no new abstraction is required. |
| E:114–116 | Extend a solved mechanism or explain why it will not work; simplification must preserve validation, data integrity, access, security, accessibility and required compatibility. | **Adapt** — [dependencies][deps] and the [review checklist][checklist] own reuse and boundary checks; apply accessibility when the affected artifact has that responsibility. |
| E:118–131 | Compare maintenance, adoption, license, transitive cost and work displaced before adding a package. Record the trade-off; do not infer quality from a version, and favor an already exercised option or small own code when warranted. | **Adapt** — [dependencies][deps] already covers maintenance, licensing and transitive review; the additional decision criteria are guide material. |
| E:133–145 | Use plain professional language, established terms and factual phrasing, with language chosen by artifact. | **Adapt** — [development][development] defines project and tracker language; prose guidance need not duplicate session instructions. |
| E:146–150 | Answer directly; support factual claims or label uncertainty, and distinguish completed, skipped and failed work. | **Adapt** — [sharing guidance][sharing] owns check disclosure; apply the same evidence standard to checkpoint claims. |
| E:152–166 | Structure artifacts; in chat give the answer and any next actor plainly, without repeating the request. | **Adapt** — artifact headings and evidence fit [sharing guidance][sharing]; chat response style is session scope. |

### Operations and diagnostics

| Source | Rule | Disposition and Sentinel destination |
| --- | --- | --- |
| E:168–178 | Run the necessary host processes against verified existing dependencies; check actual endpoints, settings precedence and the locked environment; avoid implicit installs and live data. | **Adapt** — [run resources][run] and [local commands][commands] own the host-first, bounded setup; source-stack configuration does not carry over. |
| E:180–187 | Preserve durable development state; verify isolated test database/queue ownership, use synthetic input and stop only processes from the run. | **Adapt** — [run resources][run] covers those protections; [native SQLite evidence][future] owns the actual store checks. |
| E:189–225 | Allocate an ignored run record and distinct owned sessions and ports; keep security checks, distinguish a live process from readiness and acceptance, and keep monitoring and cleanup within the run. | **Adapt** — [run resources][run] and [HTTP lifecycle][roles] cover the common intent, not the source's monitoring or worker model. |
| E:227–240 | Run the narrowest relevant check first and the required gate afterward; retain actual statuses and separate reruns; correlate bounded diagnostics without exposing sensitive data. | **Adapt** — [commands][commands], [sharing][sharing] and [diagnostic privacy][privacy] own these checks and limits. |
| E:242–253 | Verify the active interpreter and matching debugger; attach to the owned process only, avoid permission changes and secret inspection, and clear breakpoints. Attachment is not test success. | **Adapt** — [Node diagnostics][diagnostics] verifies the running version, uses the supported local inspector only for owned processes and preserves cleanup; Python-specific attachment steps are N/A. |

### Backend, imports and service boundaries

| Source | Rule | Disposition and Sentinel destination |
| --- | --- | --- |
| E:255–257 | Run and fix the backend lint and format checks after changing backend code. | **Equivalent** — use the TypeScript [check gate][commands] rather than the Python tools. |
| E:258–262 | Put tests at the layer that owns behavior, group substantial backend tests into classes, reuse substantive fixtures, use real adapters for integration and doubles at unit seams, and keep transaction dependencies tied to the same scope. | **Adapt** — [test guidance][tests] and the [transaction boundary][forms] apply; source test organization and fixture infrastructure do not. |
| E:263 | Exercise configured authentication through real admission paths, without bypasses; malformed credentials belong in explicit refusal tests. | **Equivalent** — keep the [HTTP test seam][http] and existing admission/dispatch boundaries, not source client or credential details. |
| E:264–265 | Build requests with shared typed factories rather than by hand; make reusable preparation a fixture rather than a plain helper. | **Adapt** — [test guidance][tests] favors deterministic owned fixtures; no foreign factory library or blanket ban on explicit payloads. |
| E:266–273 | If a failure class has multiple causes, assert the relevant discriminator; do not add redundant checks for a unique cause. | **Adapt** — [test guidance][tests] already calls for cause-specific assertions; preserve the detailed qualifications below. |
| E:274 | Test behavior at its seam; use architecture lint, not general unit or integration assertions, for protected dependency edges. | **Already** — [test guidance][tests] and [static policy][lint] separate behavioral checks from inert policy witnesses. |
| E:275 | Make requirement-to-test coverage discoverable without relying on prose-only labels. | **Adapt** — [test traceability][trace] provides the link from criterion to evidence; no new marker or registry is required. |
| E:276; C:49–118; I:15–104 | Centralize dependency contracts, exceptions and syntax constraints rather than bypassing them at call sites. | **Equivalent** — [static import policy][lint] has its own witnesses and exact edge classification; it does not duplicate indirect-import treatment. This inventory range is not the full I contract. |
| E:277 | Prefer positional arguments except when the source API requires named options or uses them declaratively. | **N/A** — TypeScript has no Python keyword-argument call syntax. |
| E:278–281 | Keep service inputs independent of storage; let repositories own data access and drop to lower-level statements only where their normal operations are insufficient. Preserve query refinements before pagination or locking. | **Adapt** — [operation boundaries][forms] put SQL and row mapping with the adapter; repository details wait for real consumers, not a generic layer. |
| E:282–283 | Build statements with typed constructs and bound input; use text only for unsupported features or necessary fragments. | **Adapt** — preserve parameter binding and adapter ownership at the real [SNT-13 storage seam][handoff]; no foreign SQL tool is implied. |
| E:284 | Keep only genuinely general behavior in shared utilities; place decisions and concrete mechanics with their owners. | **Already** — the [placement map][roles] is feature- and responsibility-owned. |
| E:285 | Keep transport adapters thin, workflows with typed services, and stateful dependency composition at the process boundary. | **Adapt** — [placement][roles] and [operation guidance][forms] establish composition and ownership without a dependency container mandate. |
| E:286 | Route system checks through a common mechanism and fail startup on missing or cyclic dependencies. | **Adapt** — use the one [readiness owner][roles] and validate required acquisition; there is no general startup dependency graph. |
| E:287 | Assign external resources one owner; validate settings before acquisition, clean up partial startup and shutdown, and avoid blocking an async execution path. | **Adapt** — [resources][resources] and [configuration][configuration] own lifecycle; preserve the separately approved synchronous native transaction scope. |
| E:288 | Handle known errors by stable meaning, preserve the original cause, distrust external inputs and metadata, and deny when an access decision is uncertain. | **Adapt** — [types][types], [errors][resources] and [transport rules][mcp] own narrowing, safe outcomes and admission checks. |
| E:289 | Make changed settings consistent from validation and composition through overrides, examples and deployment guidance; do not expose bypass settings to production. | **Adapt** — [configuration][configuration] is centralized at startup; extend applicable artifacts only when a real setting changes. |
| E:290 | Define operations, business values and limits at their owner; reuse the protocol's own enumerated values where applicable. | **Adapt** — [expression and scope guidance][expressions] already covers owned values; protocol definitions stay with the [adapter][roles]. |
| E:291 | Make external-service verification reproducible with approved, owned resources and no individual credentials. | **Adapt** — [run resources][run] requires synthetic, isolated inputs; an external-service procedure belongs to an approved real consumer. |
| E:292–293 | Keep migrations self-contained and check whether an existing branch migration should be amended before adding one. | **Adapt** E:292 — [SNT-13][storage] owns self-contained numbered additive SQLite migrations, including needed data transformations; **N/A** E:293 — source framework and branch-era revision convention do not transfer. |
| E:294–295; C:1–21 | Source signatures do not use keyword-only parameters; calls and signatures with more than three entries use one item per line and a trailing comma, under separate width and import settings. | **Adapt** — use [Sentinel expressions and layout][formatting] and typed options where useful; keyword-only syntax and the greater-than-three break threshold are N/A. |
| E:296 | Convert known domain failures to safe HTTP outcomes at the boundary rather than bypassing domain error types. | **Equivalent** — [operations and Forms][forms] specify fixed safe codes and paths; real domain mapping remains with the operation owner. |
| E:297 | Give query parameters to an HTTP client's structured API; use an existing encoder when the client cannot assemble them. | **Adapt** — [outbound adapter guidance][lint] uses structured parameters or native URL APIs when an approved adapter needs them; no new outbound operation or shared encoder. |

### Forms and listing

| Source | Rule | Disposition and Sentinel destination |
| --- | --- | --- |
| E:299–303 | The service declares and runs a form for business validation; do not scatter checks across the handler and service. | **Equivalent** — [G4 Forms][forms] keeps strict DTO decoding at the adapter and the business gate with the service. |
| E:304 | Convert input before filters and validators; failed conversion or disallowed null must not be sent to validators. | **Adapt** — [G4 Forms][forms] uses strict boundary decoding and typed field stages; do not adopt source coercion. |
| E:305–307 | Reject invalid inherited settings. Require fields by default, allow callable optional defaults, and skip defaults and validators for fields missing in a partial run. | **Adapt** — [G4 Forms][forms] has explicit absence, default, nullable and partial policy, not inherited source configuration or presumed default-skipping parity. |
| E:308–309 | Apply filters before validation; drop unknown keys unless configured to retain or reject them. Declare what form clean takes. | **Adapt** — [G4 Forms][forms] rejects unknown DTO fields and passes successful present fields to form clean; source dropping or retaining of unknown keys does not transfer. |
| E:310 | Use concrete validation types and explicit capabilities; declare errors if they feed a generated schema. | **Adapt** — [G4 Forms][forms] takes typed per-run context and a narrow read capability; no source validator hierarchy or schema generation. |
| E:311 | A validator may stop the field chain with or without an issue; its normalized value reaches later stages and validated output. | **Adapt** — use the engine's declared [stage, stop and output behavior][trace], with complete valid output only; do not infer identical stop semantics. |
| E:312 | Clean a field only after successful validation. Check normalized successful values together, with declared field-level and form-level issues. | **Adapt** — [G4 Forms][forms] sends only successful present fields to form clean; first-overall may skip it. |
| E:313 | Preserve meaningful paths for errors from nested or repeated values and supply needed capabilities explicitly. | **Equivalent** — the [G4 Forms witnesses][trace] cover child/list paths; per-run context is explicit, not source dependency wiring. |
| E:314–315 | Normally collect all failures with field and type intact; allow early-stop modes and declare form errors for schema consumers. | **Adapt** — [G4 Forms][trace] separates traversal modes and safe paths/codes; not source collection defaults, wire status or schema generation. |
| E:316 | Keep persistence DTOs from competing with the service's single business-validation gate. | **Equivalent** — [operation boundaries][forms] keep decoded DTO, command, cleaned input and stored record distinct. |
| E:318–321 | Declare an allowlist for sortable and filterable fields rather than parsing arbitrary input in a handler. | **Adapt** — [operation guidance][forms] requires allowlists for an applicable operation; SNT-24/25 own the [real list/history operations][future]. |
| E:322–325 | Let the adapter decode listing input, the service decide access scope and the repository translate pagination. | **Adapt** — [operation guidance][forms] separates these roles; no current listing or shared layer is introduced. |
| E:326–327 | Use the agreed page envelope and a stable ordering tie-breaker; do not fetch everything to paginate in memory. | **Adapt** — [operation guidance][forms] requires stable ordering and storage-side pagination; **N/A** for the source page envelope. [Future consumers][future] define the actual contract. |
| E:328 | Map allowlisted cross-table predicates to explicit joined fields while keeping their operator meaning. | **N/A** — no joined filtering operation or generic query framework is introduced. |
| E:329 | Combine access restrictions with a typed filter without mutating caller input. | **Adapt** — [operation guidance][forms] adds the owning service's scope without changing the caller's filter. The source filter-tree API is N/A; implementation belongs to the actual [consumer][future]. |

### Separate authoring guidance

| Source | Rule | Disposition and Sentinel destination |
| --- | --- | --- |
| R:1–16 | Authoring and generated application instructions have distinct scopes; authoring guidance supplements rather than overrides the generated contract. | **N/A** — Sentinel maintains the application itself, not a project generator. |
| R:17–95 | Preserve generation behavior, the single ownership of generated settings, independent hooks, and the distinction between authoring and shipped files. | **N/A** — no generator or hooks contract in Sentinel. |
| R:96–144 | Check shipped instructions in clean generated output and verify the source test environment actually targets the intended code; keep author-only checks out of the result. | **N/A** — no source/payload split or editable Python environment. Sentinel's [package evidence][trace] is separate. |
| R:145–243 | Exercise real generation for affected naming and hooks, with relevant version, provider and feature combinations; a diff or dry run alone is insufficient. | **N/A** — no generation matrix; no generation was performed for this trace. |
| R:244–294 | Inspect actual output for generation residue, verify the backend environment points to the generated code, and remove only owned artifacts. | **N/A** — no generated backend; the shared principle is covered by [run cleanup][run]. |

## Individual inventory rows

### Communication, run setup and evidence

| Source | Rule | Disposition and Sentinel destination |
| --- | --- | --- |
| E:139–141 | Use professional, literal language rather than slang or figures of speech. | **Adapt** — apply to public [contributions][review]; session prose remains separate. |
| E:142 | Use established technical terms; do not create unexplained abbreviations. | **New** — editorial guidance for [public artifacts][sharing], not a new check. |
| E:143 | State the fact and its impact instead of using fragments or emphasis as evidence. | **New** — editorial guidance for [review evidence][review]. |
| E:144 | Keep a sentence in one language and use the language designated for its artifact. | **Adapt** — keep the existing [artifact and tracker conventions][development]; the source's broader matrix is not a repository rule. |
| E:148 | Give the answer without a preamble, repeated request or redundant close. | **N/A** — chat/session style, not an engineering contract. |
| E:149 | Make factual claims verifiable or label them unverified. | **Adapt** — [sharing guidance][sharing] already applies the principle to checks; extend it to any material claim in a report. |
| E:150 | List completed work, omissions, skipped checks and failed-check results. | **Adapt** — [sharing guidance][sharing] already requires honest check status; cover omitted work and provide sanitized failure evidence in the handoff. |
| E:154 | Use headings, steps or tables where they make even a short artifact easier to scan. | **New** — editorial guidance for [shared artifacts][sharing], not a required structure for every message. |
| E:158–160 | Lead chat with the answer; answer a yes/no question directly. | **N/A** — chat/session style, not a project gate. |
| E:161 | Prefer plain sentences and use structured formatting only when it aids navigation. | **N/A** — chat/session style in this range. |
| E:162 | State who needs to act, or say that no action is required. | **N/A** — chat/session convention, not a task reassignment. |
| E:163–166 | Keep replies concise and precise without repetition or ceremonial phrasing. | **N/A** — chat/session style, not a project gate. |
| E:172 | Favor existing host entry points and healthy shared infrastructure; use application containers only for a justified artifact or deployment check. | **Equivalent** — [run setup][run] defines host-first execution and bounded container use; source process roles are out of scope. |
| E:173 | Inspect infrastructure before actions that could reset it; reuse the selected stack instead of duplicating the application. | **Adapt** — [run setup][run] governs inspection and reuse without importing orchestrator commands. |
| E:174 | Verify actual service exposure and derive optional endpoints from the selected settings, not assumed local-only bindings. | **Adapt** — [run setup][run] records actual endpoints, while [HTTP rules][mcp] own transport behavior. |
| E:175 | Keep host and container settings separate, verify locally without leaking values, and do not persist a debugging override as production configuration. | **Adapt** — [configuration][configuration] and [diagnostic privacy][privacy] apply; the source file split does not. |
| E:176 | Select the intended locked environment and do not silently install dependencies when starting a process. | **Equivalent** — [local commands][commands] separate locked installation from normal work; source environment selection is N/A. |
| E:177 | Diagnose settings using actual precedence; selecting one environment file need not disable other input sources. | **N/A** — no equivalent dotenv precedence is asserted for Sentinel. |
| E:178 | Start only the processes a scenario truly needs; unit checks usually use no application process, and fixtures are synthetic. | **Already** — [run setup][run] and [test guidance][tests] limit processes and data. |
| E:182 | Keep shared durable development data intact; obtain explicit approval before a destructive reset. | **Already** — [run cleanup][run] prohibits treating persistent data as disposable. |
| E:183 | Give test databases exclusive names and verified ownership, including against concurrent or retained runs. | **Adapt** — [run setup][run] protects disposable resources in general; native SQLite fixtures have their own [future evidence][future]. |
| E:184 | Diagnose a shared server before replacing it; use a separate server only for necessary isolation. | **Adapt** — [run setup][run] prefers existing healthy dependencies; no shared database server is required here. |
| E:185 | Verify the real host database endpoint and, on authorized recreation, preserve persistent state and recheck exposure. | **Adapt** — [run cleanup][run] preserves data; the cited service and volume arrangement do not transfer. |
| E:186 | Isolate worker queues and use synthetic tasks because startup itself can consume work. | **Adapt** — [run setup][run] covers owned queues; actual delivery/retry acceptance remains with [SNT-14/15][future]. |
| E:187 | Stop only owned application processes and remove only disposable owned files; preserve shared services and prepared data. | **Already** — [run cleanup][run] specifies ownership and retention. |
| E:191–220 | Check ports and reachability, record the run in an ignored location and use separate managed sessions for necessary processes. | **Adapt** — [run setup][run] governs run identity and minimal processes; exact source commands are inapplicable. |
| E:222 | Keep authentication and health checks active and avoid overlapping service or health endpoints in a debug run. | **Adapt** — [run setup][run] and [HTTP rules][mcp] preserve checks and owned ports; source worker topology is inapplicable. |
| E:223 | Observe process start, usable readiness and scenario success independently. | **Equivalent** — the [HTTP lifecycle][roles] has an owned readiness decision and the [product check][product] records separate scenario observations. |
| E:224 | Enable monitoring only when needed and use isolated, owned state that another process cannot lose during cleanup. | **Adapt** — [run setup][run] governs ownership; no metrics backend is introduced by this trace. |
| E:225 | Retain safe run identity, actual process lineage and ports; verify ownership again after reload, stop gracefully and record retention. | **Adapt** — [run cleanup][run] covers ownership, listener release and retention; add lineage detail only where needed to prove ownership. |
| E:229 | Start at the affected seam and broaden on changed boundaries or unresolved failures without skipping the required final gate. | **Adapt** — [commands][commands] names focused and final checks; expanding scope depends on the changed seam. |
| E:230–237 | Use the prescribed backend targets for focused and full checks, including parallelism, reruns and migration checks; docs-only work needs no Python lint. | **N/A** — source Python targets, parallel/rerun settings and migration commands do not transfer; [Sentinel's checks][commands] are separate. |
| E:238 | Keep sanitized stdout and stderr separately, distinguish first failures from reruns, and record the actual command's exit status and session. | **Adapt** — [run cleanup][run] and [sharing guidance][sharing] own evidence; keep child exit status when a wrapper is used. |
| E:239 | Use the smallest, time-bounded diagnostic increase and do not expose bound values or add telemetry. | **Adapt** — [diagnostic levels][logs] and [privacy][privacy] own redaction; Sentinel does not send telemetry. |
| E:240 | Join failure and authoritative-state observations using safe correlation, without retaining raw inputs, credentials, settings or local-variable dumps. | **Adapt** — [diagnostic events][logs] allow local correlation IDs and fixed fields; [privacy][privacy] forbids raw evidence. |
| E:244 | Verify the running interpreter and its documentation before drawing conclusions about debugger support. | **Adapt** — confirm the running Node version and supported inspector mode under [verification and diagnostics][diagnostics]. |
| E:245–250 | Prefer the built-in debugger and attach only to a verified owned target. | **Adapt** — the [Node inspector][diagnostics] is local and limited to the owned process. Source Python attachment steps are N/A. |
| E:251 | Report a blocked debugger without automatically elevating, changing system policy or opening a port. | **Adapt** — report the restriction under [Node diagnostics][diagnostics]; no privilege or exposure change. |
| E:252–253 | Inspect scoped non-secret values and remove breakpoints on exit; attachment is not a passing test. | **Adapt** — [Node diagnostics][diagnostics] covers scoped inspection, teardown and this evidence limit. |

### Test qualifications and authoring details

| Source | Rule | Disposition and Sentinel destination |
| --- | --- | --- |
| E:258 | Group substantial backend tests into classes; use functions for simple units. | **N/A** — no class-based Python harness; Sentinel uses [test levels][tests]. |
| E:259 | Exercise branch, refusal, transition and failure behavior rather than restating declaration values. | **Already** — [writing tests][tests] explicitly prefers behavior to constants. |
| E:260 | Keep layer tests and reusable fixtures discoverable without scattering fixture configuration. | **N/A** — source layout does not apply; use Sentinel's [test layout][development]. |
| E:261 | Bind integration repositories to their real scope; replace narrow service or adapter dependencies in tests that own only one seam. | **Adapt** — keep [test levels][development] and [transaction scope][forms]; the [synthetic witness][trace] is not native storage proof. |
| E:262 | Reuse existing setup, extract genuinely repeated preparation and reserve integration cases for shared wiring and lifecycle. | **Adapt** — [writing tests][tests] favors deterministic owned fixtures without mandating a source fixture arrangement. |
| E:266–267 | For a shared integrity-error class, identify the constraint actually violated. | **Adapt** — [cause-specific testing][tests] already applies; check the real constraint at the [native owner][future]. |
| E:268 | For a validation failure with several causes, check the relevant field and error category rather than an error count. | **Equivalent** — [writing tests][tests] and [Forms traceability][trace] call for specific causes and safe paths. |
| E:269 | For several Form refusals, assert the selected path and machine-readable code. | **Equivalent** — [Forms evidence][trace] checks safe catalogs and declared indexed paths, not source error classes. |
| E:270 | For domain and protocol failures, assert the code or status that distinguishes the tested case. | **Already** — use the [specific-cause test rule][tests] and the appropriate [protocol seam][http]. |
| E:271 | For a broad error type, check why it occurred or assert a more specific type. | **Already** — [writing tests][tests] requires a discriminating observation; prefer stable safe codes over dependency message text. |
| E:273 | An extra discriminator is unnecessary when the tested path can fail that way for only one reason; the rule concerns assertions, not catch strategy. | **Adapt** — clarify the limit of [specific-cause tests][tests] without changing [error handling][resources]. |
| R:21–32 | Preserve which generated inputs are recognized and which parts copy through without rendering. | **N/A** — no generator or copy/render contract. |
| R:33–52 | Give version pins, resource bounds, timeouts and retry limits a single owner rather than repeat defaults in generated artifacts. | **Adapt** — [limits][expressions] and [CI guidance][ci] require owned values; no generated manifest. |
| R:53–72 | Generated service selection controls related dependencies and configuration while keeping supported defaults compatible. | **N/A** — no optional-service generation surface. |
| R:73–89 | Keep post-render hooks independent; verify naming or hook changes with real output and keep authoring separate from payload guidance. | **N/A** — no generation hooks or author/payload separation. |
| R:91–95 | Use Conventional Commits for either kind of change while distinguishing the actual scope. | **Already** — [maintenance][maintenance] and [workflow checks][checks] govern commits; source author/payload scope labels do not transfer. |
| R:106–144 | Verify the working directory and editable target; use the author-only Python checker for changed source. | **N/A** — no editable source backend or author-only checker. |
| R:147–156 | Keep authoring-only tests out of shipment, separate hosted acceptance, run real generation for affected hooks and include import lint in backend checks. | **N/A** — authoring and generation are absent; Sentinel separately owns [local and hosted checks][ci] and [import policy][lint]. |
| R:176–228 | Generate from a clean source, vary selected infrastructure and language version, and check collisions and unchanged files. | **N/A** — no generation or generated-version matrix. |
| R:230–243 | Cover 32 optional-service and eight CI/provider combinations with bounded, ordered scenarios and the specific additional checks; do not confuse local output with hosted runs. | **N/A** — no generator matrix; hosted [CI][ci] remains independent. |
| R:244–252 | Verify the generated output has the intended merge/conflict result and no leftover indirection or hook. | **N/A** — no generator integration contract. |
| R:254–285 | Explicitly retarget and verify the shared environment, then test generated code with owned disposable data and preserve persistent state. | **N/A** — no generated or editable backend; [run setup][run] still governs resource ownership. |
| R:287–294 | Remove only generated artifacts owned by the run, retaining reusable runners and environments. | **Equivalent** — [run cleanup][run] preserves shared resources; no generation output is removed here. |

## Supplemental contract ranges

| Source | Rule | Disposition and Sentinel destination |
| --- | --- | --- |
| C:1–21 | The configured Python tools specify a target interpreter, 120-column width, double quotes, general and file-specific exemptions, and import sorting with a named profile, fallback category, grouping and single-line import placement. Some import settings repeat the same policy. | **N/A** as configuration — preserve the [Sentinel check gate][commands] and its own style; no output parity. |
| C:49–118 | Five direct forbidden-dependency contracts set boundaries and exceptions; a sixth contract uses a custom syntax-tree check. | **Adapt** — use [Sentinel's directed policy][lint] and its demonstrated static limits, not the source contract count or indirect-import handling. |
| C:49–53 | The source graph includes external dependencies and imports under type checking. | **Equivalent** in scope intent — [Sentinel][lint] explicitly classifies external and erased-only static edges, under its own language semantics. |
| C:55–61 | One contract forbids a specific external dependency at scoped owners. | **Adapt** — exact approved external specifiers are allowed by role in [Sentinel][lint]; no carry-over ban on a package from another ecosystem. |
| C:74–82 | The source core cannot import designated application adapters under this direct contract. | **Equivalent** in scope intent — [Sentinel's owner graph][roles] prevents adapter imports from owned lower layers and wires only through composition. |
| C:84–97 | Infrastructure-to-domain imports are restricted with source-specific exceptions. | **Adapt** — retain exact [Sentinel owner edges][lint], not a universal rule that repository adapters cannot implement typed application ports. |
| C:99–108 | Services cannot directly depend on specified concrete persistence or configuration modules except for named exceptions. | **Equivalent** in intent — [operation guidance][forms] requires injected typed dependencies and no concrete storage coupling. |
| C:110–118 | The migration-to-application constraint matches two source and eight forbidden exact module names, not entire packages. | **Adapt** — [storage guidance][storage] requires self-contained SQLite migrations without importing future application behavior. |
| C:74–118 | Some configured ignore lists allow unmatched entries without warning. | **N/A** as mechanism — no source ignore list is added; [Sentinel][lint] uses named edges and fixture evidence. |
| I:15–106 | The full custom implementation checks parsed import syntax in addition to the declared dependency contracts. | **Equivalent** in enforcement intent — [Sentinel's independently witnessed rule][g4] checks its documented syntax and directed edges; this is not syntax or runtime parity. |
| I:27–29 | Diagnose a syntax error and continue without that source file. | **Adapt** — distinguish the [Sentinel static rule][lint] from parser, resolver and runtime behavior; retain separate existing execution guards. |
| I:52–74 | Collect ordinary static imports from configured paths only; dynamic loads are outside the check. | **Adapt** — keep [Sentinel's exact source scope and syntax][lint], including TypeScript type and re-export forms, without inferring support for dynamic loads. |
| I:89–90; C:67–71 | Restrict imports inside synchronous and asynchronous functions, with configured exceptions. | **N/A** — source Python function-local import contract; do not infer a new TypeScript restriction from it. |
| I:91–96 | Reject designated dotted core prefixes in ordinary imports and the module field of `from` imports; that check does not inspect the relative level of `from`. | **N/A** — the source framework is absent; [Sentinel dependency ownership][lint] is separately defined. |
| I:99–101 | In service code, restrict only specified ORM-model import forms, with exceptions for test paths. | **N/A** — the source ORM contract is absent; [Sentinel repository boundaries][forms] remain consumer-owned. |
| I:102–103 | Restrict relative imports only within the migration subtree. | **N/A** — no source migration stack; [SNT-13][handoff] owns actual SQLite migrations. |
| I:104–106 | Restrict the `from` form naming the future-language module only when the scanned file's derived module name is absent from the graph. | **N/A** — conditional Python language-feature syntax rule, not a universal ban or a TypeScript restriction. |

## Readability formatting evidence

| Source | Actual observation | Disposition in Sentinel |
| --- | --- | --- |
| GR6:1–35; GR17:1–70; GR8:20–25; GR19:22–46 | Current and pinned guidance distinguish applying format from checking it. | **Adapt** — [formatting guide][formatting] distinguishes non-mutating `format:check` and `lint` from explicit edits. |
| GR10:14–27; GR22:14–34,48–50 | Both server recipes call `go fmt ./...`. `gofmt -l` checks the enumerated source roots without editing. No extra formatter arguments are present. | **Equivalent** in edit/check separation only; use the existing TypeScript formatter configuration, not Go formatting. |
| GR21:1–39; GR22:14–34,48–50 | The pinned import configuration constrains dependencies. General lint invokes `go vet` and golangci-lint with `--no-config`; that is not evidence of automatic whitespace edits. | **Already** — [directed imports][lint] remain independent from style and existing safety rules. |
| GR36; GR37 | Two complete tree listings, bounded guide/tooling content and recent history subjects revealed no distinct automatic empty-line rule. The requested comparison ref was not available via the authorized read. No old branch or complete historical patch review is claimed. | **New** — apply targeted ESLint Stylistic padding in runtime TypeScript only, independent of source-tool parity. |

The private evidence manifest records the exact revisions, files and read limits. Nothing was run from either reference. Sentinel pairs a complete `if` with any following sibling, and any preceding sibling with a `return`. Both pairs require a separating blank line; declarations before an `if` may stay adjacent. No mandatory padding is added at either block edge or within an `if`/`else` chain, nor in scripts/tests. The [inert policy fixtures][layout-tests] cover missing separators, single-rule-off proof, permitted compact and out-of-scope cases and formatter byte stability. The one format command applies runtime ESLint layout fixes before Prettier. Prettier still controls wrapping: enabling the [argument-newline rule](https://eslint.style/rules/function-call-argument-newline) could require a split that [Prettier](https://prettier.io/docs/rationale.html#print-width) would flatten, so it remains off. The pinned Stylistic addition is development-only; runtime dependencies and Prettier options are unchanged.

[g4]: task.md#g4-checked-result
[product]: task.md#separate-installed-product-check
[development]: ../../AGENTS.md#development
[decisions]: ../../AGENTS.md#user-decisions
[maintenance]: ../../AGENTS.md#maintenance
[run]: ../../AGENTS.md#run-resources-and-cleanup
[ts]: ../../docs/engineering/typescript.md
[types]: ../../docs/engineering/typescript.md#types-and-modules
[formatting]: ../../docs/engineering/typescript.md#calls-formatting-and-complexity
[expressions]: ../../docs/engineering/typescript.md#expressions-and-conditions
[resources]: ../../docs/engineering/typescript.md#resources-cancellation-and-errors
[configuration]: ../../docs/engineering/typescript.md#configuration
[comments]: ../../docs/engineering/typescript.md#comments
[commands]: ../../docs/engineering/development.md#commands
[ci]: ../../docs/engineering/development.md#continuous-integration
[deps]: ../../docs/engineering/development.md#dependencies
[diagnostics]: ../../docs/engineering/development.md#verification-and-diagnostics
[sharing]: ../../docs/engineering/development.md#before-pushing-or-sharing-an-artifact
[roles]: ../../docs/engineering/imports.md#runtime-owners-and-allowed-imports
[lint]: ../../docs/engineering/imports.md#static-policy-and-witnesses
[forms]: ../../docs/engineering/imports.md#application-operations-and-forms
[handoff]: ../../docs/engineering/imports.md#snt-13-transition-from-the-g1-checkpoint
[storage]: ../../docs/engineering/imports.md#native-storage-and-delivery-handoff
[trace]: ../../docs/engineering/test-traceability.md#snt-65-forms-and-architecture
[accounting]: ../../docs/engineering/test-traceability.md#snt-65-source-accounting
[http]: ../../docs/engineering/test-traceability.md#snt-10-owner-only-http
[future]: ../../docs/engineering/test-traceability.md#future-storage-and-delivery-evidence
[mcp]: ../../docs/engineering/mcp-server.md#streamable-http
[logs]: ../../docs/engineering/logging.md#events
[privacy]: ../../docs/engineering/logging.md#privacy
[checks]: ../../docs/agents/workflow/commands.md#checks
[pr]: ../../docs/agents/workflow/commands.md#pull-request
[checklist]: ../../docs/agents/workflow/refactoring-checklist.md
[tests]: ../../tests/README.md#writing-tests
[layout-tests]: ../../tests/integration/lint-policy.test.ts
[review]: ../../CONTRIBUTING.md#review-and-release-notes
