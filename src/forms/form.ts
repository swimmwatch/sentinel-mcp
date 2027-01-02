export type FormPath = readonly (string | number)[];
type CatalogPath = FormPath;
type ShapePath<Shape, Index extends number | '*'> =
  | readonly []
  | (Shape extends readonly (infer Item)[]
      ? readonly [Index, ...ShapePath<NonNullable<Item>, Index>]
      : Shape extends Date
        ? never
        : Shape extends object
          ? {
              [Key in PathKey<Shape>]-?: readonly [Key, ...ShapePath<NonNullable<Shape[Key]>, Index>];
            }[PathKey<Shape>]
          : never);

type PathKey<Shape> = Exclude<FieldKey<Shape>, '*' | ''>;

interface CatalogEntry<Path extends CatalogPath = CatalogPath> {
  readonly path: Path;
  readonly codes: readonly string[];
}

export interface FormIssue<Code extends string = string, Path extends FormPath = FormPath> {
  readonly code: Code;
  readonly path: Path;
}

interface Report<Code extends string = string, Path extends FormPath = FormPath> {
  readonly code: Code;
  readonly path?: Path;
}

export type CleanResult<Value, Code extends string = string, Path extends FormPath = FormPath> =
  | { readonly kind: 'accept'; readonly value: Value }
  | { readonly kind: 'reject'; readonly issues: readonly Report<Code, Path>[] };

export type RuleResult<Value, Code extends string = string> =
  CleanResult<Value, Code> | { readonly kind: 'stop'; readonly issues?: readonly Report<Code>[] };

export interface FormScope<Context> {
  readonly context: Context;
  readonly signal: AbortSignal;
  readonly path: FormPath;
}

export interface FormRule<Value, Context, Code extends string = string> {
  readonly codes: readonly Code[];
  readonly run: (value: Value, scope: FormScope<Context>) => RuleResult<Value, Code>;
}

type Filter<Value, Context> = (value: Value, scope: FormScope<Context>) => Value;

interface Checks<Value, Context> {
  readonly filters?: readonly Filter<Value, Context>[];
  readonly validators?: readonly FormRule<Value, Context>[];
}

interface ChecksWithoutClean<Value, Context> extends Checks<Value, Context> {
  readonly clean?: never;
}

interface FieldClean<Value, Context, Output> {
  readonly codes: readonly string[];
  readonly run: (value: Value, scope: FormScope<Context>) => CleanResult<Output>;
}

type Step<Value> = { readonly value: Value } | undefined;

interface Walk<Context> {
  readonly context: Context;
  readonly signal: AbortSignal;
  readonly issues: FormIssue[];
  readonly mode: FormMode;
}

type Evaluate<Input, Context, Output> = (input: Input, walk: Walk<Context>, path: FormPath) => Step<Output>;

const engine = Symbol('Forms engine');

interface Node<Input, Context, Output, Path extends CatalogPath = ShapePath<Input, number | '*'>> {
  readonly [engine]: {
    readonly evaluate: Evaluate<Input, Context, Output>;
    readonly entries: readonly CatalogEntry<Path>[];
  };
}

interface RequiredField {
  readonly required: string;
  readonly default?: never;
  readonly optional?: never;
}

interface OptionalField<Value, Context> {
  readonly optional: true;
  readonly required?: never;
  readonly default?: (scope: FormScope<Context>) => Value;
}

type Field<Input, Context, Value> = {
  readonly node: Node<NonNullable<Input>, Context, NonNullable<Value>>;
} & (RequiredField | OptionalField<Exclude<Value, undefined>, Context>) &
  (
    | { readonly nullable?: never; readonly nullCode: string }
    | (null extends Input
        ? null extends Value
          ? { readonly nullable: true; readonly nullCode?: never }
          : never
        : never)
  );

type FieldKey<Input> = Extract<keyof Input, string>;
type Fields<Input, Context, Values> = {
  readonly [Key in FieldKey<Input>]-?: Field<Input[Key], Context, Values[Key & keyof Values]>;
};

