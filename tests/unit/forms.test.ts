import { expect, expectTypeOf, it } from 'vitest';
import { child, defineForm, field, list } from '#src/forms/form';

it('ignores width-hidden cleaners and only applies explicit positional cleaners', () => {
  const hiddenReads: string[] = [];
  const toLength = {
    codes: [],
    run: (value: string) => ({ kind: 'accept' as const, value: value.length }),
  };
  const count = { codes: [], run: (value: string[]) => ({ kind: 'accept' as const, value: value.length }) };
  const scalarOptions = {
    filters: [(value: string) => value.trim()],
    get clean() {
      hiddenReads.push('field');
      return toLength;
    },
  };
  const childOptions = {
    filters: [(value: { value: string }) => value],
    get clean() {
      hiddenReads.push('child');
      return toLength;
    },
  };
  const listOptions = {
    filters: [(value: readonly string[]) => value],
    get clean() {
      hiddenReads.push('list');
      return count;
    },
  };
  expectTypeOf(scalarOptions).not.toMatchTypeOf<Parameters<typeof field<string, undefined>>[0]>();
  expectTypeOf(childOptions).not.toMatchTypeOf<
    Parameters<typeof child<{ value: string }, undefined, string>>[1]
  >();
  expectTypeOf(listOptions).not.toMatchTypeOf<Parameters<typeof list<string, undefined, string>>[1]>();

  const nested = defineForm<{ value: string }, undefined, { value: string }, string>({
    keys: ['value'],
    fields: { value: { required: 'missing', nullCode: 'not-null', node: field<string, undefined>() } },
    clean: { issues: [], run: ({ value }) => ({ kind: 'accept', value: value ?? '' }) },
  });
  const scalarChecks: Pick<typeof scalarOptions, 'filters'> = scalarOptions;
  const childChecks: Pick<typeof childOptions, 'filters'> = childOptions;
  const listChecks: Pick<typeof listOptions, 'filters'> = listOptions;
  const scalar = field<string, undefined>(scalarChecks);
  const unchangedChild = child<{ value: string }, undefined, string>(nested, childChecks);
  const unchangedList = list<string, undefined, string>(field<string, undefined>(), listChecks);
  expectTypeOf(scalar).toEqualTypeOf<ReturnType<typeof field<string, undefined>>>();
  expectTypeOf(unchangedChild).toEqualTypeOf<
    ReturnType<typeof child<{ value: string }, undefined, string>>
  >();
  expectTypeOf(unchangedList).toEqualTypeOf<ReturnType<typeof list<string, undefined, string>>>();
  interface Command {
    scalar: string;
    nested: { value: string };
    list: string[];
  }
  interface Unchanged {
    scalar: string;
    nested: string;
    list: string[];
  }
  const identity = defineForm<Command, undefined, Unchanged, Partial<Unchanged>>({
    keys: ['scalar', 'nested', 'list'],
    fields: {
      scalar: { required: 'missing', nullCode: 'not-null', node: scalar },
      nested: { required: 'missing', nullCode: 'not-null', node: unchangedChild },
      list: { required: 'missing', nullCode: 'not-null', node: unchangedList },
    },
    clean: { issues: [], run: (value) => ({ kind: 'accept', value }) },
  });
  const command = { scalar: ' a ', nested: { value: 'bb' }, list: ['c'] };
  const signal = new AbortController().signal;
  expect(identity.run(command, undefined, signal)).toEqual({
    kind: 'valid',
    value: { scalar: 'a', nested: 'bb', list: ['c'] },
  });
  const form = defineForm<
    Command,
    undefined,
    { scalar: number; nested: number; list: number },
    Partial<{ scalar: number; nested: number; list: number }>
  >({
    keys: ['scalar', 'nested', 'list'],
    fields: {
      scalar: { required: 'missing', nullCode: 'not-null', node: field(scalarChecks, toLength) },
      nested: { required: 'missing', nullCode: 'not-null', node: child(nested, childChecks, toLength) },
      list: {
        required: 'missing',
        nullCode: 'not-null',
        node: list(field<string, undefined>(), listChecks, count),
      },
    },
    clean: { issues: [], run: (value) => ({ kind: 'accept', value }) },
  });
  expect(form.run(command, undefined, signal)).toEqual({
    kind: 'valid',
    value: { scalar: 1, nested: 2, list: 1 },
  });
  expect(hiddenReads).toEqual([]);
});

