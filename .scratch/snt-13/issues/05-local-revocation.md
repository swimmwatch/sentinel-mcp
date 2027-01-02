# 05: Revoke local access and end subscriptions atomically

**What to build:** The owner can stop core, revoke access using its existing private store, and restart without either old credentials or ended subscriptions becoming active again.

**Blocked by:** [03: Migrate without losing stored state](03-safe-migrations.md).

**Status:** ready-for-agent

## Inputs and ownership

- [Specification: revocation and evidence](../spec.md#L45-L46), [SNT-65 handoff](../spec.md#snt-65-handoff-for-remaining-operations), [native evidence](../../../docs/engineering/test-traceability.md#future-storage-and-delivery-evidence), [Prepare decisions](../task.md#L48-L52) and [design: sign-in and revocation](../../../docs/technical-design.md#L48-L53).
- [Command boundary](../../../src/command/run-command.ts#L29-L102), [pre-body dispatch](../../../src/mcp/http/dispatch.ts#L145-L219), [bootstrap](../../../src/bootstrap/run.ts#L1-L14) and [synthetic provider](../../../tests/helpers/http-provider.ts#L56-L112). Consume 02–03's exclusive existing-store contract and persisted schema. Seed independent synthetic state without using 04's SDK adapter.
- Expected changes: command and bootstrap for the real local mode, a named revocation owner and its private SQLite operations, HTTP entry and dispatch for the one cutoff check, and `tests/integration/revoke-access.test.ts`. Inject the narrow authority through composition, not a second verifier. Do not add a Form for the fieldless command or move owner checks into Forms. An actual operation with applicable input must use the strict DTO and cleaned-only service boundary. Do not edit 04's modules or create an HTTP revocation route.

## Acceptance criteria

- [ ] After stopping the owned core, `sentinel-mcp revoke-access` uses its same configured database and reports success only after one durable transaction ends all subscriptions and records the admission cutoff. Reopening preserves the cutoff and does not reinstate any ended subscription. A repeated revocation does not move the cutoff backwards.
- [ ] Missing, busy, unusable or unsupported store selection fails without creating, resetting or migrating it. On native SQLite prove relevant state and constraints are checked in the same transaction and a verified rollback leaves neither a partial cutoff nor partial termination and does not change another owner. Map only safe failures.
- [ ] Before revocation, a valid synthetic owner token without issuance time retains SNT-10 behavior. After restarting on the revoked database, verify denial before reading the protected request body for older, same-second, missing and unusable signed issuance. An otherwise valid later token succeeds without restoring old subscriptions. A persisted cutoff that cannot be read fails closed.
- [ ] Use the existing command and HTTP/provider boundaries; confirm the common gate and token-free metadata behavior, not a competing route. Final Events methods are rechecked through this same gate by ticket 06. No real sign-in, account, credential, provider mutation or installed service access.
- [ ] Exercise the shared boundary's controlled unknown outcome for the related effects; do not report success or repeat revocation until verified recovery and authoritative reread under exclusive ownership. A service fake can show mapping, not native durability.