interface Definition<Input, Context, Values, Output> {
  readonly keys: readonly FieldKey<Input>[];
  readonly fields: Fields<Input, Context, Values>;
  readonly partial?: true | readonly FieldKey<Input>[];
  readonly clean: {
    readonly issues: readonly Report<string, ShapePath<Input, number | '*'>>[];
    readonly run: (
      value: Readonly<Partial<Values>>,
      scope: FormScope<Context>,
    ) => CleanResult<Output, string, ShapePath<Input, number>>;
  };
}

interface IssueGroup<Path extends FormPath> {
  readonly path: Path;
  readonly issues: readonly FormIssue<string, Path>[];
}

export type FormOutcome<Output, Path extends FormPath = FormPath> =
  | { readonly kind: 'valid'; readonly value: Output }
  | {
      readonly kind: 'invalid';
      readonly issues: readonly FormIssue<string, Path>[];
      readonly issuesByPath: readonly IssueGroup<Path>[];
    }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'declaration-failed' }
  | { readonly kind: 'operational-failure'; readonly cancelled: boolean };

export type FormMode = 'all-errors' | 'first-per-field' | 'first-overall';

export interface Form<Input, Context, Output> extends Node<Input, Context, Output> {
  readonly run: (
    input: Input,
    context: Context,
    signal: AbortSignal,
    mode?: FormMode,
  ) => FormOutcome<Output, ShapePath<Input, number>>;
  readonly catalog: () => { path: (string | number)[]; codes: string[] }[];
}

class DeclarationError extends Error {
  readonly code = 'invalid-form-declaration';

  constructor() {
    super('Invalid form declaration');
  }
}

class OperationalFailure {
  readonly kind = 'operational-failure';
  readonly #causes: { readonly operation: unknown; readonly cancellation?: { readonly reason: unknown } };

  constructor(operation: unknown, signal: AbortSignal) {
    const reason: unknown = signal.reason;
    this.#causes = signal.aborted ? { operation, cancellation: { reason } } : { operation };
  }

  get cancelled(): boolean {
    return this.#causes.cancellation !== undefined;
  }
}

function invoke<Context, Result>(
  walk: Walk<Context>,
  path: FormPath,
  callback: (scope: FormScope<Context>) => Result,
): Result {
  walk.signal.throwIfAborted();
  const result = callback({ context: walk.context, signal: walk.signal, path: [...path] });
  const asynchronous = refuseAsyncResult(result);
  walk.signal.throwIfAborted();
  if (asynchronous) throw new DeclarationError();

  return result;
}

function refuseAsyncResult(value: unknown): boolean {
  if (!isRecord(value) && typeof value !== 'function') return false;

  const native = value instanceof Promise;
  if (!native && !hasAsyncThen(value)) return false;

  // The intrinsic checks the receiver before running it; never read or call a foreign `then`.
  // Observe both outcomes of a returned Promise even if this callback also aborted the run.
  try {
    const discard = () => undefined;
    void Promise.prototype.then.call(value, discard, discard);
  } catch {
    // Foreign thenables and malformed Promises that refuse intrinsic observation are unsupported.
  }

  return true;
}