it('rejects a width-narrowed fields declaration before an undeclared issue can escape', () => {
  const text = { required: 'missing', nullCode: 'not-null', node: field<string, undefined>() };
  const wide = { known: text, hidden: text };
  const fields: { readonly known: typeof text } = wide;
  const keys: readonly ['known'] = ['known'];
  const definition = {
    keys,
    fields,
    clean: { issues: [], run: (): { kind: 'accept'; value: string } => ({ kind: 'accept', value: 'ok' }) },
  };
  expect(() => defineForm<{ known: string }, undefined, { known: string }, string>(definition)).toThrow(
    'Invalid form declaration',
  );
  type DeclaredKeys = Parameters<
    typeof defineForm<{ known: string }, undefined, { known: string }, string>
  >[0]['keys'];
  expectTypeOf<readonly ['hidden']>().not.toMatchTypeOf<DeclaredKeys>();
  const known = { known: text };
  expect(() =>
    defineForm<{ known: string }, undefined, { known: string }, string>({
      ...definition,
      keys: [],
      fields: known,
    }),
  ).toThrow('Invalid form declaration');
  expect(() =>
    defineForm<{ known: string }, undefined, { known: string }, string>({
      ...definition,
      keys: ['known', 'known'],
      fields: known,
    }),
  ).toThrow('Invalid form declaration');
});

it('evaluates own fields in the copied declaration key order', () => {
  interface Command {
    first?: string;
    second?: string;
  }
  const keys: (keyof Command)[] = ['second', 'first'];
  const required = { required: 'missing', nullCode: 'not-null', node: field<string, undefined>() };
  const form = defineForm<Command, undefined, Command, string>({
    keys,
    fields: { first: required, second: required },
    clean: { issues: [], run: () => ({ kind: 'accept', value: '' }) },
  });
  keys.reverse();
  expect(form.run({}, undefined, new AbortController().signal)).toMatchObject({
    kind: 'invalid',
    issues: [
      { code: 'missing', path: ['second'] },
      { code: 'missing', path: ['first'] },
    ],
  });
});

it('keeps wider composed field paths out of narrower declarations', () => {
  interface Narrow {
    known: string;
  }
  interface Wide extends Narrow {
    hidden?: string;
  }
  const node = field<string, undefined>();
  const nested = defineForm<Wide, undefined, Wide, string>({
    keys: ['known', 'hidden'],
    fields: {
      known: { required: 'missing', nullCode: 'not-null', node },
      hidden: { required: 'missing', nullCode: 'not-null', node },
    },
    clean: { issues: [], run: ({ known }) => ({ kind: 'accept', value: known ?? '' }) },
  });
  const widerChild = child(nested);
  const widerList = list(widerChild);
  expectTypeOf(widerChild).not.toMatchTypeOf<ReturnType<typeof child<Narrow, undefined, string>>>();
  expectTypeOf(widerList).not.toMatchTypeOf<ReturnType<typeof list<Narrow, undefined, string>>>();
  expect(nested.run({ known: 'present' }, undefined, new AbortController().signal)).toMatchObject({
    kind: 'invalid',
    issues: [{ code: 'missing', path: ['hidden'] }],
  });
});

it('preserves present zero, false, empty and null and supplies trusted defaults on each run', () => {
  interface Command {
    text: string;
    zero: number;
    flag: boolean;
    cleared: string | null;
    fallback?: string;
    untouched?: string;
  }
  interface Values extends Omit<Command, 'text'> {
    text: number;
  }
  interface Context {
    fallback: string;
  }
  const calls: string[] = [];
  const form = defineForm<Command, Context, Values, Partial<Values>>({
    keys: ['text', 'zero', 'flag', 'cleared', 'fallback', 'untouched'],
    fields: {
      text: {
        required: 'missing',
        nullCode: 'not-null',
        node: field<string, Context, number>(undefined, {
          codes: [],
          run: (text) => ({ kind: 'accept', value: text.length }),
        }),
      },
      zero: { required: 'missing', nullCode: 'not-null', node: field<number, Context>() },
      flag: { required: 'missing', nullCode: 'not-null', node: field<boolean, Context>() },
      cleared: {
        required: 'missing',
        nullable: true,
        node: field<string, Context>({
          filters: [
            () => {
              calls.push('cleared');
              return 'changed';
            },
          ],
        }),
      },
      fallback: {
        optional: true,
        nullCode: 'not-null',
        default: ({ context }) => context.fallback,
        node: field<string, Context>({
          filters: [
            () => {
              calls.push('fallback');
              return 'changed';
            },
          ],
        }),
      },
      untouched: { optional: true, nullCode: 'not-null', node: field<string, Context>() },
    },
    clean: { issues: [], run: (value) => ({ kind: 'accept', value }) },
  });
  const signal = new AbortController().signal;
  const input = { text: '', zero: 0, flag: false, cleared: null };
  const first = form.run(input, { fallback: 'first' }, signal);
  expect(first).toEqual({
    kind: 'valid',
    value: { text: 0, zero: 0, flag: false, cleared: null, fallback: 'first' },
  });
  if (first.kind === 'valid') {
    expectTypeOf(first.value.text).toEqualTypeOf<number | undefined>();
    expectTypeOf<Command>().not.toMatchTypeOf<Partial<Values>>();
    expectTypeOf<Partial<Values>>().not.toMatchTypeOf<Values>();
  }
  expect(form.run(input, { fallback: 'second' }, signal)).toEqual({
    kind: 'valid',
    value: { text: 0, zero: 0, flag: false, cleared: null, fallback: 'second' },
  });
  expect(calls).toEqual([]);
});

