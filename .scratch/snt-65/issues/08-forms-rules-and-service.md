# 08: Apply reusable rules through a test-only service

**What to build:** A test-only service owns a form that uses real reusable rules. Its synthetic adapter decodes strictly, the service cleans and validates, and only the cleaned typed result can reach a write. Demonstrate the same checks from a direct service call and prove that an unsuccessful run writes nothing. Do not invent a production consumer.

**Blocked by:** [07](07-forms-engine.md), verified G2. Does not depend on 04; they use the same integrated G2 tip and disjoint write sets.

**Status:** resolved

**Inputs:** [Approved rules and checked storage seam](../spec.md#L147-L158), [F2–F4 evidence and later consumer limits](../spec.md#L160-L176), [additive T17/T18](../forms-source-trace.md#L23-L24), [F-S03/F-S05/F-S06 and F-S08](../forms-source-trace.md#L27-L32), and 07's integrated public Forms interface. Real code/data adoption stays with the first owners in the specification; fixture ordering is not SQLite evidence.

**Exact write set (ticket branch):** Add `src/forms/rules.ts`, `tests/unit/form-rules.test.ts` and `tests/integration/forms-service.test.ts`. The rules use a type-only edge to the engine and no other product import. Keep the synthetic DTO decoder, application service and fake repository local to the integration test. Do not edit 07's engine or unit tests, any production caller, adapter, manifest, runner, lint or docs. Coordinate a genuine engine defect through 07's owner before integration rather than editing its files here. The coordinator alone adds the exact rules file to the build context.

**Focused checks:** `npm test -- tests/unit/form-rules.test.ts tests/integration/forms-service.test.ts`, `npm run typecheck`, scoped existing ESLint and formatting checks. Check rule outcomes as values through the declared Forms interface, and observe typed call counts, failure outcomes and ordering through the synthetic service seam. No port binding, real database, credentials, I/O, or retry on failure. The [merged gate](../ticket-map.md#group-and-later-product-gates) and later installed product checks remain separate.

## Acceptance criteria

- [x] The approved repertoire is typed trim, custom rule, whitespace-aware string-required without implicit normalization, exact-empty string-optional with silent stop, inclusive UTF-8 byte and Unicode-code-point maximums, and full-input regex. Independent cases cover bounds (including multibyte counts), empty versus whitespace, trailing newline, short-first alternative, bad declarations and repeat matcher use. No extra validation DSL, request-supplied pattern or mutable global/sticky state.
- [x] Synthetic strict decoding rejects malformed type, shape, unknown nested fields and invalid presence before invoking the service. Only the service declares and runs the form; a direct service call cannot bypass domain checks. The fixture maps known outcomes safely, without exposing input, private messages or exceptions and without a generic decoder or transport change.
- [x] A valid call writes exactly once and only with a fully cleaned typed result; compile-time evidence distinguishes DTO/partial input from the accepted write type. A read-only validator uses a normalized typed key, never a write capability. The fake records that read check and successful write share one synthetic scope. No claim is made about native SQLite or a real endpoint.
- [x] Invalid domain input, cancellation or failed read yields zero writes and no partial result. Cancellation and operational failure stay distinguishable from validation and the storage consumer retains its real DB-constraint and transaction duties. No validator performs effects, and neither a repository write nor any runtime dependency is added to the Forms engine.

## Rule-to-test self-check

| Rule | Code and evidence |
| --- | --- |
| F2 / F-S03 / F-S06: typed trim and custom rule, whitespace-required, exact-empty stop, inclusive byte/code-point bounds and whole-input match. | The [rule module](../../../src/forms/rules.ts) and [ordinary Forms unit interface](../../../tests/unit/form-rules.test.ts) exercise empty and whitespace, UTF-8/astral boundaries, declaration refusal, multiline boundaries, alternatives and independent repeated use. The naive short-first match mutation was rejected by the new witnesses. |
| T17/T18 / F3: a synthetic adapter strictly decodes but never invokes Forms; a direct typed service call still validates. | The [test-only composition](../../../tests/integration/forms-service.test.ts) rejects malformed, unknown, inherited and missing fields before the service. Decoded and direct calls share the owning form and safe outcomes. The real CLI/HTTP/stdio and Forms core were not changed. |
| F1/F3 / F-S08: normalized read-only key and only the fully cleaned value written in the same scope. | The fixture observes open → read → one write → close under a single scope ID, and compile-facing assertions exclude the DTO, command and partial result from the write type. The lookup capability has no writer. This is call order, not native SQLite atomicity. |
| F2/F3: invalid data, cancellation and read failure do not write or expose partial values or raw messages. | The direct and decoded cases verify safe outcomes, separate cancellation/failure, and no write on the rejected paths; native constraints and commit outcomes remain with the actual consumer. |

Focused receipt at `51e009a933098dc24ebf6c54b6a643db0fe0dc61`: 42/42 tests; locked offline setup, strict typecheck, scoped lint/format and Git checks exited 0 in the final attempt. Expected red and mutation failures and corrected intermediate lint/format exits are retained. The authorized examples were used only to compare ownership and semantics; no private locator or code was copied, and no reference tests were run.

Resolved on the [checked G3 tree](../task.md#g3-checked-result). Both independent reviewers found no 08 defect, and its three files did not change in the review correction. Production adoption and native transactional guarantees stay with SNT-13 and later affected owners.
