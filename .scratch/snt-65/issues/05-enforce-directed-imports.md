# 05: Enforce directed imports through the existing lint gate

**What to build:** A maintainer can use the approved entry and typed interfaces, and normal lint reliably rejects private cross-feature imports or cycles even through alternate syntax. The same real lint harness demonstrates that each failing witness depends on the new guard.

**Blocked by:** [04](04-own-runtime-invariants.md) and [08](08-forms-rules-and-service.md) (which requires 07), verified G3. Does not depend on 06.

**Status:** resolved

**Inputs:** [Spec dependency rule](../spec.md#L56-L60), [AC1 evidence](../spec.md#L93-L99), [Forms F4 and exact edge](../spec.md#L169-L176), [additive source trace](../forms-source-trace.md#additive-dispositions-and-witnesses), [Prepare exact graph and witnesses](../prepare.md#L31-L47), [runtime ESLint configuration](../../../eslint.config.js#L93-L134), [real lint fixtures](../../../tests/integration/lint-policy.test.ts#L1-L59), [production alias](../../../package.json#L11-L26) and [tooling aliases](../../../tsconfig.json#L5-L8). Read the integrated G3 modules for exact directions. Matrix: A05, A18–A22, A42, T26; AC1 and evidence for AC4/F4.

**Exact write set (ticket branch):** Add `scripts/lint/source-boundaries.ts` as a local ESLint rule module (not a command or runtime script); edit `eslint.config.js` and `tests/integration/lint-policy.test.ts`. Shape the rule against actual G3 roles. Do not edit source imports, documents, manifests, runner configuration or policy suppressions to make the fixtures pass. Runtime surprises go to the coordinator, who resolves the implicated owner before the group gate.

**Focused checks:** `npx vitest run tests/integration/lint-policy.test.ts`, `npm run lint` and `npm run typecheck`; use the combined gate for archive and product coverage. Use inert text in the current `lintText` fixture harness. Disable only the new rule in memory for the proof, never production checks or unrelated rules.

## Acceptance criteria

- [x] The rule applies to the actual runtime TS graph with strictly descending, named allowed edges. Normalized alias, relative and nested paths, tooling alias classification, static value/type imports, named/star/type re-exports and literal TS import types obey the same contract. No blanket same-owner/same-rank or indirect SDK/private-entry exception; TypeScript still owns existence/resolution.
- [x] A real HTTP entry-to-admission import and dispatcher-to-admission type edge pass. Bootstrap bypasses, nested feature crossing, type/re-export/literal type variants, unauthorized external dependencies, and a reverse edge closing a deliberate cycle fail with the new rule's diagnostic. The cycle's forward edge passes; same-rank crossing is rejected too.
- [x] On each prohibited fixture the intended diagnostic disappears when only the new rule is turned off in the test instance. The existing assertion would no longer pass. No fixture executes and no source policy bypass ships.
- [x] Existing no-execution, process-stdout, runtime-dependency and strict type/size checks keep their strength and existing CLI exception. Current production sources pass lint without broad ignores, special tooling aliases or a new dependency. State the actual limits: not a runtime loader, symlink or isolation check.
- [x] Forms rules → engine is an explicit allowed **type-only** edge. Inert fixtures reject that edge as a value import, its reverse, private crossings, and imports between Forms and CLI/bootstrap, transport/adapter or repository roles. Use the same rule-ID and guard-off proof for these negative cases. Do not add a blanket application allowance or a fake production application role to pass a fixture. The test-only service is the use witness for now; the first real consumer later adds a named application-to-Forms edge with its own positive/negative policy witnesses.

## Rule-to-test self-check

| Rule | Code and evidence |
| --- | --- |
| A05/A19/T26: explicit descending edges for 16 runtime roles, with dependency and builtin ownership. | [`sentinel/source-boundaries`](../../../scripts/lint/source-boundaries.ts) checks both named permission and destination rank. The real [lint fixtures](../../../tests/integration/lint-policy.test.ts) exercise entry-only access, external ownership, accepted forward and rejected reverse cycle edges, private nested paths and same-rank denial. |
| AC1: equivalent lexical paths and static module syntax obey the same contract. | Existing ESLint fixture harness checks normalized production alias and relatives, classifies but refuses tooling aliases, and checks static imports, named/star re-exports, erased type-only declarations and literal TypeScript import types. Inline type specifiers do not satisfy an erased-only edge when a runtime import remains. TypeScript owns resolution. |
| F4: Forms is isolated. | Explicit rules → engine type-only edge, positive witness and negative runtime/reverse/private/cross-role witnesses. No production service role is fabricated; the [synthetic service](../../../tests/integration/forms-service.test.ts) remains the only use witness here. |
| A18/A20/A22/A42: preserve existing guards and prove the new diagnostic matters. | The original execution/dependency restrictions and CLI stdout exception remain. Negative witnesses compare the real configuration with only `sentinel/source-boundaries` disabled in memory. The old generic positive probes retain their prior result on the isolated old policy; normal lint refuses these unnamed owners. Inert code is never executed. |
| Limits: static architectural check, not execution isolation. | The rule does not follow runtime loaders, symlinks or transitive dependencies; separate compiler and installed-package checks own resolution and packaging. |

Focused receipt at `ee4f175fa55b837f3cd1a67b163e6433ac9a0f99`: 64 lint-policy tests, with 33 negative guard-off comparisons. Focused test, `npm run check:static`, formatting, exact scope and Git checks exited 0 in the final attempt. Expected red and repaired intermediate type/lint failures were retained. Combined G4 and whole-Task verification are separate.

Corrected in `875c37228c972053d8e25a3274578b1c4a15ea0e`: named path intermediates and separate normalization of package wildcard captures versus relative physical extensions. Two additional inert witnesses reproduced the missing diagnostic before the fix and passed afterward. Final **66 policy tests**, including **35 guard-off comparisons**; focused and `check:static` exited 0. Both G4 reviewers closed their respective findings. The [G4 record](../task.md#g4-checked-result) gives the checked combined tree and final gate.