it('keeps named and child partial policies independent and runs typed conversion in order', () => {
  interface Command {
    entries?: readonly { amount: string; caption?: string }[];
    required?: string;
    skipped?: string;
    fallback?: boolean;
  }
  interface Values {
    entries: number;
    required: string;
    skipped: string;
    fallback: boolean;
  }
  const calls: string[] = [];
  const entry = defineForm<
    { amount: string; caption?: string },
    undefined,
    { amount: number; caption: string },
    number
  >({
    partial: true,
    keys: ['amount', 'caption'],
    fields: {
      amount: {
        required: 'missing',
        nullCode: 'not-null',
        node: field<string, undefined, number>(undefined, {
          codes: [],
          run: (value) => {
            calls.push('child field clean');
            return { kind: 'accept', value: Number(value) };
          },
        }),
      },
      caption: { required: 'missing', nullCode: 'not-null', node: field<string, undefined>() },
    },
    clean: {
      issues: [],
      run: (value) => {
        calls.push('child form clean');
        return { kind: 'accept', value: value.amount ?? 0 };
      },
    },
  });
  const entries = list(
    child(entry),
    {
      filters: [
        (value) => {
          calls.push('list filter');
          return value;
        },
      ],
      validators: [
        {
          codes: [],
          run: (value) => {
            calls.push('list validator');
            return { kind: 'accept', value: value.slice(0, 1) };
          },
        },
      ],
    },
    {
      codes: [],
      run: (items) => {
        expectTypeOf(items).toEqualTypeOf<number[]>();
        calls.push('list clean');
        return { kind: 'accept', value: items[0] ?? 0 };
      },
    },
  );
  const form = defineForm<Command, undefined, Values, Partial<Values>>({
    partial: ['skipped'],
    keys: ['entries', 'required', 'skipped', 'fallback'],
    fields: {
      entries: { optional: true, nullCode: 'not-null', node: entries },
      required: { required: 'missing', nullCode: 'not-null', node: field<string, undefined>() },
      skipped: { required: 'missing', nullCode: 'not-null', node: field<string, undefined>() },
      fallback: {
        optional: true,
        nullCode: 'not-null',
        default: () => {
          calls.push('default');
          return false;
        },
        node: field<boolean, undefined>(),
      },
    },
    clean: {
      issues: [],
      run: (value) => {
        calls.push('form clean');
        return { kind: 'accept', value };
      },
    },
  });
  const signal = new AbortController().signal;
  const first = form.run({ entries: [{ amount: '12' }, { amount: '21', caption: 'b' }] }, undefined, signal);
  expect(first).toMatchObject({ kind: 'invalid', issues: [{ code: 'missing', path: ['required'] }] });
  expect(first).not.toHaveProperty('value');
  expect(calls).toEqual([
    'list filter',
    'list validator',
    'child field clean',
    'child form clean',
    'list clean',
    'default',
    'form clean',
  ]);
  expect(form.run({ entries: [], required: '' }, undefined, signal)).toEqual({
    kind: 'valid',
    value: { entries: 0, required: '', fallback: false },
  });
  expect(entry.run({ amount: '5' }, undefined, signal)).toEqual({ kind: 'valid', value: 5 });
});

