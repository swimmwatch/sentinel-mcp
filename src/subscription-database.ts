import { closeSync, lstatSync, openSync, realpathSync, type Stats } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { DatabaseSync } from 'node:sqlite';
import { isAsyncFunction, isPromise } from 'node:util/types';
import { CleanupError } from '#src/resources';

type StorageCode = 'storage_busy' | 'storage_unusable' | 'storage_write_failed';

export class StorageError extends Error {
  readonly code: StorageCode;

  constructor(code: StorageCode, cause?: unknown) {
    super(code, { cause });
    this.name = 'StorageError';
    this.code = code;
  }
}

const privateFileMode = 0o600;
const otherPermissions = 0o077;
const otherWrite = 0o022;
const sticky = 0o1000;
const sqliteBusy = 5;
const sqliteLocked = 6;
const sqlitePrimaryResultMask = 0xff;

function isPrivate(info: Stats, uid: number | undefined): boolean {
  // Node does not expose Windows ACLs; there the operator must provision the private directory.
  return uid === undefined || (info.uid === uid && (info.mode & otherPermissions) === 0);
}

function existingPrivateFile(path: string, uid: number | undefined): boolean {
  const info = lstatSync(path, { throwIfNoEntry: false });
  if (!info) return false;
  const regular = info.isFile();
  const privateFile = isPrivate(info, uid);
  if (!regular || !privateFile || info.nlink !== 1) throw new StorageError('storage_unusable');
  return true;
}

function requireProtectedAncestors(directory: string, uid: number): void {
  let path = directory;
  while (true) {
    const info = lstatSync(path);
    const trustedOwner = info.uid === 0 || info.uid === uid;
    // At a sticky directory like the system temporary directory, only trusted owners may replace our entry.
    const replaceable = (info.mode & otherWrite) !== 0 && (info.mode & sticky) === 0;
    const isDirectory = info.isDirectory();
    if (!isDirectory || !trustedOwner || replaceable) throw new StorageError('storage_unusable');
    const parent = dirname(path);
    if (parent === path) return;
    path = parent;
  }
}

function prepareFile(selection: string): string {
  const selectedDirectory = resolve(dirname(selection));
  const directory = realpathSync(selectedDirectory);
  const info = lstatSync(directory);
  const uid = process.getuid?.();
  const isDirectory = info.isDirectory();
  if (!isDirectory || !isPrivate(info, uid)) throw new StorageError('storage_unusable');
  if (uid !== undefined) {
    if (directory !== selectedDirectory) throw new StorageError('storage_unusable');
    requireProtectedAncestors(dirname(directory), uid);
  }

  const path = join(directory, basename(selection));
  // SQLite may open recovery files on startup. Never repair permissions or follow aliases to them.
  for (const suffix of ['-journal', '-wal', '-shm']) existingPrivateFile(`${path}${suffix}`, uid);
  if (!existingPrivateFile(path, uid)) {
    try {
      closeSync(openSync(path, 'wx', privateFileMode));
    } catch (error) {
      // Another start may create the same file first. SQLite decides who owns it below.
      if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error;
      if (!existingPrivateFile(path, uid)) throw error;
    }
  }
  return path;
}

function openError(error: unknown): StorageError {
  if (error instanceof StorageError) return error;
  if (error instanceof Error && 'errcode' in error && typeof error.errcode === 'number') {
    const result = error.errcode & sqlitePrimaryResultMask;
    if (result === sqliteBusy || result === sqliteLocked) return new StorageError('storage_busy', error);
  }
  return new StorageError('storage_unusable', error);
}

function openExclusive(selection: string): DatabaseSync {
  let database: DatabaseSync | undefined;
  try {
    database = new DatabaseSync(prepareFile(selection), { timeout: 0 });
    const locking = database.prepare('PRAGMA locking_mode = EXCLUSIVE').get();
    const journal = database.prepare('PRAGMA journal_mode = WAL').get();
    if (locking?.locking_mode !== 'exclusive' || journal?.journal_mode !== 'wal') {
      throw new StorageError('storage_unusable');
    }
    // The locking pragma selects a mode, not a lock. A transaction acquires it before readiness.
    database.exec('PRAGMA synchronous = FULL; BEGIN EXCLUSIVE; COMMIT');
    return database;
  } catch (error) {
    const failure = openError(error);
    try {
      database?.close();
    } catch (cleanup) {
      throw new CleanupError([failure, cleanup]);
    }
    throw failure;
  }
}

type Synchronous<T> = T & (Extract<T, PromiseLike<unknown>> extends never ? unknown : never);

function createWriteScope(database: DatabaseSync) {
  let active = true;
  const connection = () => {
    if (!active) throw new StorageError('storage_write_failed');
    return database;
  };
  return {
    // Neither the connection nor a prepared statement is usable beyond this callback.
    access: {
      all: (sql: string) => connection().prepare(sql).all(),
      exec: (sql: string) => connection().exec(sql),
    },
    end: () => {
      active = false;
    },
  };
}

type WriteAccess = ReturnType<typeof createWriteScope>['access'];

function requireSynchronousResult(result: unknown): void {
  const isObject = typeof result === 'object' && result !== null;
  const canHaveThen = isObject || typeof result === 'function';
  if (!canHaveThen || !('then' in result) || typeof result.then !== 'function') return;
  // The write already fails synchronously; do not leave a native Promise rejection unhandled as well.
  if (isPromise(result)) void result.catch(() => undefined);
  throw new TypeError('Storage writes must complete synchronously');
}

function runMutation<T>(database: DatabaseSync, mutate: (access: WriteAccess) => Synchronous<T>): T {
  const scope = createWriteScope(database);
  try {
    const result = mutate(scope.access);
    requireSynchronousResult(result);
    return result;
  } finally {
    scope.end();
  }
}

/** Open the sole connection. SQL mutations run synchronously and succeed only after commit. */
export function openSubscriptionDatabase(selection: string) {
  const database = openExclusive(selection);
  let ready = true;
  let closed = false;
  return {
    isReady: () => ready,
    write<T>(mutate: (access: WriteAccess) => Synchronous<T>): T {
      if (!ready) throw new StorageError('storage_write_failed');
      try {
        if (isAsyncFunction(mutate)) throw new TypeError('Storage writes must complete synchronously');
        database.exec('BEGIN IMMEDIATE');
        const result = runMutation(database, mutate);
        database.exec('COMMIT');
        return result;
      } catch (error) {
        ready = false;
        try {
          if (database.isTransaction) database.exec('ROLLBACK');
        } catch (rollback) {
          throw new StorageError('storage_write_failed', new AggregateError([error, rollback]));
        }
        throw new StorageError('storage_write_failed', error);
      }
    },
    close: () => {
      if (closed) return;
      ready = false;
      closed = true;
      // shortcut: the shared deadline cannot interrupt synchronous local filesystem I/O; revisit if the storage execution boundary changes.
      database.close();
    },
  };
}