function hasAsyncThen(value: object): boolean {
  for (let cursor: object | null = value; cursor !== null; cursor = Reflect.getPrototypeOf(cursor)) {
    const descriptor = Reflect.getOwnPropertyDescriptor(cursor, 'then');
    if (descriptor) return typeof descriptor.value === 'function' || descriptor.get !== undefined;
  }

  return false;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function assertCode(code: unknown): asserts code is string {
  if (typeof code !== 'string' || code.length === 0 || /[^\w.-]/u.test(code)) throw new DeclarationError();
}

function readCodes(codes: readonly string[]): Set<string> {
  if (!Array.isArray(codes)) throw new DeclarationError();

  const result = new Set<string>();
  for (const code of codes) {
    assertCode(code);
    result.add(code);
  }

  return result;
}

function isIndex(value: unknown): value is number {
  return typeof value === 'number' && value >= 0 && Number.isSafeInteger(value);
}

function readPath(value: unknown, staticPath: boolean): FormPath {
  if (value === undefined) return [];

  if (!Array.isArray(value)) throw new DeclarationError();

  const segments: FormPath[number][] = [];
  for (const segment of value as readonly unknown[]) {
    if (isIndex(segment)) segments.push(segment);
    else if (typeof segment === 'string') {
      if (segment === '' || (segment === '*' && !staticPath)) throw new DeclarationError();

      segments.push(segment);
    } else throw new DeclarationError();
  }

  return segments;
}

function matches(pattern: CatalogPath, path: FormPath, wildcard: boolean): boolean {
  if (pattern.length !== path.length) return false;

  return pattern.every((segment, index) => {
    const candidate = path[index];
    if (segment === candidate) return true;

    return wildcard && segment === '*' && typeof candidate === 'number';
  });
}

function declaredIssues(
  input: readonly Report[],
  resolve: (code: string, path: FormPath | undefined) => FormPath,
): FormIssue[] {
  if (!Array.isArray(input) || input.length === 0) throw new DeclarationError();

  return Array.from(input as readonly unknown[], (value, index) => {
    const present = Object.hasOwn(input, index);
    if (!present || !isRecord(value)) throw new DeclarationError();

    const { code, path } = value;
    assertCode(code);
    const extras = Reflect.ownKeys(value).some((key) => key !== 'code' && key !== 'path');
    if (extras || !Object.hasOwn(value, 'code')) throw new DeclarationError();

    return { code, path: resolve(code, path === undefined ? undefined : readPath(path, false)) };
  });
}

function checkAccept<Value>(result: { readonly value: Value }): Step<Value> {
  if (!Object.hasOwn(result, 'value') || result.value === undefined) throw new DeclarationError();

  return { value: result.value };
}

function rejection<Value>(result: CleanResult<Value>): readonly Report[] {
  if (result.kind !== 'reject') throw new DeclarationError();

  return result.issues;
}

function reachedFirstOverall<Context>(walk: Walk<Context>): boolean {
  return walk.mode === 'first-overall' && walk.issues.length > 0;
}

function addFieldIssues<Context>(
  walk: Walk<Context>,
  path: FormPath,
  issues: readonly Report[],
  codes: ReadonlySet<string>,
): void {
  const approved = declaredIssues(issues, (code, reported) => {
    if (!codes.has(code)) throw new DeclarationError();

    if (reported !== undefined && !matches(path, reported, false)) throw new DeclarationError();

    return [...path];
  });
  walk.issues.push(...(walk.mode === 'all-errors' ? approved : approved.slice(0, 1)));
}

function compileChecks<Input, Context>(checks: Checks<Input, Context>) {
  const filters = checks.filters === undefined ? [] : declarationList(checks.filters);
  if (filters.some((filter) => typeof filter !== 'function')) throw new DeclarationError();

  const rules = checks.validators === undefined ? [] : declarationList(checks.validators);
  const validators = rules.map((rule) => {
    if (!isRecord(rule)) throw new DeclarationError();

    const { codes, run } = rule;
    if (typeof run !== 'function') throw new DeclarationError();

    return { codes: readCodes(codes), run };
  });
  const evaluate: Evaluate<Input, Context, Input> = (input, walk, path) => {
    let value = input;
    for (const filter of filters) {
      value = invoke(walk, path, (scope) => filter(value, scope));
      if (value === undefined) throw new DeclarationError();
    }
    const previous = walk.issues.length;
    for (const { codes, run } of validators) {
      const result = invoke(walk, path, (scope) => run(value, scope));
      if (!isRecord(result)) throw new DeclarationError();

      if (result.kind === 'accept') {
        checkAccept(result);
        value = result.value;
        continue;
      }

      const issues = validatorIssues(result);
      if (issues === undefined) break;

      addFieldIssues(walk, path, issues, codes);
      if (result.kind === 'stop' || walk.mode !== 'all-errors') break;
    }

    return walk.issues.length === previous ? { value } : undefined;
  };

  return { evaluate, codes: validators.flatMap(({ codes }) => [...codes]) };
}

function declarationList<Value>(items: readonly Value[]): Value[] {
  assertArray(items);

  return Array.from(items);
}

function assertArray(value: unknown): void {
  if (!Array.isArray(value)) throw new DeclarationError();
}

function validatorIssues(
  result: Exclude<RuleResult<unknown>, { kind: 'accept' }>,
): readonly Report[] | undefined {
  return result.kind === 'stop' ? result.issues : rejection(result);
}

export function field<Input, Context, Output>(
  checks: ChecksWithoutClean<Input, Context> | undefined,
  clean: FieldClean<Input, Context, Output>,
): Node<Input, Context, Output, readonly []>;
export function field<Input, Context>(
  checks?: ChecksWithoutClean<Input, Context>,
): Node<Input, Context, Input, readonly []>;
export function field<Input, Context, Output>(
  checks: Checks<Input, Context> = {},
  clean?: FieldClean<Input, Context, Output>,
): Node<Input, Context, Input | Output, readonly []> {
  return checkedNode(checks, (value) => ({ value }), [], clean);
}

export function child<Input extends object, Context, Value, Output>(
  form: Form<Input, Context, Value>,
  checks: ChecksWithoutClean<Input, Context> | undefined,
  clean: FieldClean<Value, Context, Output>,
): Node<Input, Context, Output>;
export function child<Input extends object, Context, Value>(
  form: Form<Input, Context, Value>,
  checks?: ChecksWithoutClean<Input, Context>,
): Node<Input, Context, Value>;
export function child<Input extends object, Context, Value, Output>(
  form: Form<Input, Context, Value>,
  checks: Checks<Input, Context> = {},
  clean?: FieldClean<Value, Context, Output>,
): Node<Input, Context, Value | Output> {
  const { evaluate, entries } = compiled(form);

  return checkedNode(checks, evaluate, entries, clean);
}

export function list<Input, Context, Value, Output>(
  item: Node<Input, Context, Value>,
  checks: ChecksWithoutClean<readonly Input[], Context> | undefined,
  clean: FieldClean<Value[], Context, Output>,
): Node<readonly Input[], Context, Output>;
export function list<Input, Context, Value>(
  item: Node<Input, Context, Value>,
  checks?: ChecksWithoutClean<readonly Input[], Context>,
): Node<readonly Input[], Context, Value[]>;
export function list<Input, Context, Value, Output>(
  item: Node<Input, Context, Value>,
  checks: Checks<readonly Input[], Context> = {},
  clean?: FieldClean<Value[], Context, Output>,
): Node<readonly Input[], Context, Value[] | Output> {
  const { evaluate, entries } = compiled(item);
  if ('optional' in item || 'default' in item || 'required' in item) throw new DeclarationError();

  return checkedNode(
    checks,
    (items, walk, path) => readItems(evaluate, items, walk, path),
    prefixEntries('*', entries),
    clean,
  );
}

function readItems<Input, Context, Value>(
  evaluate: Evaluate<Input, Context, Value>,
  items: readonly Input[],
  walk: Walk<Context>,
  path: FormPath,
): Step<Value[]> {
  assertArray(items);
  const previous = walk.issues.length;
  const values: Value[] = [];
  for (const [index, input] of items.entries()) {
    walk.signal.throwIfAborted();
    const present = Object.hasOwn(items, index);
    if (!present || input === undefined) throw new DeclarationError();

    const result = evaluate(input, walk, [...path, index]);
    if (result) values.push(result.value);

    if (reachedFirstOverall(walk)) return undefined;
  }

  return previous === walk.issues.length ? { value: values } : undefined;
}

function checkedNode<Input, Context, Value, Output, Path extends CatalogPath = never>(
  checks: Checks<Input, Context>,
  convert: Evaluate<Input, Context, Value>,
  entries: readonly CatalogEntry<Path>[],
  cleaner: FieldClean<Value, Context, Output> | undefined,
): Node<Input, Context, Value | Output, readonly [] | Path> {
  if (!isRecord(checks)) throw new DeclarationError();

  const checksPlan = compileChecks<Input, Context>(checks);
  const clean = cleaner?.run;
  if (cleaner !== undefined && typeof clean !== 'function') throw new DeclarationError();

  const codes = readCodes(cleaner === undefined ? [] : cleaner.codes);

  return {
    [engine]: {
      entries: [{ path: [], codes: [...checksPlan.codes, ...codes] }, ...entries],
      evaluate(input, walk, path) {
        walk.signal.throwIfAborted();
        const checked = checksPlan.evaluate(input, walk, path);
        if (!checked) return undefined;

        walk.signal.throwIfAborted();
        const converted = convert(checked.value, walk, path);
        if (!converted || clean === undefined) return converted;

        const result = invoke(walk, path, (scope) => clean(converted.value, scope));
        if (!isRecord(result)) throw new DeclarationError();

        if (result.kind === 'accept') return checkAccept(result);

        addFieldIssues(walk, path, rejection(result), codes);

        return undefined;
      },
    },
  };
}

function compiled<Input, Context, Output>(
  node: Node<Input, Context, Output>,
): Node<Input, Context, Output>[typeof engine] {
  if (!isRecord(node)) throw new DeclarationError();

  const plan = node[engine];
  if (plan === undefined) throw new DeclarationError();

  return plan;
}

function prefixEntries<Key extends string, Path extends CatalogPath>(
  prefix: Key,
  entries: readonly CatalogEntry<Path>[],
): CatalogEntry<readonly [Key, ...Path]>[] {
  return entries.map(({ path, codes }) => ({ path: [prefix, ...path], codes }));
}

function readField<Input, Context, Value>(
  definition: Field<Input, Context, Value>,
  present: boolean,
  input: Input | undefined,
  walk: Walk<Context>,
  path: FormPath,
): Step<NonNullable<Value> | Exclude<Value, undefined> | null> {
  if (!present) {
    if (definition.required !== undefined) walk.issues.push({ code: definition.required, path });

    if (definition.default === undefined) return undefined;

    const factory = definition.default;
    const value = invoke(walk, path, factory);
    if (value === undefined || (value === null && !definition.nullable)) throw new DeclarationError();

    return { value };
  }

  if (input === null) {
    if (definition.nullable) return { value: null };

    walk.issues.push({ code: definition.nullCode, path });

    return undefined;
  }

  if (input === undefined) throw new DeclarationError();

  return definition.node[engine].evaluate(input, walk, path);
}

function fieldEntries<Input, Context, Value>(definition: Field<Input, Context, Value>): CatalogEntry[] {
  const codes: string[] = [];
  if (definition.optional === true) {
    if ('required' in definition) throw new DeclarationError();

    if ('default' in definition && typeof definition.default !== 'function') throw new DeclarationError();
  } else {
    if ('default' in definition || 'optional' in definition) throw new DeclarationError();

    assertCode(definition.required);
    codes.push(definition.required);
  }

  if (definition.nullable === true) {
    if ('nullCode' in definition) throw new DeclarationError();
  } else {
    if ('nullable' in definition) throw new DeclarationError();

    assertCode(definition.nullCode);
    codes.push(definition.nullCode);
  }

  return [{ path: [], codes }, ...compiled(definition.node).entries];
}

function formPermissions(reports: readonly Report[], entries: readonly CatalogEntry[]): CatalogEntry[] {
  if (!Array.isArray(reports)) throw new DeclarationError();

  return Array.from(reports, (report: Report) => {
    if (!isRecord(report)) throw new DeclarationError();

    assertCode(report.code);
    const path = readPath(report.path, true);
    const valid = entries.some((entry) => matches(entry.path, path, true));
    if (!valid) throw new DeclarationError();

    return { path, codes: [report.code] };
  });
}

function groupByPath<Item extends { readonly path: FormPath }>(items: readonly Item[]): Item[][] {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const key = JSON.stringify(item.path);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }

  return [...groups.values()];
}