it.each([
  [
    'all-errors',
    ['first', 'second', 'later', 'first', 'second', 'later', 'cross', 'whole'],
    ['keep', 'keep', 'form'],
    [0, 0, 0, 1, 1, 1, 1, undefined],
  ],
  ['first-per-field', ['first', 'first', 'cross', 'whole'], ['form'], [0, 1, 1, undefined]],
  ['first-overall', ['first'], [], [0]],
] as const)(
  'collects ordered issues in %s mode throughout the tree',
  (mode, codes, expectedVisits, indices) => {
    const visits: string[] = [];
    const entry = defineForm<{ text: string }, undefined, { text: string }, string>({
      keys: ['text'],
      fields: {
        text: {
          required: 'missing',
          nullCode: 'not-null',
          node: field<string, undefined>({
            validators: [
              {
                codes: ['first', 'second'],
                run: () => ({
                  kind: 'reject',
                  value: 'discard',
                  issues: [{ code: 'first' }, { code: 'second' }],
                }),
              },
              {
                codes: ['later'],
                run: (value) => {
                  visits.push(value);
                  return { kind: 'reject', issues: [{ code: 'later' }] };
                },
              },
            ],
          }),
        },
      },
      clean: { issues: [], run: ({ text }) => ({ kind: 'accept', value: text ?? '' }) },
    });
    const form = defineForm<
      { entries: readonly { text: string }[]; fallback?: number },
      undefined,
      { entries: string[]; fallback: number },
      object
    >({
      keys: ['entries', 'fallback'],
      fields: {
        entries: {
          required: 'missing',
          nullCode: 'not-null',
          node: list(child(entry), undefined, {
            codes: [],
            run: (value) => {
              visits.push('list clean');
              return { kind: 'accept', value };
            },
          }),
        },
        fallback: {
          optional: true,
          nullCode: 'not-null',
          default: () => 0,
          node: field<number, undefined>(),
        },
      },
      clean: {
        issues: [
          { path: ['entries', '*', 'text'], code: 'cross' },
          { path: [], code: 'whole' },
        ],
        run: (value) => {
          expect(value).toEqual({ fallback: 0 });
          visits.push('form');
          return {
            kind: 'reject',
            issues: [{ path: ['entries', 1, 'text'], code: 'cross' }, { code: 'whole' }],
          };
        },
      },
    });
    const result = form.run(
      { entries: [{ text: 'keep' }, { text: 'keep' }] },
      undefined,
      new AbortController().signal,
      mode,
    );
    type DeclaredPaths =
      | readonly []
      | readonly ['entries']
      | readonly ['entries', number]
      | readonly ['entries', number, 'text']
      | readonly ['fallback'];
    type Invalid = Extract<typeof result, { kind: 'invalid' }>;
    expectTypeOf<Invalid['issues'][number]['path']>().toEqualTypeOf<DeclaredPaths>();
    expectTypeOf<Invalid['issuesByPath'][number]['path']>().toEqualTypeOf<DeclaredPaths>();
    expectTypeOf<Invalid['issuesByPath'][number]['issues'][number]['path']>().toEqualTypeOf<DeclaredPaths>();
    expect(result.kind).toBe('invalid');
    if (result.kind !== 'invalid') return;
    expect(result.issues.map(({ code }) => code)).toEqual(codes);
    expect(result.issues[0]?.path).toEqual(['entries', 0, 'text']);
    expect(result.issues.map(({ path }) => path[1])).toEqual(indices);
    expect(visits).toEqual(expectedVisits);
    expect(result).not.toHaveProperty('value');
  },
);

it.each([
  ['silent', { kind: 'valid', value: 1 }, ['item', 'clean']],
  ['issue', { kind: 'invalid', issues: [{ path: ['items'], code: 'container' }] }, []],
  ['reject', { kind: 'invalid', issues: [{ path: ['items'], code: 'container' }] }, ['later']],
] as const)('handles %s container validation before children', (stop, outcome, expectedVisits) => {
  const visits: string[] = [];
  const item = field<number, undefined>({
    filters: [
      (value) => {
        visits.push('item');
        return value;
      },
    ],
  });
  const node = list(
    item,
    {
      validators: [
        {
          codes: ['container'],
          run: () => {
            if (stop === 'silent') return { kind: 'stop' };
            return { kind: stop === 'issue' ? 'stop' : 'reject', issues: [{ code: 'container' }] };
          },
        },
        {
          codes: [],
          run: (value) => {
            visits.push('later');
            return { kind: 'accept', value };
          },
        },
      ],
    },
    {
      codes: [],
      run: (value) => {
        visits.push('clean');
        return { kind: 'accept', value: value.length };
      },
    },
  );
  const form = defineForm<{ items: number[] }, undefined, { items: number }, number>({
    keys: ['items'],
    fields: { items: { required: 'missing', nullCode: 'not-null', node } },
    clean: { issues: [], run: ({ items }) => ({ kind: 'accept', value: items ?? 0 }) },
  });
  const result = form.run({ items: [7] }, undefined, new AbortController().signal);
  expect(result).toMatchObject(outcome);
  expect(visits).toEqual(expectedVisits);
});

