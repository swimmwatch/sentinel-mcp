# 05: Revoke local access and end subscriptions atomically

**What to build:** The owner can stop core, revoke access using its existing private store, and restart without either old credentials or ended subscriptions becoming active again.

**Blocked by:** [03: Migrate without losing stored state](03-safe-migrations.md).

**Status:** ready-for-agent

## Inputs and ownership

- [Specification: revocation and evidence](../spec.md#L45-L46), [acceptance scenarios](../spec.md#L57-L61), [approved Prepare decisions](../task.md#L48-L52) and [design: owner sign-in and local revocation](../../../docs/technical-design.md#L48-L53).
- [CLI entry](../../../src/command.ts#L29-L102), [existing bearer check and pre-body dispatch](../../../src/http-mcp.ts#L145-L215), [HTTP composition](../../../src/http.ts#L95-L118), and [synthetic provider fixture](../../../tests/helpers/http-provider.ts#L56-L112). Consume 02–03's exclusive existing-store contract and persisted schema. Seed the synthetic schema directly for this ticket's acceptance; no dependency on 04's SDK adapter.
- Expected changes: `src/command.ts`, `src/subscription-database.ts` (only the shared store's revocation operation and cutoff read, if needed), `src/http.ts`, `src/http-mcp.ts`, new `src/access-revocation.ts` if a separate command handler is needed, and new `tests/integration/revoke-access.test.ts`. Own the sole bearer gate increment here. Do not edit 04's adapter, shared test helpers, create another verifier, or introduce an HTTP revocation method.

## Acceptance criteria

- [ ] After stopping the owned core, `sentinel-mcp revoke-access` uses its same configured database and reports success only after one durable transaction ends all subscriptions and records the admission cutoff. Reopening preserves the cutoff and does not reinstate any ended subscription. A repeated revocation does not move the cutoff backwards.
- [ ] Missing, busy, unusable or unsupported store selection fails without creating, resetting or migrating it. A deterministic failure in the revocation transaction cannot leave only a cutoff or only terminated subscriptions. Keep errors fixed and private.
- [ ] Before revocation, a valid synthetic owner token without issuance time retains SNT-10 behavior. After restarting on the revoked database, verify denial before reading the protected request body for older, same-second, missing and unusable signed issuance. An otherwise valid later token succeeds without restoring old subscriptions. A persisted cutoff that cannot be read fails closed.
- [ ] Use the existing command and HTTP/provider boundaries; confirm the common gate and token-free metadata behavior, not a competing route. Final Events methods are rechecked through this same gate by ticket 06. No real sign-in, account, credential, provider mutation or installed service access.
