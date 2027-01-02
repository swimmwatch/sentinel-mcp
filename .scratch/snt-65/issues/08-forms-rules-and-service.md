# 08: Apply reusable rules through a test-only service

**What to build:** A test-only service owns a form that uses real reusable rules. Its synthetic adapter decodes strictly, the service cleans and validates, and only the cleaned typed result can reach a write. Demonstrate the same checks from a direct service call and prove that an unsuccessful run writes nothing. Do not invent a production consumer.

**Blocked by:** [07](07-forms-engine.md), verified G2. Does not depend on 04; they use the same integrated G2 tip and disjoint write sets.

**Status:** ready-for-agent

**Inputs:** [Approved rules and checked storage seam](../spec.md#L147-L158), [F2–F4 evidence and later consumer limits](../spec.md#L160-L176), [additive T17/T18](../forms-source-trace.md#L23-L24), [F-S03/F-S05/F-S06 and F-S08](../forms-source-trace.md#L27-L32), and 07's integrated public Forms interface. Real code/data adoption stays with the first owners in the specification; fixture ordering is not SQLite evidence.

**Exact write set (ticket branch):** Add `src/forms/rules.ts`, `tests/unit/form-rules.test.ts` and `tests/integration/forms-service.test.ts`. The rules use a type-only edge to the engine and no other product import. Keep the synthetic DTO decoder, application service and fake repository local to the integration test. Do not edit 07's engine or unit tests, any production caller, adapter, manifest, runner, lint or docs. Coordinate a genuine engine defect through 07's owner before integration rather than editing its files here. The coordinator alone adds the exact rules file to the build context.

**Focused checks:** `npm test -- tests/unit/form-rules.test.ts tests/integration/forms-service.test.ts`, `npm run typecheck`, scoped existing ESLint and formatting checks. Check rule outcomes as values through the declared Forms interface, and observe typed call counts, failure outcomes and ordering through the synthetic service seam. No port binding, real database, credentials, I/O, or retry on failure. The [merged gate](../ticket-map.md#group-and-later-product-gates) and later installed product checks remain separate.

## Acceptance criteria

- [ ] The approved repertoire is typed trim, custom rule, whitespace-aware string-required without implicit normalization, exact-empty string-optional with silent stop, inclusive UTF-8 byte and Unicode-code-point maximums, and full-input regex. Independent cases cover bounds (including multibyte counts), empty versus whitespace, trailing newline, short-first alternative, bad declarations and repeat matcher use. No extra validation DSL, request-supplied pattern or mutable global/sticky state.
- [ ] Synthetic strict decoding rejects malformed type, shape, unknown nested fields and invalid presence before invoking the service. Only the service declares and runs the form; a direct service call cannot bypass domain checks. The fixture maps known outcomes safely, without exposing input, private messages or exceptions and without a generic decoder or transport change.
- [ ] A valid call writes exactly once and only with a fully cleaned typed result; compile-time evidence distinguishes DTO/partial input from the accepted write type. A read-only validator uses a normalized typed key, never a write capability. The fake records that read check and successful write share one synthetic scope. No claim is made about native SQLite or a real endpoint.
- [ ] Invalid domain input, cancellation or failed read yields zero writes and no partial result. Cancellation and operational failure stay distinguishable from validation and the storage consumer retains its real DB-constraint and transaction duties. No validator performs effects, and neither a repository write nor any runtime dependency is added to the Forms engine.