it('keeps only the first field-clean issue without truncating cross-clean aggregates in first-per-field mode', () => {
  const form = defineForm<{ text: string }, undefined, { text: string }, string>({
    keys: ['text'],
    fields: {
      text: {
        required: 'missing',
        nullCode: 'not-null',
        node: field<string, undefined, string>(undefined, {
          codes: ['field-a', 'field-b'],
          run: () => ({ kind: 'reject', issues: [{ code: 'field-a' }, { code: 'field-b' }] }),
        }),
      },
    },
    clean: {
      issues: [
        { path: [], code: 'cross-a' },
        { path: [], code: 'cross-b' },
      ],
      run: () => ({ kind: 'reject', issues: [{ code: 'cross-a' }, { code: 'cross-b' }] }),
    },
  });
  const result = form.run({ text: 'text' }, undefined, new AbortController().signal, 'first-per-field');
  expect(result).toMatchObject({
    kind: 'invalid',
    issues: [{ code: 'field-a' }, { code: 'cross-a' }, { code: 'cross-b' }],
  });
});

it.each([
  ['cancelled', { kind: 'cancelled' }],
  ['failure', { kind: 'operational-failure', cancelled: false }],
  ['mixed', { kind: 'operational-failure', cancelled: true }],
  ['signal-reason', { kind: 'cancelled' }],
] as const)('keeps %s distinct from validation and stops subsequent work', (scenario, outcome) => {
  const stop = new AbortController();
  const reason = new Error('synthetic stop');
  const failure = new Error('synthetic failure');
  const visits: string[] = [];
  const form = defineForm<{ text: string }, undefined, { text: string }, string>({
    keys: ['text'],
    fields: {
      text: {
        required: 'missing',
        nullCode: 'not-null',
        node: field<string, undefined>({
          validators: [
            { codes: ['bad'], run: () => ({ kind: 'reject', issues: [{ code: 'bad' }] }) },
            {
              codes: ['later'],
              run: (_, { signal }) => {
                expect(signal).toBe(stop.signal);
                if (scenario !== 'failure') stop.abort(reason);
                if (scenario === 'signal-reason') signal.throwIfAborted();
                if (scenario === 'failure' || scenario === 'mixed') throw failure;
                return { kind: 'reject', issues: [{ code: 'later' }] };
              },
            },
            {
              codes: [],
              run: (value) => {
                visits.push('later');
                return { kind: 'accept', value };
              },
            },
          ],
        }),
      },
    },
    clean: {
      issues: [],
      run: () => {
        visits.push('form');
        return { kind: 'accept', value: '' };
      },
    },
  });
  const result = form.run({ text: 'test' }, undefined, stop.signal);
  expect(result).toMatchObject(outcome);
  expect(result).not.toHaveProperty('value');
  expect(result).not.toHaveProperty('issues');
  expect(JSON.stringify(result)).not.toContain('synthetic');
  expect(visits).toEqual([]);
});

it.each([
  [false, 'declaration-failed'],
  [true, 'cancelled'],
] as const)('handles its own rejected callback promise when aborted is %s', (aborted, kind) => {
  const stop = new AbortController();
  const damaged: object = {
    default: () => {
      if (aborted) stop.abort();
      return Promise.reject(new Error('synthetic async refusal'));
    },
  };
  const form = defineForm<{ text?: string }, undefined, { text: string }, string>({
    keys: ['text'],
    fields: { text: { optional: true, nullCode: 'not-null', node: field<string, undefined>(), ...damaged } },
    clean: { issues: [], run: ({ text }) => ({ kind: 'accept', value: text ?? '' }) },
  });
  expect(form.run({}, undefined, stop.signal)).toEqual({ kind });
});

it('does not execute thenable methods or getters and preserves synchronous named data', () => {
  const calls: string[] = [];
  const method = {
    then: () => {
      calls.push('method');
    },
  };
  const getter = {
    get then() {
      calls.push('getter');
      return method.then;
    },
  };
  const syncData = { then: 'label' };
  const form = defineForm<{ value?: object }, typeof method, { value: object }, object>({
    keys: ['value'],
    fields: {
      value: {
        optional: true,
        nullCode: 'not-null',
        node: field<object, typeof method>(),
        default: () => syncData,
      },
    },
    clean: { issues: [], run: ({ value }) => ({ kind: 'accept', value: value ?? {} }) },
  });
  const signal = new AbortController().signal;
  expect(form.run({}, method, signal)).toEqual({ kind: 'valid', value: syncData });

  const bad = (value: object) =>
    defineForm<{ value?: object }, undefined, { value: object }, object>({
      keys: ['value'],
      fields: {
        value: {
          optional: true,
          nullCode: 'not-null',
          node: field<object, undefined>(),
          default: () => value,
        },
      },
      clean: { issues: [], run: (values) => ({ kind: 'accept', value: values }) },
    });
  expect(bad(method).run({}, undefined, signal)).toEqual({ kind: 'declaration-failed' });
  expect(bad(getter).run({}, undefined, signal)).toEqual({ kind: 'declaration-failed' });
  expect(calls).toEqual([]);
});

