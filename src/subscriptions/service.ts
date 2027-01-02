import { child, defineForm, field, type FormOutcome } from '#src/forms/form';
import { customRule } from '#src/forms/rules';

export const subscriptionTtlMs = 86_400_000;
const rotationGraceMs = 300_000;
const maxTimestampMs = 8_640_000_000_000_000;

interface PreviousSecret {
  readonly secret: string;
  readonly expiresAt: number;
}

export interface SubscriptionInput {
  readonly id: string;
  readonly name: string;
  readonly arguments: Readonly<Record<string, unknown>>;
  readonly url: string;
  readonly secret: string;
  readonly previousSecret?: PreviousSecret;
  readonly expiresAt: number;
  readonly createdAt: number;
  readonly generation?: number;
}

type SubscriptionFields = Omit<SubscriptionInput, 'arguments' | 'generation'> & {
  readonly arguments: Readonly<Record<string, never>>;
  readonly principal: string;
};

export type Subscription = SubscriptionFields & { readonly generation: number };

const cleanedSave = Symbol('Cleaned subscription save');
const cleanedCancel = Symbol('Cleaned subscription cancellation');
type Save = SubscriptionFields & { readonly generation?: number };
export type CleanedSave = Save & { readonly [cleanedSave]: true };

interface CancellationInput {
  readonly id: string;
  readonly generation?: number;
}

type Cancellation = Required<CancellationInput> & { readonly principal: string };
export type CleanedCancellation = Cancellation & { readonly [cleanedCancel]: true };

type Failure =
  | 'invalid'
  | 'conflict'
  | 'cancelled'
  | 'declaration-failed'
  | 'operational-failure'
  | 'unavailable'
  | 'not_committed'
  | 'unknown';

export type SubscriptionResult<Value> =
  { readonly kind: 'ok'; readonly value: Value } | { readonly kind: Failure };

interface SubscriptionRead {
  readonly get: (id: string) => Subscription | undefined;
}

interface SubscriptionScope extends SubscriptionRead {
  readonly listActive: (principal: string, name: string, now: number) => readonly Subscription[];
  readonly save: (value: CleanedSave) => number;
  readonly cancel: (value: CleanedCancellation) => void;
}

export interface SubscriptionRepository {
  transaction<Value>(run: (scope: SubscriptionScope) => SubscriptionResult<Value>): SubscriptionResult<Value>;
}

interface SaveContext {
  readonly principal: string;
  readonly now: number;
  readonly read: { readonly get: (id: string, signal: AbortSignal) => Subscription | undefined };
}

function validId(id: string): boolean {
  return typeof id === 'string' && /^[\w-]{1,128}$/u.test(id);
}

function validName(name: string): boolean {
  return typeof name === 'string' && /^[\w.-]{1,128}$/u.test(name);
}

function validTime(time: number): boolean {
  return Number.isSafeInteger(time) && time >= 0 && time <= maxTimestampMs;
}

function validGeneration(generation: number): boolean {
  return Number.isSafeInteger(generation) && generation > 0;
}

function validUrl(url: string): boolean {
  if (typeof url !== 'string' || url.length > 2048) return false;

  const parsed = URL.parse(url);

  return parsed?.protocol === 'https:' && parsed.port === '' && !parsed.username && !parsed.password;
}

function validSecret(secret: string): boolean {
  if (typeof secret !== 'string' || !secret.startsWith('whsec_') || secret.length > 94) return false;

  const encoded = secret.slice(6);
  if (!/^(?:[A-Za-z\d+/]{4})*(?:[A-Za-z\d+/]{2}==|[A-Za-z\d+/]{3}=)?$/u.test(encoded)) return false;

  const bytes = atob(encoded).length;

  return bytes >= 24 && bytes <= 64;
}

function emptyArguments(args: Readonly<Record<string, unknown>>): boolean {
  if (typeof args !== 'object' || args === null) return false;

  const prototype: unknown = Object.getPrototypeOf(args);
  const keys = Reflect.ownKeys(args);

  return (prototype === Object.prototype || prototype === null) && keys.length === 0;
}

