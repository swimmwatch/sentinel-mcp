# 05: Revoke local access and end subscriptions atomically

**What to build:** The owner can stop core, revoke access using its existing private store, and restart without either old credentials or ended subscriptions becoming active again.

**Blocked by:** [03: Migrate without losing stored state](03-safe-migrations.md).

**Status:** resolved

## Inputs and ownership

- [Specification: revocation and evidence](../spec.md#L45-L46), [SNT-65 handoff](../spec.md#snt-65-handoff-for-remaining-operations), [native evidence](../../../docs/engineering/test-traceability.md#future-storage-and-delivery-evidence), [Prepare decisions](../task.md#L48-L52) and [design: sign-in and revocation](../../../docs/technical-design.md#L48-L53).
- [Command boundary](../../../src/command/run-command.ts#L29-L102), [pre-body dispatch](../../../src/mcp/http/dispatch.ts#L145-L219), [bootstrap](../../../src/bootstrap/run.ts#L1-L14) and [synthetic provider](../../../tests/helpers/http-provider.ts#L56-L112). Consume 02–03's exclusive existing-store contract and persisted schema. Seed independent synthetic state without using 04's SDK adapter.
- Expected changes: command and bootstrap for the real local mode, a named revocation owner and its private SQLite operations, HTTP entry and dispatch for the one cutoff check, and `tests/integration/revoke-access.test.ts`. Inject the narrow authority through composition, not a second verifier. Do not add a Form for the fieldless command or move owner checks into Forms. An actual operation with applicable input must use the strict DTO and cleaned-only service boundary. Do not edit 04's modules or create an HTTP revocation route.

## Acceptance criteria

- [x] After stopping the owned core, `sentinel-mcp revoke-access` uses its same configured database and reports success only after one durable transaction ends all subscriptions and records the admission cutoff. Reopening preserves the cutoff and does not reinstate any ended subscription. A repeated revocation does not move the cutoff backwards.
- [x] Missing, busy, unusable or unsupported store selection fails without creating, resetting or migrating it. On native SQLite prove relevant state and constraints are checked in the same transaction and a verified rollback leaves neither a partial cutoff nor partial termination and does not change another owner. Map only safe failures.
- [x] Before revocation, a valid synthetic owner token without issuance time retains SNT-10 behavior. After restarting on the revoked database, verify denial before reading the protected request body for older, same-second, missing and unusable signed issuance. An otherwise valid later token succeeds without restoring old subscriptions. A persisted cutoff that cannot be read fails closed.
- [x] Use the existing command and HTTP/provider boundaries; confirm the common gate and token-free metadata behavior, not a competing route. Final Events methods are rechecked through this same gate by ticket 06. No real sign-in, account, credential, provider mutation or installed service access.
- [x] Exercise the shared boundary's controlled unknown outcome for the related effects; do not report success or repeat revocation until verified recovery and authoritative reread under exclusive ownership. A service fake can show mapping, not native durability.

## Focused evidence and self-check

Initial implementation `d65d3eda4a9807f2212daf9581dab913ad499edc` on `e19cb247e2d70eec9d205c9b2327ac5fccd5c897`. Reported 19/19 ticket-native/integration cases and 1/1 ticket-native packaged smoke; 137/137 related tests. The local full run (462 + 24) used the exact temporary policy overlay and is not the integrated gate. Regression-first failures and intermediate type/lint issues were recorded before correction.

| Rule | Code | Observing check or limit |
| --- | --- | --- |
| Stop core; reuse the explicit existing-only owner; acknowledge only durable completion. | [Fieldless local operation](../../../src/access/revoke-access.ts), [bootstrap](../../../src/bootstrap/run.ts) and [command](../../../src/command/run-command.ts). | [Native revocation suite](../../../tests/integration/revoke-access.test.ts) and [offline-installed command](../../../tests/e2e/revoke-access-package.test.ts) cover busy, missing, unusable and older selections, ordinary stopped-core/restart use and the same store. No real account or database. |
| End subscriptions with a durable nondecreasing cutoff and preserve the generation watermark. | [One SQLite owner](../../../src/storage/subscription-database.ts) validates current format and updates the cutoff and subscription rows in one synchronous transaction. | Readback/reopen; separate owned store unchanged. Native CHECK causes known rollback with neither partial effect. A controlled lost COMMIT confirmation fences work until exclusive reopen and verified reread, with no automatic repeat. |
| Keep one owner access gate before the body, metadata unprotected and prior pre-revocation rules intact. | [HTTP dispatch](../../../src/mcp/http/dispatch.ts) verifies the existing bearer contract, then applies the injected cutoff to signed issuance. | Synthetic valid old, equal, missing, invalid and later issuance; no early body acceptance when refused. Unreadable state closes admission, not liveness; metadata stays token-free. |
| Keep outcomes truthful and diagnostics safe. | Existing storage failure and lifecycle contracts; commit/cancellation events and bounded safe failure codes. | Cancellation before and after commitment, fixed fields instead of raw provider/driver details, and local packaged behavior. No live evidence or new HTTP endpoint. |

## Review and final evidence

Correction `7bc56a950ce0a7dc4aa8bfb4533be70aa2936bdd` passed 146/146 focused cases and the packaged smoke check. The final mode-isolation correction `00d9e2fc5bc854d86685fb8976fc5416321ed5f3` passed 105/105 focused checks (24 revocation cases) and packaged smoke 1/1. Native fixtures confirm a known commit with cleanup failure is reported as committed, separate from known rollback and loss of commit confirmation. When acquisition and cleanup both fail, revocation preserves the fixed primary storage category and cleanup status; HTTP keeps its historical summary. Regression-first failures and successful reruns are in the local receipt. See the [combined G3 gate and review](../task.md#g3-durable-subscriptions-and-local-access-revocation).