function materializeCatalog(
  entries: readonly CatalogEntry[],
): { path: (string | number)[]; codes: string[] }[] {
  return groupByPath(entries).flatMap(([first, ...rest]) => {
    if (!first) return [];

    const codes = [...new Set([first, ...rest].flatMap((entry) => entry.codes))].sort();

    return codes.length === 0 ? [] : [{ path: [...first.path], codes }];
  });
}

function groupIssues<Path extends FormPath>(issues: readonly FormIssue<string, Path>[]): IssueGroup<Path>[] {
  return groupByPath(issues).flatMap((group) => {
    const first = group[0];

    return first ? [{ path: structuredClone(first.path), issues: structuredClone(group) }] : [];
  });
}

function copyValue<Value>(value: Value): Value {
  // Forms carries plain records, lists, scalars and Dates, not arbitrary instances or capabilities.
  const ownOnlyRecords: object[] = [];
  assertDetachable(value, new Set(), ownOnlyRecords);
  // Clone the record references with the value so their copies can recover the null prototypes lost in cloning.
  const copy = structuredClone({ value, ownOnlyRecords });
  for (const record of copy.ownOnlyRecords) Object.setPrototypeOf(record, null);

  return copy.value;
}

function assertDetachable(value: unknown, seen: Set<object>, ownOnlyRecords: object[]): void {
  if (typeof value === 'symbol' || typeof value === 'function') throw new DeclarationError();

  if (!isRecord(value) || seen.has(value)) return;

  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype === Date.prototype) {
    assertDate(value);

    return;
  }

  const array = Array.isArray(value);
  const expected = array ? Array.prototype : Object.prototype;
  if (prototype !== expected && prototype !== null) throw new DeclarationError();

  seen.add(value);
  if (!array && prototype === null) ownOnlyRecords.push(value);

  for (const key of Reflect.ownKeys(value)) {
    if (array && key === 'length') continue;

    assertDetachable(detachableProperty(value, key), seen, ownOnlyRecords);
  }
}