function required<Value, Context = SaveContext>(predicate: (value: Value) => boolean) {
  const rule = customRule<Value, Context, 'invalid'>(['invalid'], (value) =>
    predicate(value) ? { kind: 'accept', value } : { kind: 'reject', issues: [{ code: 'invalid' }] },
  );

  return { required: 'required', nullCode: 'not-nullable', node: field({ validators: [rule] }) } as const;
}

function optional<Value>(predicate: (value: Value) => boolean) {
  const { node, nullCode } = required(predicate);

  return { optional: true, node, nullCode } as const;
}

function nextOverlap(value: SubscriptionInput, current: Subscription, now: number): boolean {
  const previous = value.previousSecret;
  const held = current.previousSecret;
  if (value.secret !== current.secret) {
    return (
      previous?.secret === current.secret &&
      previous.expiresAt > now &&
      previous.expiresAt <= now + rotationGraceMs
    );
  }

  if (previous === undefined) return held === undefined || held.expiresAt <= now;

  return previous.secret === held?.secret && previous.expiresAt === held.expiresAt;
}

function sameLifetime(value: SubscriptionInput, current: Subscription): boolean {
  return (
    value.generation === current.generation &&
    value.createdAt === current.createdAt &&
    value.name === current.name &&
    value.url === current.url
  );
}

function decideSave(value: SubscriptionInput, { principal, now, read }: SaveContext, signal: AbortSignal) {
  const current = read.get(value.id, signal);
  if (current && current.principal !== principal) return 'conflict';

  if (value.generation === undefined) {
    if (value.previousSecret !== undefined) return 'invalid';

    return current ? 'conflict' : undefined;
  }

  if (!current || current.expiresAt <= now || !sameLifetime(value, current)) return 'conflict';

  return nextOverlap(value, current, now) ? undefined : 'invalid';
}

function complete(values: Readonly<Partial<SubscriptionInput>>): values is SubscriptionInput {
  return (
    values.id !== undefined &&
    values.name !== undefined &&
    values.arguments !== undefined &&
    values.url !== undefined &&
    values.secret !== undefined &&
    values.expiresAt !== undefined &&
    values.createdAt !== undefined
  );
}

const previousSecretForm = defineForm<PreviousSecret, SaveContext, PreviousSecret, PreviousSecret>({
  keys: ['secret', 'expiresAt'],
  fields: { secret: required(validSecret), expiresAt: required(validTime) },
  clean: {
    issues: [{ code: 'invalid' }],
    run({ secret, expiresAt }) {
      if (secret === undefined || expiresAt === undefined)
        return { kind: 'reject', issues: [{ code: 'invalid' }] };

      return { kind: 'accept', value: { secret, expiresAt } };
    },
  },
});

const saveForm = defineForm<SubscriptionInput, SaveContext, SubscriptionInput, Save>({
  keys: [
    'id',
    'name',
    'arguments',
    'url',
    'secret',
    'previousSecret',
    'expiresAt',
    'createdAt',
    'generation',
  ],
  fields: {
    id: required(validId),
    name: required(validName),
    arguments: required(emptyArguments),
    url: required(validUrl),
    secret: required(validSecret),
    previousSecret: { optional: true, nullCode: 'not-nullable', node: child(previousSecretForm) },
    expiresAt: required(validTime),
    createdAt: required(validTime),
    generation: optional(validGeneration),
  },
  clean: {
    issues: [{ code: 'invalid' }, { code: 'conflict' }],
    run(values, { context, signal }) {
      if (!complete(values)) return { kind: 'reject', issues: [{ code: 'invalid' }] };

      const { createdAt, expiresAt } = values;
      const { now, principal } = context;
      if (createdAt > now || expiresAt <= now || expiresAt > now + subscriptionTtlMs) {
        return { kind: 'reject', issues: [{ code: 'invalid' }] };
      }

      const refusal = decideSave(values, context, signal);
      if (refusal) return { kind: 'reject', issues: [{ code: refusal }] };

      return { kind: 'accept', value: { ...values, principal, arguments: {} } };
    },
  },
});

