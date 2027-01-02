# Organize runtime by feature

Keep one process entry and one explicit bootstrap for the selected MCP transport. Give stdio and HTTP their own entry interfaces and private implementations so a change to one does not reopen the other's admission, protocol or lifetime. The command handles invocation and safe exit outcomes; configuration, identity, diagnostics and resource scope keep their own narrow responsibilities. The [placement map](../engineering/imports.md#runtime-owners-and-allowed-imports) names the allowed descending edges, even for types and re-exports. This keeps private coupling and cycles out without another runtime layer; lint is not isolation.

## Considered options

- **Keep the flat runtime tree.** Fewer paths, but no named entrances or directed contracts to keep future storage and delivery out of transport internals.
- **Start with horizontal layers or a shared dependency container.** Uniform entry points, but speculative interfaces and less visible wiring for the two real modes. Bind only the adapters and capabilities an operation uses.

## Consequences

- The binary, exports and wire contracts stay the same. Preserve the existing [Events](0001-publish-watcher-events-through-mcp-events.md), [isolation](0002-keep-sources-and-scripts-out-of-the-core-process.md) and [queue](0004-send-events-from-our-own-queue.md) decisions; this split implements none of the deferred runtime behavior.
- Forms is a reusable typed engine and rules leaf, with only the rules → engine type-only edge. An operation's service owns its form and the typed repository interface; its adapter owns strict DTO decoding and safe outcome mapping. A write accepts only a successful cleaned result. A state-dependent validator receives a narrow read-only capability, and the check, dependent write and constraint checks use the same authoritative transaction. The synthetic fixture shows ownership and ordering, not SQLite durability or a new wire contract.
- SNT-13 is the first actual storage and Forms consumer. On the adapted base it must prove native atomic SQLite, durable outcomes and recovery-before-retry; SNT-14/15 must then prove Event and queue atomicity and post-commit delivery at their own seams. See the [handoff](../engineering/imports.md#native-storage-and-delivery-handoff) and [evidence limits](../engineering/test-traceability.md#snt-65-forms-and-architecture).