it('keeps catalog wildcards static, groups canonical issues and detaches both views', () => {
  const explicit = { code: 'item', path: ['items', 0] };
  const sourceCodes = ['item', 'item'];
  const form = defineForm<{ items: string[] }, undefined, { items: string[] }, object>({
    keys: ['items'],
    fields: {
      items: {
        required: 'missing',
        nullCode: 'not-null',
        node: list(
          field<string, undefined>({
            validators: [{ codes: sourceCodes, run: () => ({ kind: 'reject', issues: [explicit] }) }],
          }),
        ),
      },
    },
    clean: {
      issues: [{ code: 'cross', path: ['items', '*'] }],
      run: () => ({ kind: 'reject', issues: [{ code: 'cross', path: ['items', 0] }] }),
    },
  });
  const expectedCatalog = [
    { path: ['items'], codes: ['missing', 'not-null'] },
    { path: ['items', '*'], codes: ['cross', 'item'] },
  ];
  sourceCodes.push('late');
  const catalog = form.catalog();
  expect(catalog).toEqual(expectedCatalog);
  const item = catalog[1];
  if (item) item.codes.push('changed');
  expect(form.catalog()).toEqual(expectedCatalog);
  const result = form.run({ items: ['private-marker'] }, undefined, new AbortController().signal);
  expect(result.kind).toBe('invalid');
  if (result.kind !== 'invalid') return;
  explicit.path[0] = 'changed';
  const expectedIssues = [
    { code: 'item', path: ['items', 0] },
    { code: 'cross', path: ['items', 0] },
  ];
  expect(result.issues).toEqual(expectedIssues);
  expect(result.issuesByPath).toEqual([{ path: ['items', 0], issues: expectedIssues }]);
  expect(result.issuesByPath[0]?.issues[0]).not.toBe(result.issues[0]);
  expect(JSON.stringify(result)).not.toContain('private-marker');
});

it.each(['undeclared', 'foreign', 'wildcard', 'empty', 'extra'] as const)(
  'refuses %s callback issues as declaration failures',
  (kind) => {
    const form = defineForm<{ text: string }, undefined, { text: string }, string>({
      keys: ['text'],
      fields: {
        text: {
          required: 'missing',
          nullCode: 'not-null',
          node: field<string, undefined>({
            validators: [
              {
                codes: ['known'],
                run: () => ({
                  kind: 'reject',
                  issues:
                    kind === 'empty'
                      ? []
                      : [
                          {
                            code: kind === 'undeclared' ? 'unknown' : 'known',
                            path: [kind === 'foreign' ? 'other' : kind === 'wildcard' ? '*' : 'text'],
                            ...(kind === 'extra' ? { message: 'do-not-expose' } : {}),
                          },
                        ],
                }),
              },
            ],
          }),
        },
      },
      clean: { issues: [], run: () => ({ kind: 'accept', value: '' }) },
    });
    expect(form.run({ text: 'test' }, undefined, new AbortController().signal)).toEqual({
      kind: 'declaration-failed',
    });
  },
);

it('does not retain mutable nested input or output from another run', () => {
  const form = defineForm<
    { nested: { count: number } },
    undefined,
    { nested: { count: number } },
    { nested?: { count: number } }
  >({
    keys: ['nested'],
    fields: {
      nested: { required: 'missing', nullCode: 'not-null', node: field<{ count: number }, undefined>() },
    },
    clean: { issues: [], run: (value) => ({ kind: 'accept', value }) },
  });
  const source = { nested: { count: 1 } };
  const signal = new AbortController().signal;
  const result = form.run(source, undefined, signal);
  if (result.kind === 'valid' && result.value.nested) result.value.nested.count = 2;
  expect(source.nested.count).toBe(1);
  expect(form.run(source, undefined, signal)).toEqual({ kind: 'valid', value: { nested: { count: 1 } } });
});