const cancelForm = defineForm<CancellationInput, SaveContext, CancellationInput, Cancellation | null>({
  keys: ['id', 'generation'],
  fields: { id: required(validId), generation: optional(validGeneration) },
  clean: {
    issues: [{ code: 'invalid' }, { code: 'conflict' }],
    run({ id, generation }, { context: { principal, read }, signal }) {
      if (id === undefined) return { kind: 'reject', issues: [{ code: 'invalid' }] };

      const current = read.get(id, signal);
      if (current?.principal !== principal) return { kind: 'accept', value: null };

      if (generation !== current.generation) return { kind: 'reject', issues: [{ code: 'conflict' }] };

      return { kind: 'accept', value: { id, principal, generation } };
    },
  },
});

function formFailure(form: Exclude<FormOutcome<unknown>, { kind: 'valid' }>): { readonly kind: Failure } {
  if (form.kind !== 'invalid') return { kind: form.kind };

  return { kind: form.issues[0]?.code === 'conflict' ? 'conflict' : 'invalid' };
}

function eligibleAt(row: Subscription, now: number): Subscription {
  const { previousSecret, ...current } = row;

  return previousSecret && previousSecret.expiresAt > now ? row : current;
}

function cleanedValue(value: Save): CleanedSave {
  Object.freeze(value.arguments);
  if (value.previousSecret) Object.freeze(value.previousSecret);

  return Object.freeze({ ...value, [cleanedSave]: true as const });
}

/** Hold the trusted owner and stop signal independently of each caller's subscription data. */
export function createSubscriptionService(
  repository: SubscriptionRepository,
  principal: string,
  signal: AbortSignal,
  now: () => number = Date.now,
) {
  function run<Value>(
    operation: (scope: SubscriptionScope) => SubscriptionResult<Value>,
  ): SubscriptionResult<Value> {
    return signal.aborted ? { kind: 'cancelled' } : repository.transaction(operation);
  }

  function context({ get }: SubscriptionRead): SaveContext {
    const read = Object.freeze({
      get(id: string, stop: AbortSignal) {
        stop.throwIfAborted();

        return get(id);
      },
    });

    return { principal, now: now(), read };
  }

  return {
    principal,
    get(id: string): SubscriptionResult<Subscription | undefined> {
      if (!validId(id)) return { kind: 'invalid' };

      return run(({ get }) => {
        const row = get(id);
        if (row?.principal !== principal) return { kind: 'ok', value: undefined };

        return { kind: 'ok', value: eligibleAt(row, now()) };
      });
    },
    listActive(name: string): SubscriptionResult<readonly Subscription[]> {
      if (!validName(name)) return { kind: 'invalid' };

      const at = now();

      return run((scope) => {
        const rows = scope.listActive(principal, name, at);

        return { kind: 'ok', value: rows.map((row) => eligibleAt(row, at)) };
      });
    },
    save(input: SubscriptionInput): SubscriptionResult<number> {
      return run((scope) => {
        const form = saveForm.run(input, context(scope), signal, 'first-overall');
        if (form.kind !== 'valid') return formFailure(form);

        return { kind: 'ok', value: scope.save(cleanedValue(form.value)) };
      });
    },
    cancel(input: CancellationInput): SubscriptionResult<boolean> {
      return run((scope) => {
        const form = cancelForm.run(input, context(scope), signal, 'first-overall');
        if (form.kind !== 'valid') return formFailure(form);

        const value = form.value;
        if (!value) return { kind: 'ok', value: false };

        scope.cancel(Object.freeze({ ...value, [cleanedCancel]: true as const }));

        return { kind: 'ok', value: true };
      });
    },
  };
}

export type SubscriptionService = ReturnType<typeof createSubscriptionService>;