function detachableProperty(value: object, key: PropertyKey): unknown {
  const property = Object.getOwnPropertyDescriptor(value, key);
  if (typeof key !== 'string' || property?.enumerable !== true || !('value' in property))
    throw new DeclarationError();

  return property.value;
}

function assertDate(value: object): void {
  try {
    Date.prototype.getTime.call(value);
  } catch {
    throw new DeclarationError();
  }
  // Structured cloning preserves the Date value, but not own properties added to it.
  if (Reflect.ownKeys(value).length !== 0) throw new DeclarationError();
}

function partialFields<Key extends string>(
  keys: readonly Key[],
  partial: true | readonly Key[] | undefined,
): Set<Key> {
  if (partial === true) return new Set(keys);

  if (partial === undefined) return new Set();

  const declared = new Set(keys);
  const selected = new Set(declarationList(partial));
  for (const key of selected) {
    if (!declared.has(key)) throw new DeclarationError();
  }

  return selected;
}

function directKeys<Key extends string>(declared: readonly Key[], fields: object): Key[] {
  const keys = declarationList(declared);
  const ownKeys = Reflect.ownKeys(fields);
  const distinct = new Set(keys);
  if (distinct.size !== keys.length || ownKeys.length !== keys.length) throw new DeclarationError();

  for (const key of keys) {
    if (typeof key !== 'string' || key === '*' || key === '') throw new DeclarationError();

    if (!Object.hasOwn(fields, key)) throw new DeclarationError();
  }

  return keys;
}

