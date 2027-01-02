# 07: Evaluate typed Forms with presence and ordered outcomes

**What to build:** A service maintainer can declare and run a reusable synchronous form with a typed command, typed context and stop signal. Each run produces a complete cleaned value or a distinct unsuccessful outcome, with no mutable run state on the definition. Prove this through the ordinary Forms interface and type checks, without a production caller.

**Blocked by:** None at ticket level. Start in G2 only after Dot approves the recut on the verified G1 lineage, from the same commit as 02 and 03.

**Status:** resolved

**Inputs:** [Approved Forms interface and behavior](../spec.md#L131-L149), [F1/F2 test seams](../spec.md#L160-L167), [source dispositions F-S01–F-S05 and F-S07](../forms-source-trace.md#L25-L31), [existing TypeScript rules](../../../docs/engineering/typescript.md#L5-L9), and the [gate and ownership map](../ticket-map.md#ownership-and-integration). T18 adds the engine only; T17 boundary behavior and the real service remain outside this ticket.

**Exact write set (ticket branch):** Add `src/forms/form.ts` and `tests/unit/forms.test.ts`. The production module is dependency-free and does not import the future rules module or any other product module. Define the typed Forms declaration and run interface needed by 08; 08 will consume its rule types only. Use typed inline declarative callbacks in the unit tests, not a second exported rule library. No edits to transports, CLI, bootstrap, repository, manifests, runner, lint or docs. The coordinator alone adds the exact source file to the build context after integration.

**Focused checks:** `npm test -- tests/unit/forms.test.ts`, `npm run typecheck`, scoped existing ESLint and formatting checks. Check types at the declared form/run/result seam. Use synthetic values and deterministic counters or controlled cancellation in the unit suite, not wall-clock delays. See the [merged gate](../ticket-map.md#group-and-later-product-gates) for package verification, review and evidence.

## Acceptance criteria

- [x] Distinct typed input and cleaned output survive scalar and typed child/list composition. Own-field presence distinguishes missing, null, false, zero and empty values. Test required/optional and independent nullability, trusted per-run defaults and allowed null bypassing field callbacks while remaining visible to form clean; invalid declarations fail. A named-partial run skips selected omissions but still reports a non-selected required omission and invokes a non-selected optional default. Global partial and a supplied child's own partial policy are covered.
- [x] The actual interface exercises filters → validators → children → field clean → form clean, including successful normalization and a rejected replacement that is not passed forward. Invalid containers skip child traversal and a failed child skips enclosing clean. Silent stop skips later validators but still permits valid conversion and clean; stop with an issue does not. No test asserts access to engine internals or depends on a production service.
- [x] All-errors, first-per-field and first-overall have the approved order and stopping rules, including inherited child mode, independent list indices, first-per-field cross-clean aggregates and first-overall suppression or truncation. Form clean sees only successful fields with presence. Only the valid outcome includes cleaned output.
- [x] Issues use declared codes and typed paths; child and list paths compose, catalog wildcards are not runtime issues, and form-wide and cross-field catalog permissions are explicit. Verify deterministic issue order, detached catalog/issue results, no leaked marker, no input mutation through returned values and no state shared across runs. Reject malformed or undeclared issues and invalid definitions as declaration failures.
- [x] Cancellation during a callback with a validation issue yields cancellation. An independent failure yields operational failure, combined cancellation/failure retains both causes internally in that outcome, and none yields cleaned output. Cancellation is checked between stages/callbacks using the supplied context without an async transaction hold. Keep this core free of transport, SDK, database, network, process and filesystem dependencies.

## Rule-to-test self-check

| Rule | Code and evidence |
| --- | --- |
| F-S01 / F1: typed input, context and cleaned output, explicit presence and correctly scoped partial/default behavior. | The [typed declaration/run interface](../../../src/forms/form.ts) preserves optionality, nullability and nested types. Unit cases and compile witnesses cover inherited fields, explicit zero-like values, null/default callback bypass, named omissions with required/default handling outside the set, and child partial policy. |
| F-S02–F-S04: eligible stages, stops and child conversion in order. | Typed callbacks in the unit suite observe filters, validation/normalization, child conversion, field and form clean, including rejected replacement, silent/error stops, invalid containers and failed children. No 08 primitive or service fixture is part of 07. |
| F-S05 / F2: error mode and cancellation versus operational or declaration failure. | Focused fixtures cover all three modes, child and list error ordering, cross-clean behavior, cancelled validation, operational and mixed failure, and no cleaned output for return paths other than `valid`. |
| F-S07: declared issue paths and codes; static safe catalog and detached results. | Focused tests cover field and cross permissions, form-wide and indexed paths, wildcard-only declarations, deduplicated codes, absent output on malformed reports, marker redaction and reuse with no submitted mutable result state retained. |
| Dependency-free core; no product reader, repository writer or additional public surface. | Exact two-file Git scope, strict typecheck and existing lint/format passed. 08 owns reusable rules and the test-only service interface; actual service and durability evidence belong to downstream consumers. |

The focused ticket commit `099e6c06be729c7ac7a70a4301810efce8800d2f` passed 26 tests. Offline setup, typecheck, scoped ESLint/format, Git whitespace and Conventional Commit checks exited 0 in the final attempt. Expected red cases and resolved intermediate type/lint failures were retained. No listener or production caller was used.

## Review corrections and resolution

The paired corrections in `ff7713d6d1fddb46fc448b1a319b1b67be5bbf19` and `4830a1b6d694b0e7da5dd54b426ca445b059ee5c` stayed in the two allowed files. Required ordered direct keys prevent a narrowed fields object from hiding an extra declared path; typed child/list declarations, public issue arrays and grouped paths remain tied to the input shape. The three constructors apply a cleaner only when it is passed explicitly as a positional argument, never by reading a hidden options property. Unit and compile witnesses cover both width-assignment cases, own-only successful fields, detached Date values and ordinary rejected Promise/cancellation. The synchronous contract does not support a malformed Promise that disables intrinsic rejection observation through its constructor or species. The remaining Standards minor is documented, without invoking arbitrary thenables, mutation or process hooks.

Final focused 35/35, typecheck, scoped lint/format and Git checks exited 0. Same-reviewer rechecks closed every major. The final [G2 record](../task.md#g2-checked-result) covers the merged gate and exact offline context. Production consumer, reusable rules and synthetic service composition remain outside 07.