it('preserves usable Dates from a trusted default and normalization without retaining aliases', () => {
  const trusted = new Date(100);
  const normalized = new Date(200);
  const source = new Date(150);
  const form = defineForm<
    { provided: Date; fallback?: Date },
    undefined,
    { provided: Date; fallback: Date },
    Date[]
  >({
    keys: ['provided', 'fallback'],
    fields: {
      provided: {
        required: 'missing',
        nullCode: 'not-null',
        node: field<Date, undefined>({
          validators: [{ codes: [], run: () => ({ kind: 'accept', value: normalized }) }],
        }),
      },
      fallback: {
        optional: true,
        nullCode: 'not-null',
        default: () => trusted,
        node: field<Date, undefined>(),
      },
    },
    clean: {
      issues: [],
      run: ({ provided, fallback }) => ({
        kind: 'accept',
        value: [provided ?? new Date(0), fallback ?? new Date(0), new Date((fallback?.getTime() ?? 0) + 1)],
      }),
    },
  });
  const signal = new AbortController().signal;
  const result = form.run({ provided: source }, undefined, signal);
  expect(result).toEqual({ kind: 'valid', value: [new Date(200), new Date(100), new Date(101)] });
  if (result.kind === 'valid') for (const date of result.value) date.setTime(300);
  expect([source.getTime(), normalized.getTime(), trusted.getTime()]).toEqual([150, 200, 100]);
  expect(form.run({ provided: source }, undefined, signal)).toEqual({
    kind: 'valid',
    value: [new Date(200), new Date(100), new Date(101)],
  });
});

it('treats inherited and null optional fields differently without running the default for null', () => {
  const form = defineForm<{ text?: string | null }, undefined, { text: string | null }, string>({
    keys: ['text'],
    fields: {
      text: {
        optional: true,
        nullCode: 'not-null',
        default: () => 'default',
        node: field<string, undefined>(),
      },
    },
    clean: { issues: [], run: ({ text }) => ({ kind: 'accept', value: text ?? 'absent' }) },
  });
  class Command {
    get text(): string {
      throw new Error('inherited field must not be read');
    }
  }
  const signal = new AbortController().signal;
  expect(form.run(new Command(), undefined, signal)).toEqual({ kind: 'valid', value: 'default' });
  expect(form.run({ text: null }, undefined, signal)).toMatchObject({
    kind: 'invalid',
    issues: [{ code: 'not-null', path: ['text'] }],
  });
});

it('gives form clean only own values even for names inherited by ordinary objects', () => {
  interface Command {
    toString?: string;
    constructor?: string;
  }
  const form = defineForm<Command, undefined, Command, string[]>({
    keys: ['toString', 'constructor'],
    fields: {
      toString: { optional: true, nullCode: 'not-null', node: field<string, undefined>() },
      constructor: { optional: true, nullCode: 'not-null', node: field<string, undefined>() },
    },
    clean: {
      issues: [],
      run: (value) => ({
        kind: 'accept',
        value: [value.toString ?? 'absent', value.constructor ?? 'absent'],
      }),
    },
  });
  const command: Command = { toString: 'first', constructor: 'second' };
  const signal = new AbortController().signal;
  expect(form.run(command, undefined, signal)).toEqual({ kind: 'valid', value: ['first', 'second'] });
  delete command.toString;
  delete command.constructor;
  expect(form.run(command, undefined, signal)).toEqual({ kind: 'valid', value: ['absent', 'absent'] });
});

it('keeps omitted optional names absent in cleaned output and in nested values passed to form clean', () => {
  interface Label {
    toString?: string;
  }
  interface Command extends Label {
    nested: Label;
  }
  const optionalLabel = { optional: true, nullCode: 'not-null', node: field<string, undefined>() } as const;
  const label = defineForm<Label, undefined, Label, Partial<Label>>({
    keys: ['toString'],
    fields: { toString: optionalLabel },
    clean: { issues: [], run: (value) => ({ kind: 'accept', value }) },
  });
  const form = defineForm<Command, undefined, Command, { fields: Partial<Command>; sawNestedLabel: boolean }>(
    {
      keys: ['toString', 'nested'],
      fields: {
        toString: optionalLabel,
        nested: { required: 'missing', nullCode: 'not-null', node: child(label) },
      },
      clean: {
        issues: [],
        run: (fields) => ({
          kind: 'accept',
          value: { fields, sawNestedLabel: fields.nested?.toString !== undefined },
        }),
      },
    },
  );
  const input: Command = { toString: 'outer', nested: { toString: 'inner' } };
  const signal = new AbortController().signal;
  expect(form.run(input, undefined, signal)).toEqual({
    kind: 'valid',
    value: { fields: { toString: 'outer', nested: { toString: 'inner' } }, sawNestedLabel: true },
  });

  delete input.toString;
  delete input.nested.toString;
  const result = form.run(input, undefined, signal);
  expect(result.kind).toBe('valid');
  if (result.kind !== 'valid') return;
  const { fields, sawNestedLabel } = result.value;
  const { nested } = fields;
  expect({
    rootHasLabel: 'toString' in fields,
    nestedHasLabel: nested === undefined ? undefined : 'toString' in nested,
    sawNestedLabel,
  }).toEqual({ rootHasLabel: false, nestedHasLabel: false, sawNestedLabel: false });
});