function failure(cause: unknown, signal: AbortSignal): FormOutcome<never, never> {
  if (signal.aborted && Object.is(cause, signal.reason)) return { kind: 'cancelled' };

  if (cause instanceof DeclarationError) return { kind: 'declaration-failed' };

  return new OperationalFailure(cause, signal);
}

/** Compile a reusable declaration in the order of its exhaustive direct-key list.
 * Form clean receives own successful fields only, and reports paths relative to this form.
 */
export function defineForm<Input extends object, Context, Values extends object, Output>(
  definition: Definition<Input, Context, Values, Output>,
): Form<Input, Context, Output> {
  if (!isRecord(definition)) throw new DeclarationError();

  if (!isRecord(definition.fields) || !isRecord(definition.clean)) throw new DeclarationError();

  const keys = directKeys<FieldKey<Input>>(definition.keys, definition.fields);
  const partial = partialFields(keys, definition.partial);
  const fields = keys.map((key) => {
    const field = { ...definition.fields[key] };

    return { key, field, entries: prefixEntries(key, fieldEntries(field)) };
  });
  const clean = definition.clean.run;
  if (typeof clean !== 'function') throw new DeclarationError();

  const structural: CatalogEntry[] = [{ path: [], codes: [] }, ...fields.flatMap(({ entries }) => entries)];
  const permissions = formPermissions(definition.clean.issues, structural);
  // Each compiled key stays paired with its typed field/child, and form-clean paths are checked against that shape.
  const entries = [...structural, ...permissions] as CatalogEntry<ShapePath<Input, number | '*'>>[];
  const evaluate: Evaluate<Input, Context, Output> = (input, walk, path) => {
    walk.signal.throwIfAborted();
    if (!isRecord(input) || Array.isArray(input)) throw new DeclarationError();

    const previous = walk.issues.length;
    const values: Partial<Values> = {};
    Object.setPrototypeOf(values, null);
    for (const { key, field } of fields) {
      walk.signal.throwIfAborted();
      const present = Object.hasOwn(input, key);
      if (!present && partial.has(key)) continue;

      const result = readField(field, present, present ? input[key] : undefined, walk, [...path, key]);
      if (result) Object.defineProperty(values, key, { value: copyValue(result.value), enumerable: true });

      if (reachedFirstOverall(walk)) return undefined;
    }
    const result = invoke(walk, path, (scope) => clean(values, scope));
    if (!isRecord(result)) throw new DeclarationError();

    if (result.kind === 'accept') {
      const accepted = checkAccept(result);

      return walk.issues.length === previous ? accepted : undefined;
    }

    const approved = declaredIssues(rejection(result), (code, reported = []) => {
      const allowed = permissions.some((entry) => {
        const codeAllowed = entry.codes.includes(code);

        return codeAllowed && matches(entry.path, reported, true);
      });
      if (!allowed) throw new DeclarationError();

      return [...path, ...reported];
    });
    walk.issues.push(...(walk.mode === 'first-overall' ? approved.slice(0, 1) : approved));

    return undefined;
  };

  return {
    [engine]: { entries, evaluate },
    catalog: () => materializeCatalog(entries),
    run(input, context, signal, mode = 'all-errors') {
      const walk: Walk<Context> = { context, signal, issues: [], mode };
      try {
        const result = evaluate(input, walk, []);
        signal.throwIfAborted();
        if (walk.issues.length > 0) {
          // Paths in the shared walk come from compiled field/list segments or authorized form-clean reports.
          const issues = walk.issues as FormIssue<string, ShapePath<Input, number>>[];

          return { kind: 'invalid', issues, issuesByPath: groupIssues(issues) };
        }

        if (result) {
          const value = copyValue(result.value);
          signal.throwIfAborted();

          return { kind: 'valid', value };
        }

        throw new DeclarationError();
      } catch (cause) {
        return failure(cause, signal);
      }
    },
  };
}
