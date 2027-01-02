import { expect, expectTypeOf, it, vi } from 'vitest';
import { defineForm, field } from '#src/forms/form';
import { fullMatch, maxCodePoints, maxUtf8Bytes, stringRequired, trim } from '#src/forms/rules';

interface SlotDto {
  readonly slot: { readonly label: string; readonly note?: string };
}

interface RegisterCommand {
  readonly label: string;
  readonly note?: string;
}

interface SlotKey {
  readonly name: string;
}

interface Registration {
  readonly key: SlotKey;
  readonly note?: string;
}

interface SlotLookup {
  readonly occupied: (key: SlotKey, signal: AbortSignal) => boolean;
}

interface Scope {
  readonly reads: SlotLookup;
  readonly write: (registration: Registration) => void;
}

type ServiceOutcome =
  'registered' | 'invalid-label' | 'invalid-note' | 'occupied' | 'cancelled' | 'unavailable';

interface Store {
  readonly inScope: (run: (scope: Scope) => ServiceOutcome) => ServiceOutcome;
}

type Register = (command: RegisterCommand, signal: AbortSignal) => ServiceOutcome;

function hasOnlyDtoFields(input: unknown, fields: readonly string[]): input is Record<string, unknown> {
  if (typeof input !== 'object' || input === null) return false;
  const prototype: unknown = Object.getPrototypeOf(input);
  if (prototype !== Object.prototype && prototype !== null) return false;
  return Reflect.ownKeys(input).every((key) => {
    if (typeof key !== 'string') return false;
    if (!fields.includes(key)) return false;
    const property = Object.getOwnPropertyDescriptor(input, key);
    return property?.enumerable === true && 'value' in property;
  });
}

function decodeSlot(input: unknown): SlotDto | undefined {
  if (!hasOnlyDtoFields(input, ['slot'])) return;
  if (!Object.hasOwn(input, 'slot')) return;
  const { slot } = input;
  if (!hasOnlyDtoFields(slot, ['label', 'note'])) return;
  if (!Object.hasOwn(slot, 'label')) return;
  const { label } = slot;
  if (typeof label !== 'string') return;
  if (!Object.hasOwn(slot, 'note')) return { slot: { label } };
  const { note } = slot;
  if (typeof note === 'string') return { slot: { label, note } };
}

const responses = {
  registered: { status: 'registered' },
  'invalid-label': { status: 'invalid', path: ['slot', 'label'], message: 'Invalid slot label' },
  'invalid-note': { status: 'invalid', path: ['slot', 'note'], message: 'Invalid slot note' },
  occupied: { status: 'invalid', path: ['slot', 'label'], message: 'Slot already in use' },
  cancelled: { status: 'cancelled', message: 'Registration cancelled' },
  unavailable: { status: 'unavailable', message: 'Registration unavailable' },
} as const satisfies Record<ServiceOutcome, object>;

function submit(input: unknown, register: Register, signal: AbortSignal) {
  const dto = decodeSlot(input);
  if (!dto) return { status: 'bad-input', message: 'Malformed slot request' } as const;
  return responses[register(dto.slot, signal)];
}

function invalidOutcome(code: string | undefined): ServiceOutcome {
  switch (code) {
    case 'missing-label':
    case 'null-label':
    case 'blank-label':
    case 'label-too-long':
    case 'label-format':
      return 'invalid-label';
    case 'null-note':
    case 'note-too-long':
      return 'invalid-note';
    case 'occupied':
      return 'occupied';
    default:
      return 'unavailable';
  }
}

