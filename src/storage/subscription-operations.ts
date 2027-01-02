import { StorageError, StorageWriteError } from '#src/storage/failure';
import type { openSubscriptionDatabase } from '#src/storage/subscription-database';
import { currentVersion, supportedVersion } from '#src/storage/subscription-migrations';
import type {
  CleanedCancellation,
  CleanedSave,
  Subscription,
  SubscriptionRepository,
} from '#src/subscriptions/service';

type Database = ReturnType<typeof openSubscriptionDatabase>;
type Access = Parameters<Parameters<Database['write']>[0]>[0];
type Row = Readonly<Record<string, unknown>>;
const columns = `id, principal, name, arguments_json, url, secret, previous_secret,
  previous_secret_expires_at, expires_at, created_at, generation`;

function unusable(): never {
  throw new StorageError('storage_unusable');
}

function text(value: unknown): string {
  return typeof value === 'string' && value !== '' ? value : unusable();
}

function integer(value: unknown, min = 0): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min) return unusable();

  return value;
}

function argumentsFrom(value: unknown): Readonly<Record<string, never>> {
  const args: unknown = JSON.parse(text(value));
  if (typeof args !== 'object' || args === null || Array.isArray(args)) return unusable();

  return Object.keys(args).length === 0 ? {} : unusable();
}

function subscriptionFrom(row: Row): Subscription {
  const previous =
    row.previous_secret === null
      ? {}
      : {
          previousSecret: {
            secret: text(row.previous_secret),
            expiresAt: integer(row.previous_secret_expires_at),
          },
        };

  return {
    id: text(row.id),
    principal: text(row.principal),
    name: text(row.name),
    arguments: argumentsFrom(row.arguments_json),
    url: text(row.url),
    secret: text(row.secret),
    ...previous,
    expiresAt: integer(row.expires_at),
    createdAt: integer(row.created_at),
    generation: integer(row.generation, 1),
  };
}

function lookup(access: Access, id: string): Subscription | undefined {
  const row = access.all(`SELECT ${columns} FROM subscriptions WHERE id = ?`, id)[0];

  return row ? subscriptionFrom(row) : undefined;
}

function listActive(access: Access, principal: string, name: string, now: number): readonly Subscription[] {
  const rows = access.all(
    `SELECT ${columns} FROM subscriptions
    WHERE principal = ? AND name = ? AND expires_at > ? ORDER BY id`,
    principal,
    name,
    now,
  );

  return rows.map(subscriptionFrom);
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
  const generation = integer(stamp?.last_generation, 1);
  const args = JSON.stringify(value.arguments);
  access.run(
    `INSERT INTO subscriptions (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
          const result = run({
            get(id) {
              try {
                return lookup(access, id);
              } catch (cause) {
                // Forms catches operational failures. Keep the native cause here so the
                // database owner still rolls back and fences the failed storage scope.
                badRead = { cause };

                return unusable();
              }
            },
            listActive: (principal, name, now) => listActive(access, principal, name, now),
            save: (value) => save(access, value),
            cancel: (value) => cancel(access, value),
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
