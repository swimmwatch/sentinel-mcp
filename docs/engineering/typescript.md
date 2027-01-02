# TypeScript rules

These rules apply to new and changed code, including tests and scripts. Do not refactor unrelated code only to satisfy them.

## Types and modules

- Keep strict mode. Accept `unknown` at a trust boundary and narrow it once. Do not silence the checker with `any`, a non-null assertion or `@ts-ignore`.
- Relative runtime imports end in `.js`. Use `#src/<module>` inside runtime code. See [import contracts](imports.md).
- Node runs files in `scripts/` directly, without a build step. Use only syntax that can be erased: no enums, namespaces or parameter properties.

## Expressions and conditions

- Name reused values and meaningful stages of a computation. Choose names that explain what changed. Wrapping a nested calculation does not separate its stages. Leave a cheap, obvious one-stage expression inline rather than inventing a name.

  ```ts
  function summarizeInput(text: string) {
    const parsedRows = parseRows(text);
    const acceptedRows = validateRows(parsedRows);

    return summarizeRows(acceptedRows);
  }
  ```

- Keep a computation where it originally ran: after its guard, within its loop iteration or inside the deferred callback. Preserve evaluation order, short-circuiting and how many times effects run. Here a disabled lookup never normalizes the key or accesses the index:

  ```ts
  function hasLabel(enabled: boolean, labels: ReadonlySet<string>, rawLabel: string): boolean {
    if (!enabled || rawLabel.length === 0) return false;

    const trimmedLabel = rawLabel.trim();
    const lookupLabel = trimmedLabel.toLowerCase();

    return labels.has(lookupLabel);
  }
  ```

- Use short indexing, arithmetic, conversions and collection callbacks directly when their role is clear. Use idiomatic declarative objects and fluent builders; name complex arguments or results even there. Keep a coherent builder chain together, but name the built result before passing it on.

  ```ts
  const labels = rows.map((row) => row.label);
  sendPage(labels.slice(0, pageSize));
  renderList({ labels, emptyMessage: 'No labels' });

  const batchPlan = planBatch().limit(pageSize).ordered().build();
  runBatch(batchPlan);
  ```

- A short callback can stay inline. Name a multistage callback for its role, but pass the function, not the result of calling it:

  ```ts
  function publishSummary(): void {
    const currentRows = loadRows();
    const summary = summarizeRows(currentRows);
    publish(summary);
  }

  afterRefresh(publishSummary);
  ```

- In operands of `&&` or `||`, ESLint's `sentinel/compound-conditions` rejects nested calls or constructions and a member access on a call, construction or computed lookup result. A simple call or lookup is allowed. The rule skips deferred bodies when checking the surrounding operand and does not check `??` on its own. Extract within the existing guard rather than computing the guarded expression eagerly.
- Name limits, timeouts and protocol identifiers in the narrowest scope that owns them. Keep equal but unrelated values separate.

## Calls, formatting and complexity

- Let [Prettier](../../.prettierrc.json) wrap calls, signatures and imports: `printWidth` is a target of 110 columns, not a hard limit, and `trailingComma: all` adds commas where permitted in multiline constructs. Do not force a line break based on the number of arguments or wrap a long line in place of simplifying it.
- Separate meaningful phases: validation before effects, acquisition before use, and cleanup from the work it finishes. In runtime `src/**/*.ts`, [ESLint Stylistic](../../eslint.config.js) requires a blank line after the complete `if` statement (including any `else if` or `else`) before a following sibling, and before `return` when a preceding sibling exists. A declaration may sit next to its following `if`. Keep a deliberate blank line when it marks a real phase. Do not separate `else` from its `if` or pad a block edge or a first `return`. The [layout fixtures](../../tests/integration/lint-policy.test.ts) exercise dense and accepted examples and check formatter convergence.

  ```ts
  function normalizeLabel(value: string): string {
    const trimmed = value.trim();
    if (!trimmed) return '';

    return trimmed.toLowerCase();
  }
  ```

- Apply the two layout steps with `npm run format`: the [runtime format runner](../../scripts/format-runtime.ts) fixes only the statement-padding rule, then Prettier formats the files. Review the diff. Other lint diagnostics remain the job of `npm run lint` and do not block these fixes on parseable code. The runner stops before writing if it cannot parse or configure the candidate. `npm run format:check` is non-mutating and checks Prettier only. See [Stylistic statement padding](https://eslint.style/rules/padding-line-between-statements) and [Prettier's rationale](https://prettier.io/docs/rationale.html#empty-lines).
- For a wrapped call, keep each argument's role clear. Prefer a named value over a nested pipeline in an argument. For example, Prettier keeps the named options together even when the other argument must wrap:

  ```ts
  const preview = previewText(
    'This deliberately long synthetic label shows how a wrapped call keeps the options readable without aligning by hand.',
    { maxCharacters: 80, preserveLineBreaks: false },
  );
  ```

- Use positional arguments when their role reads clearly, such as `findLabel(labelId)`. Use a typed options object for related named settings, unclear flags or multiple optional settings. Do not introduce an options object just to change layout.

  ```ts
  interface PreviewOptions {
    readonly maxCharacters: number;
    readonly preserveLineBreaks: boolean;
  }

  function previewText(text: string, options: PreviewOptions): string {
    const visibleText = options.preserveLineBreaks ? text : text.replaceAll('\n', ' ');

    return visibleText.slice(0, options.maxCharacters);
  }

  previewText('First line\nSecond line', { maxCharacters: 80, preserveLineBreaks: false });
  ```

- [ESLint](../../eslint.config.js) limits cyclomatic complexity to 15, cognitive complexity to 20, block nesting to 4, and function length to 120 lines excluding blank lines and comments. Simplify the logic or split real responsibilities; a comment does not waive these checks.

## Resources, cancellation and errors

- The code that acquires a resource owns its release. If acquisition fails halfway, it cleans up its own partial result.
- Name resources and substantial state at the owner. For example, open one client for a run and pass it to the operations that share it. Two clients owned by separate runs remain independent even if their settings match. Do not move ownership into a singleton or cache merely to avoid construction.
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
