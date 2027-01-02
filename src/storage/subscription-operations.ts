import { StorageError, StorageWriteError } from '#src/storage/failure';
import type { openSubscriptionDatabase } from '#src/storage/subscription-database';
import { currentVersion, supportedVersion } from '#src/storage/subscription-migrations';
import { recordInteger, subscriptionColumns, subscriptionFrom } from '#src/storage/subscription-record';
import type {
  CleanedCancellation,
  CleanedSave,
  DeadlineTransition,
  Subscription,
  SubscriptionRepository,
} from '#src/subscriptions/service';

type Database = ReturnType<typeof openSubscriptionDatabase>;
type Access = Parameters<Parameters<Database['write']>[0]>[0];

function unusable(): never {
  throw new StorageError('storage_unusable');
}

function lookup(access: Access, principal: string, id: string): Subscription | undefined {
  const [row] = access.all(
    `SELECT ${subscriptionColumns} FROM subscriptions WHERE principal = ? AND id = ?`,
    principal,
    id,
  );

  return row ? subscriptionFrom(row) : undefined;
}

function idInUse(access: Access, id: string): boolean {
  const rows = access.all('SELECT 1 AS claimed FROM subscriptions WHERE id = ?', id);

  return rows.length !== 0;
}

function list(access: Access, principal: string, name: string): readonly Subscription[] {
  const rows = access.all(
    `SELECT ${subscriptionColumns} FROM subscriptions
    WHERE principal = ? AND name = ? ORDER BY id`,
    principal,
    name,
  );

  return rows.map(subscriptionFrom);
}

/** Use the caller's owned scope, not the subscription repository's separate transaction. */
export function activeSubscriptionGenerations(access: Access, principal: string, name: string, at: number) {
  // Cancellation and revocation remove the lifetime. Eligibility does not read or refresh its delivery data.
  const rows = access.all(
    `SELECT id, generation, json(arguments_json) = '{}' AS empty_arguments FROM subscriptions
    WHERE principal = ? AND name = ? AND expires_at > ? ORDER BY id`,
    principal,
    name,
    at,
  );

  return rows.map(({ id, generation, empty_arguments }) => {
    if (typeof id !== 'string' || id === '' || empty_arguments !== 1) return unusable();

    return { id, generation: recordInteger(generation, 1) };
  });
}

function save(access: Access, value: CleanedSave): number {
  const { id, principal, expiresAt, secret, previousSecret } = value;
  const previous = previousSecret?.secret ?? null;
  const previousUntil = previousSecret?.expiresAt ?? null;
  if (value.generation !== undefined) {
    const changed = access.run(
      `UPDATE subscriptions SET expires_at = ?, secret = ?,
      previous_secret = ?, previous_secret_expires_at = ? WHERE id = ? AND principal = ? AND generation = ?`,
      expiresAt,
      secret,
      previous,
      previousUntil,
      id,
      principal,
      value.generation,
    );
    if (changed.changes !== 1) throw new StorageError('storage_write_failed');

    return value.generation;
  }

  const [stamp] = access.all(`UPDATE subscription_state SET last_generation = last_generation + 1
    WHERE singleton = 1 RETURNING last_generation`);
  const generation = recordInteger(stamp?.last_generation, 1);
  const args = JSON.stringify(value.arguments);
  access.run(
    `INSERT INTO subscriptions (${subscriptionColumns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    principal,
    value.name,
    args,
    value.url,
    secret,
    previous,
    previousUntil,
    expiresAt,
    value.createdAt,
    generation,
  );

  return generation;
}

function cancel(access: Access, { id, principal, generation }: CleanedCancellation): void {
  const changed = access.run(
    'DELETE FROM subscriptions WHERE id = ? AND principal = ? AND generation = ?',
    id,
    principal,
    generation,
  );
  if (changed.changes !== 1) throw new StorageError('storage_write_failed');
}

function applyDeadline(access: Access, { id, principal, generation, at, kind }: DeadlineTransition): void {
  const changed =
    kind === 'expire'
      ? access.run(
          'DELETE FROM subscriptions WHERE id = ? AND principal = ? AND generation = ? AND expires_at <= ?',
          id,
          principal,
          generation,
          at,
        )
      : access.run(
          `UPDATE subscriptions SET previous_secret = NULL, previous_secret_expires_at = NULL
          WHERE id = ? AND principal = ? AND generation = ? AND previous_secret_expires_at <= ? AND expires_at > ?`,
          id,
          principal,
          generation,
          at,
          at,
        );
  if (changed.changes !== 1) throw new StorageError('storage_write_failed');
}

/** Use the existing owner and its synchronous transaction without exposing statements to the service. */
export function sqliteSubscriptions(database: Database): SubscriptionRepository {
  return {
    transaction(run) {
      if (!database.isReady()) return { kind: 'unavailable' };

      try {
        return database.write((access) => {
          const version = supportedVersion(access.all);
          if (version !== currentVersion) return unusable();

          let badRead: { cause: unknown } | undefined;
          function read<Value>(operation: () => Value): Value {
            try {
              return operation();
            } catch (cause) {
              // Forms catches operational failures. Keep the native cause here so the
              // database owner still rolls back and fences the failed storage scope.
              badRead = { cause };

              return unusable();
            }
          }

          const result = run({
            get: (principal, id) => read(() => lookup(access, principal, id)),
            idInUse: (id) => read(() => idInUse(access, id)),
            list: (principal, name) => list(access, principal, name),
            save: (value) => save(access, value),
            cancel: (value) => cancel(access, value),
            applyDeadline: (transition) => applyDeadline(access, transition),
          });
          if (badRead) throw new StorageError('storage_unusable', badRead.cause);

          return result;
        });
      } catch (error) {
        return { kind: error instanceof StorageWriteError ? error.outcome : 'operational-failure' };
      }
    },
  };
}
