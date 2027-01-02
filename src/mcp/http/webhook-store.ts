import type {
  WebhookSubscriptionRecord,
  WebhookSubscriptionStore,
} from '@modelcontextprotocol/server/ext/events';
import type { Subscription, SubscriptionResult, SubscriptionService } from '#src/subscriptions/service';

type StoreFailure = 'invalid_dto' | Exclude<SubscriptionResult<unknown>['kind'], 'ok'>;

class WebhookStoreError extends Error {
  readonly code: StoreFailure;

  constructor(code: StoreFailure) {
    super(code);
    this.name = 'WebhookStoreError';
    this.code = code;
  }
}

function accepted<Value>(result: SubscriptionResult<Value>): Value {
  if (result.kind !== 'ok') throw new WebhookStoreError(result.kind);

  return result.value;
}

function settle<Value>(run: () => Value): Promise<Value> {
  // The promise executor calls the synchronous service now and converts thrown failures to rejections.
  return new Promise((resolve) => resolve(run()));
}

function recordWith(
  value: unknown,
  required: readonly string[],
  optional: readonly string[] = [],
): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false;

  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return false;

  const keys = Reflect.ownKeys(value);

  return (
    required.every((key) => Object.hasOwn(value, key)) &&
    keys.every((key) => {
      if (typeof key !== 'string') return false;

      const property = Object.getOwnPropertyDescriptor(value, key);
      const allowed = required.includes(key) || optional.includes(key);

      return allowed && property?.enumerable === true && 'value' in property;
    })
  );
}

function malformed(): never {
  throw new WebhookStoreError('invalid_dto');
}

function finiteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function decodePrevious(value: unknown) {
  if (!recordWith(value, ['secret', 'expiresAt'])) return malformed();

  const { secret, expiresAt } = value;
  if (typeof secret !== 'string' || !finiteNumber(expiresAt)) return malformed();

  return { secret, expiresAt };
}

function decodeRecord(value: unknown): WebhookSubscriptionRecord {
  const required = ['id', 'principal', 'name', 'arguments', 'url', 'secret', 'expiresAt', 'createdAt'];
  if (!recordWith(value, required, ['previousSecret'])) return malformed();

  const { id, principal, name, arguments: args, url, secret, expiresAt, createdAt } = value;
  const text = typeof id === 'string' && typeof principal === 'string' && typeof name === 'string';
  const delivery = typeof url === 'string' && typeof secret === 'string';
  const times = finiteNumber(expiresAt) && finiteNumber(createdAt);
  if (!text || !delivery || !times || !recordWith(args, [])) return malformed();

  const rotation = Object.hasOwn(value, 'previousSecret')
    ? { previousSecret: decodePrevious(value.previousSecret) }
    : {};

  return { id, principal, name, arguments: args, url, secret, expiresAt, createdAt, ...rotation };
}

/** Adapt one pinned SDK registry to the store scoped to its authenticated owner. */
export function createWebhookStore(service: SubscriptionService): WebhookSubscriptionStore {
  const observed = new WeakMap<object, { id: string; generation: number }>();
  // The pinned registry serializes subscribe, unsubscribe and timed expiry by id.
  // Its id-only delete follows a get or put and must not remove an unobserved lifetime.
  const deletable = new Map<string, number>();

  function toRecord({ generation, ...row }: Subscription): WebhookSubscriptionRecord {
    // SDK 2.6.0 refreshes the record by spread; this empty object retains its identity.
    // Keep generation out of the SDK DTO and distinguish same-millisecond lifetimes.
    const args = {};
    observed.set(args, { id: row.id, generation });

    return { ...row, arguments: args };
  }

  return {
    get(id) {
      return settle(() => {
        if (typeof id !== 'string') return malformed();

        // An elapsed lifetime is durably retired by the service; the SDK sees absence.
        const row = accepted(service.get(id));
        if (!row) {
          deletable.delete(id);

          return undefined;
        }

        const observedGeneration = deletable.get(id);
        if (observedGeneration !== undefined && observedGeneration !== row.generation) {
          // Refuse the affected SDK operation. A later get can establish a fresh receipt;
          // an intervening delete still has no generation it can use to claim this row.
          deletable.delete(id);
          throw new WebhookStoreError('conflict');
        }

        deletable.set(id, row.generation);

        return toRecord(row);
      });
    },
    put(input) {
      return settle(() => {
        const { principal, ...record } = decodeRecord(input);
        if (principal !== service.principal) throw new WebhookStoreError('conflict');

        const prior = observed.get(record.arguments);
        if (prior && prior.id !== record.id) throw new WebhookStoreError('conflict');

        const generation = accepted(
          service.save({ ...record, ...(prior ? { generation: prior.generation } : {}) }),
        );
        deletable.set(record.id, generation);
      });
    },
    delete(id) {
      return settle(() => {
        if (typeof id !== 'string') return malformed();

        const generation = deletable.get(id);
        const result = service.cancel({ id, ...(generation === undefined ? {} : { generation }) });
        if (result.kind === 'ok' || result.kind === 'conflict') deletable.delete(id);

        return accepted(result);
      });
    },
    async *listByName(name) {
      if (typeof name !== 'string') return malformed();

      const rows = await settle(() => accepted(service.listActive(name)));
      for (const row of rows) yield toRecord(row);
    },
  };
}