it('refuses impossible declarations before invoking the form', () => {
  const node = field<string, undefined>();
  const define = (extra: object) =>
    defineForm<{ text?: string }, undefined, { text: string }, object>({
      keys: ['text'],
      fields: { text: { required: 'missing', nullCode: 'not-null', node } },
      clean: { issues: [], run: (value) => ({ kind: 'accept', value }) },
      ...extra,
    });
  expect(() => define({ partial: ['absent'] })).toThrow('Invalid form declaration');
  expect(() => define({ partial: { all: true, fields: ['text'] } })).toThrow('Invalid form declaration');
  expect(() =>
    define({ fields: { text: { required: 'missing', nullCode: 'not-null', default: () => 'x', node } } }),
  ).toThrow('Invalid form declaration');
  expect(() =>
    define({
      clean: {
        issues: [{ path: ['text', 'unmapped'], code: 'bad' }],
        run: () => ({ kind: 'accept', value: {} }),
      },
    }),
  ).toThrow('Invalid form declaration');
  expect(() => list(Object.assign(field<string, undefined>(), { optional: true }))).toThrow(
    'Invalid form declaration',
  );
  expect(() => list(Object.assign(field<string, undefined>(), { default: () => 'x' }))).toThrow(
    'Invalid form declaration',
  );
});

it.each([null, undefined])('refuses %s as the default result for a non-nullable field', (invalid) => {
  const extra: object = { default: () => invalid };
  const form = defineForm<{ text?: string }, undefined, { text: string }, object>({
    keys: ['text'],
    fields: { text: { optional: true, nullCode: 'not-null', node: field<string, undefined>(), ...extra } },
    clean: { issues: [], run: (value) => ({ kind: 'accept', value }) },
  });
  expect(form.run({}, undefined, new AbortController().signal)).toEqual({ kind: 'declaration-failed' });
});

it('requires separate cross-clean permissions and truncates its first-overall aggregate', () => {
  type Clean = Parameters<
    typeof defineForm<{ text: string }, undefined, { text: string }, string>
  >[0]['clean'];
  expectTypeOf<readonly [{ code: 'first'; path: readonly ['unknown'] }]>().not.toMatchTypeOf<
    Clean['issues']
  >();
  const make = (emitAtRoot: boolean) =>
    defineForm<{ text: string }, undefined, { text: string }, string>({
      keys: ['text'],
      fields: { text: { required: 'missing', nullCode: 'not-null', node: field<string, undefined>() } },
      clean: {
        issues: [
          { path: ['text'], code: 'first' },
          { path: ['text'], code: 'second' },
        ],
        run: () => ({
          kind: 'reject',
          issues: [
            { code: 'first', ...(emitAtRoot ? {} : { path: ['text'] as const }) },
            { code: 'second', path: ['text'] },
          ],
        }),
      },
    });
  const signal = new AbortController().signal;
  expect(make(true).run({ text: 'good' }, undefined, signal)).toEqual({ kind: 'declaration-failed' });
  expect(make(false).run({ text: 'good' }, undefined, signal, 'first-overall')).toMatchObject({
    kind: 'invalid',
    issues: [{ code: 'first', path: ['text'] }],
  });
  expect(make(false).run({ text: 'good' }, undefined, signal, 'first-per-field')).toMatchObject({
    kind: 'invalid',
    issues: [
      { code: 'first', path: ['text'] },
      { code: 'second', path: ['text'] },
    ],
  });
});

it('keeps nested list indices and output types through both conversions', () => {
  const number = field<string, undefined, number>(
    {
      validators: [
        {
          codes: ['bad'],
          run: (value) =>
            value === '' ? { kind: 'reject', issues: [{ code: 'bad' }] } : { kind: 'accept', value },
        },
      ],
    },
    { codes: [], run: (value) => ({ kind: 'accept', value: Number(value) }) },
  );
  const form = defineForm<{ rows: string[][] }, undefined, { rows: number[][] }, number[][]>({
    keys: ['rows'],
    fields: { rows: { required: 'missing', nullCode: 'not-null', node: list(list(number)) } },
    clean: { issues: [], run: ({ rows }) => ({ kind: 'accept', value: rows ?? [] }) },
  });
  const signal = new AbortController().signal;
  const valid = form.run({ rows: [['2'], ['3']] }, undefined, signal);
  expect(valid).toEqual({ kind: 'valid', value: [[2], [3]] });
  if (valid.kind === 'valid') expectTypeOf(valid.value).toEqualTypeOf<number[][]>();
  expect(form.run({ rows: [['2'], ['']] }, undefined, signal)).toMatchObject({
    kind: 'invalid',
    issues: [{ code: 'bad', path: ['rows', 1, 0] }],
  });
  expect(form.catalog()).toContainEqual({ path: ['rows', '*', '*'], codes: ['bad'] });
});