function createRegister(store: Store): Register {
  const form = defineForm<RegisterCommand, SlotLookup, { label: SlotKey; note?: string }, Registration>({
    keys: ['label', 'note'],
    fields: {
      label: {
        required: 'missing-label',
        nullCode: 'null-label',
        node: field<string, SlotLookup, SlotKey>(
          {
            filters: [trim, (value) => value.toLowerCase()],
            validators: [
              stringRequired('blank-label'),
              maxCodePoints(16, 'label-too-long'),
              fullMatch(/[a-z][a-z0-9-]*/u, 'label-format'),
            ],
          },
          { codes: [], run: (name) => ({ kind: 'accept', value: { name } }) },
        ),
      },
      note: {
        optional: true,
        nullCode: 'null-note',
        node: field<string, SlotLookup>({ filters: [trim], validators: [maxUtf8Bytes(24, 'note-too-long')] }),
      },
    },
    clean: {
      issues: [{ code: 'occupied', path: ['label'] }],
      run({ label, note }, { context, signal }) {
        if (label === undefined) throw new Error('Missing checked slot key');
        if (context.occupied(label, signal)) {
          return { kind: 'reject', issues: [{ code: 'occupied', path: ['label'] }] };
        }
        return { kind: 'accept', value: note === undefined ? { key: label } : { key: label, note } };
      },
    },
  });

  return (command, signal) => {
    if (signal.aborted) return 'cancelled';
    return store.inScope(({ reads, write }) => {
      const result = form.run(command, reads, signal, 'first-overall');
      if (result.kind === 'invalid') return invalidOutcome(result.issues[0]?.code);
      if (result.kind === 'cancelled') return 'cancelled';
      if (result.kind !== 'valid') return 'unavailable';
      write(result.value);
      return 'registered';
    });
  };
}

type Observation =
  | { readonly kind: 'open' | 'close'; readonly scope: number }
  | { readonly kind: 'read'; readonly scope: number; readonly key: SlotKey }
  | { readonly kind: 'write'; readonly scope: number; readonly value: Registration };

function fakeStore(occupied: SlotLookup['occupied'] = () => false) {
  const observations: Observation[] = [];
  let nextScope = 0;
  const store: Store = {
    inScope(run) {
      const scope = ++nextScope;
      observations.push({ kind: 'open', scope });
      try {
        return run({
          reads: {
            occupied(key, signal) {
              observations.push({ kind: 'read', scope, key });
              return occupied(key, signal);
            },
          },
          write(value) {
            observations.push({ kind: 'write', scope, value });
          },
        });
      } finally {
        observations.push({ kind: 'close', scope });
      }
    },
  };
  return { store, observations };
}

it('writes only the cleaned service result after the normalized read in the same scope', () => {
  const { store, observations } = fakeStore();
  const register = createRegister(store);
  const command = { label: '  Bay-7\t', note: ' stock before noon  ' };

  type WriteInput = Parameters<Scope['write']>[0];
  expectTypeOf(command).not.toMatchTypeOf<WriteInput>();
  expectTypeOf<Partial<WriteInput>>().not.toMatchTypeOf<WriteInput>();
  expectTypeOf<SlotLookup>().not.toHaveProperty('write');

  expect(register(command, new AbortController().signal)).toBe('registered');
  expect(observations).toEqual([
    { kind: 'open', scope: 1 },
    { kind: 'read', scope: 1, key: { name: 'bay-7' } },
    { kind: 'write', scope: 1, value: { key: { name: 'bay-7' }, note: 'stock before noon' } },
    { kind: 'close', scope: 1 },
  ]);
});

it.each<{ command: RegisterCommand; outcome: ServiceOutcome }>([
  { command: { label: ' \t\n' }, outcome: 'invalid-label' },
  { command: { label: 'private label!' }, outcome: 'invalid-label' },
  { command: { label: 'seventeen-letters' }, outcome: 'invalid-label' },
  { command: { label: 'Bay-7', note: '🎈🎈🎈🎈🎈🎈🎈' }, outcome: 'invalid-note' },
])('rejects invalid typed commands before reading or writing ($outcome)', ({ command, outcome }) => {
  const { store, observations } = fakeStore();
  const register = createRegister(store);

  expect(register(command, new AbortController().signal)).toBe(outcome);
  expect(observations).toEqual([
    { kind: 'open', scope: 1 },
    { kind: 'close', scope: 1 },
  ]);
});

it('rejects an occupied normalized slot after only a read', () => {
  const { store, observations } = fakeStore(({ name }) => name === 'bay-7');
  const register = createRegister(store);

  expect(register({ label: '\t Bay-7 ' }, new AbortController().signal)).toBe('occupied');
  expect(observations).toEqual([
    { kind: 'open', scope: 1 },
    { kind: 'read', scope: 1, key: { name: 'bay-7' } },
    { kind: 'close', scope: 1 },
  ]);
});

it('does not open a scope for a pre-cancelled call', () => {
  const { store, observations } = fakeStore();
  const register = createRegister(store);

  expect(register({ label: 'bay-7' }, AbortSignal.abort(new Error('synthetic stop reason')))).toBe(
    'cancelled',
  );
  expect(observations).toEqual([]);
});

