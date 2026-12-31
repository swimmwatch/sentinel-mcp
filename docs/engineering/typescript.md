# TypeScript rules

These rules apply to new and changed code, including tests and scripts. Do not refactor unrelated code only to satisfy them.

## Types and modules

- Keep strict mode. Accept `unknown` at a trust boundary and narrow it once. Do not silence the checker with `any`, a non-null assertion or `@ts-ignore`.
- Relative runtime imports end in `.js`. Use `#src/<module>` inside runtime code. See [import contracts](imports.md).
- Node runs files in `scripts/` directly, without a build step. Use only syntax that can be erased: no enums, namespaces or parameter properties.

## Expressions and conditions

- Name an intermediate result when it is reused, when its purpose is not obvious or when the computation has several stages. Use a short, clear expression directly.
- Inside `&&` and `||`, do not nest calls or chain computed lookups. Lint enforces this.

  ```ts
  const cached = readFileSync(archive);
  if (isPinned && digest(cached) === sha256) return archive;
  ```

- Keep evaluation order and short-circuiting when extracting an expression. A guard must still run before the call it protects.
- Name limits, timeouts and protocol identifiers in the narrowest scope that owns them. Keep equal but unrelated values separate.

## Resources, cancellation and errors

- The code that acquires a resource owns its release. If acquisition fails halfway, it cleans up its own partial result.
- Release resources in reverse order, once, on success, failure and cancellation. Give cleanup its own time limit.
- Keep the original error when cleanup also fails. Report both.
- Pass an `AbortSignal` to every operation that can wait. Cancellation stops further work. It does not undo completed effects.
- Throw actionable errors with a stable code for expected failures. Do not put secrets or raw input in the message. Keep the original in `cause`.

## Configuration

- Read and validate configuration once at startup, then pass typed values. Do not read `process.env` throughout the code.
- Distinguish a missing value from an empty one. Name the invalid field in the error, never its value.

## Comments

- Let names and types explain the code. Comment only a hidden constraint or a necessary workaround.
- Mark a deliberate limitation as `shortcut: <limit>, <when to replace it>`.
