import { StorageError } from '#src/storage/failure';

export const subscriptionColumns = `id, principal, name, arguments_json, url, secret, previous_secret,
  previous_secret_expires_at, expires_at, created_at, generation`;

function unusable(): never {
  throw new StorageError('storage_unusable');
}

function text(value: unknown): string {
  return typeof value === 'string' && value !== '' ? value : unusable();
}

/** Read an exact persisted integer rather than coercing driver values. */
export function recordInteger(value: unknown, min = 0): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min) return unusable();

  return value;
}

function argumentsFrom(value: unknown): Readonly<Record<string, never>> {
  const args: unknown = JSON.parse(text(value));
  if (typeof args !== 'object' || args === null || Array.isArray(args)) return unusable();

  return Object.keys(args).length === 0 ? {} : unusable();
}

/** Decode the owned persisted format without making an application lifetime decision. */
export function subscriptionFrom(row: Readonly<Record<string, unknown>>) {
  const previous =
    row.previous_secret === null
      ? {}
      : {
          previousSecret: {
            secret: text(row.previous_secret),
            expiresAt: recordInteger(row.previous_secret_expires_at),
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
    expiresAt: recordInteger(row.expires_at),
    createdAt: recordInteger(row.created_at),
    generation: recordInteger(row.generation, 1),
  };
}