it.each([
  { abort: true, fail: false, outcome: 'cancelled' },
  { abort: false, fail: true, outcome: 'unavailable' },
  { abort: true, fail: true, outcome: 'unavailable' },
])('never writes after a cancelled or failed read ($abort, $fail)', ({ abort, fail, outcome }) => {
  const controller = new AbortController();
  const observedSignals: AbortSignal[] = [];
  const { store, observations } = fakeStore((_key, signal) => {
    observedSignals.push(signal);
    if (abort) controller.abort(new Error('synthetic stop reason'));
    if (fail) throw new Error('synthetic read failure');
    return true;
  });
  const register = createRegister(store);

  expect(register({ label: '\t Bay-7 ' }, controller.signal)).toBe(outcome);
  expect(observedSignals).toEqual([controller.signal]);
  expect(observations).toEqual([
    { kind: 'open', scope: 1 },
    { kind: 'read', scope: 1, key: { name: 'bay-7' } },
    { kind: 'close', scope: 1 },
  ]);
});

it.each<{ name: string; input: unknown }>([
  { name: 'a null envelope', input: null },
  { name: 'a missing slot', input: {} },
  { name: 'an unknown top-level field', input: { slot: { label: 'bay-7' }, unknown: true } },
  { name: 'a slot array', input: { slot: [{ label: 'bay-7' }] } },
  { name: 'an unknown nested field', input: { slot: { label: 'bay-7', unknown: true } } },
  { name: 'an unknown symbol field', input: { slot: { label: 'bay-7', [Symbol()]: true } } },
  { name: 'a missing label', input: { slot: {} } },
  { name: 'an inherited label', input: { slot: { __proto__: { label: 'bay-7' } } } },
  {
    name: 'a getter instead of a label value',
    input: {
      slot: {
        get label(): never {
          throw new Error('DTO getter must not run');
        },
      },
    },
  },
  { name: 'an undefined label', input: { slot: { label: undefined } } },
  { name: 'a numeric label', input: { slot: { label: 7 } } },
  { name: 'an explicitly undefined note', input: { slot: { label: 'bay-7', note: undefined } } },
  { name: 'a null note', input: { slot: { label: 'bay-7', note: null } } },
])('rejects $name at decoding without calling the service', ({ input }) => {
  const { store, observations } = fakeStore();
  const register = vi.fn(createRegister(store));

  expect(submit(input, register, new AbortController().signal)).toEqual({
    status: 'bad-input',
    message: 'Malformed slot request',
  });
  expect(register).not.toHaveBeenCalled();
  expect(observations).toEqual([]);
});

it('passes a decoded DTO to the service, which preserves optional absence and writes only cleaned output', () => {
  const { store, observations } = fakeStore();
  const register = vi.fn(createRegister(store));
  const { signal } = new AbortController();
  const dto = { slot: { label: '  Bay-7 ' } } satisfies SlotDto;

  expectTypeOf<SlotDto>().not.toMatchTypeOf<Parameters<Scope['write']>[0]>();
  expect(submit(dto, register, signal)).toEqual({ status: 'registered' });
  expect(register).toHaveBeenCalledExactlyOnceWith({ label: '  Bay-7 ' }, signal);
  expect(observations).toEqual([
    { kind: 'open', scope: 1 },
    { kind: 'read', scope: 1, key: { name: 'bay-7' } },
    { kind: 'write', scope: 1, value: { key: { name: 'bay-7' } } },
    { kind: 'close', scope: 1 },
  ]);
});

it('returns only fixed messages for a decoded domain rejection and a read exception', () => {
  const { store, observations } = fakeStore(() => {
    throw new Error('synthetic internal details');
  });
  const register = createRegister(store);
  const { signal } = new AbortController();

  expect(submit({ slot: { label: 'private label!' } }, register, signal)).toEqual({
    status: 'invalid',
    path: ['slot', 'label'],
    message: 'Invalid slot label',
  });
  expect(submit({ slot: { label: 'Bay-7' } }, register, signal)).toEqual({
    status: 'unavailable',
    message: 'Registration unavailable',
  });
  expect(observations).toEqual([
    { kind: 'open', scope: 1 },
    { kind: 'close', scope: 1 },
    { kind: 'open', scope: 2 },
    { kind: 'read', scope: 2, key: { name: 'bay-7' } },
    { kind: 'close', scope: 2 },
  ]);
});
