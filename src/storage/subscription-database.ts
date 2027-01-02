import {
  type BigIntStats,
  closeSync,
  copyFileSync,
  fsyncSync,
  lstatSync,
  mkdtempDisposableSync,
  openSync,
  realpathSync,
  type Stats,
  unlinkSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { constants, DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { isAsyncFunction, isPromise } from 'node:util/types';
import { CleanupError } from '#src/lifecycle/resources';
import { StorageError, StorageWriteError } from '#src/storage/failure';
import { currentVersion, migrations, supportedVersion } from '#src/storage/subscription-migrations';

const privateFileMode = 0o600;
const otherPermissions = 0o077;
const otherWrite = 0o022;
const sticky = 0o1000;
const sqliteBusy = 5;
const sqliteLocked = 6;
const sqliteReadOnly = 8;
const sqliteIoError = 10;
const sqlitePrimaryResultMask = 0xff;
const transactionActions = new Set([constants.SQLITE_TRANSACTION, constants.SQLITE_SAVEPOINT]);
type OpenMode = 'startup' | 'existing';

function isPrivate(info: Stats | BigIntStats, uid: number | undefined): boolean {
  // Node does not expose Windows ACLs; there the operator must provision the private directory.
  return uid === undefined || (Number(info.uid) === uid && (Number(info.mode) & otherPermissions) === 0);
}

function privateFile(path: string, uid: number | undefined): BigIntStats | undefined {
  const info = lstatSync(path, { throwIfNoEntry: false, bigint: true });
  if (!info) return undefined;

  const regular = info.isFile();
  const owned = isPrivate(info, uid);
  if (!regular || !owned || info.nlink !== 1n) throw new StorageError('storage_unusable');

  return info;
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

function privatePath(selection: string, uid: number | undefined): string {
  const selectedDirectory = dirname(selection);
  const directory = realpathSync(uid === undefined ? resolve(selectedDirectory) : selectedDirectory);
  const info = lstatSync(directory);
  const isDirectory = info.isDirectory();
  if (!isDirectory || !isPrivate(info, uid)) throw new StorageError('storage_unusable');

  if (uid !== undefined) {
    if (directory !== selectedDirectory) throw new StorageError('storage_unusable');

    requireProtectedAncestors(dirname(directory), uid);
  }

  return join(directory, basename(selection));
}

function inventory(path: string, uid: number | undefined) {
  const main = privateFile(path, uid);
  const journal = privateFile(`${path}-journal`, uid);
  const wal = privateFile(`${path}-wal`, uid);
  const shm = privateFile(`${path}-shm`, uid);
  // There is no supported hot rollback journal. Never let SQLite recover one on this path.
  if (journal || (!main && wal) || (!wal && shm)) throw new StorageError('storage_unusable');

  return { main, wal, shm };
}

function sqlitePrimaryCode(error: unknown): number | undefined {
  if (error instanceof Error && 'errcode' in error && typeof error.errcode === 'number') {
    return error.errcode & sqlitePrimaryResultMask;
  }

  return undefined;
}

function openError(error: unknown): StorageError {
  if (error instanceof StorageError) return error;

  const result = sqlitePrimaryCode(error);
  if (result === sqliteBusy || result === sqliteLocked) return new StorageError('storage_busy', error);

  return new StorageError('storage_unusable', error);
}

function setExclusiveMode(database: DatabaseSync): void {
  const locking = database.prepare('PRAGMA locking_mode = EXCLUSIVE').get();
  if (locking?.locking_mode !== 'exclusive') throw new StorageError('storage_unusable');

  database.exec('PRAGMA trusted_schema = OFF');
}

function verifySchema(database: DatabaseSync): 1 | 2 {
  const version = supportedVersion((sql) => database.prepare(sql).all());
  if (version === undefined) throw new StorageError('storage_unusable');

  return version;
}

function verifyDetached(path: string, wal: BigIntStats | undefined): 1 | 2 {
  using directory = mkdtempDisposableSync(join(dirname(path), '.sentinel-inspect-'));
  const snapshot = join(directory.path, 'database.sqlite');
  copyFileSync(path, snapshot);
  if (wal) copyFileSync(`${path}-wal`, `${snapshot}-wal`);

  using probe = new DatabaseSync(snapshot, { timeout: 0 });
  setExclusiveMode(probe);
  const version = verifySchema(probe);
  if (wal) {
    const journal = probe.prepare('PRAGMA main.journal_mode').get();
    if (journal?.journal_mode !== 'wal') throw new StorageError('storage_unusable');

    if (wal.size > 0n) {
      const report = probe.prepare('PRAGMA main.wal_checkpoint(PASSIVE)').get();
      if (typeof report?.log !== 'number' || report.log < 1) throw new StorageError('storage_unusable');
    }
  }

  return version;
}

function preflight(path: string, wal: BigIntStats | undefined): 1 | 2 {
  let version: 1 | 2;
  try {
    using probe = new DatabaseSync(path, { readOnly: true, timeout: 0 });
    setExclusiveMode(probe);
    probe.exec('BEGIN');
    version = verifySchema(probe);
  } catch (error) {
    const result = sqlitePrimaryCode(error);
    // Read-only exclusive WAL opens can fail before SQLite can build a private WAL index.
    // Never open the source read-write merely to discover its format: close can checkpoint it.
    if (result !== sqliteIoError && result !== sqliteReadOnly) throw error;

    return verifyDetached(path, wal);
  }

  return wal ? verifyDetached(path, wal) : version;
}

function sameFile(previous: BigIntStats | undefined, current: BigIntStats | undefined): boolean {
  if (!previous || !current) return previous === current;

  return (
    previous.dev === current.dev &&
    previous.ino === current.ino &&
    previous.size === current.size &&
    previous.mtimeNs === current.mtimeNs &&
    previous.ctimeNs === current.ctimeNs
  );
}

function createFile(path: string): void {
  try {
    closeSync(openSync(path, 'wx', privateFileMode));
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'EEXIST') {
      throw new StorageError('storage_busy', error);
    }

    throw error;
  }
}

function prepareFile(selection: string, mode: OpenMode) {
  const uid = process.getuid?.();
  const path = privatePath(selection, uid);
  const before = inventory(path, uid);
  if (!before.main) {
    if (mode === 'existing') throw new StorageError('storage_unusable');

    createFile(path);

    return { path, version: 0 } as const;
  }

  if (before.main.size === 0n) throw new StorageError('storage_unusable');

  const version = preflight(path, before.wal);
  const after = inventory(path, uid);
  const unchanged = sameFile(before.main, after.main) && sameFile(before.wal, after.wal);
  if (!unchanged || !sameFile(before.shm, after.shm)) throw new StorageError('storage_unusable');

  if (mode === 'existing' && version !== currentVersion) throw new StorageError('storage_unusable');

  return { path, version };
}

function syncPath(path: string, access: 'r' | 'r+'): void {
  const fd = openSync(path, access);
  try {
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

function copyBeforeMigration(database: DatabaseSync, path: string, version: number): void {
  const copy = `${path}.pre-v${String(version + 1)}.sqlite`;
  // Never reuse an earlier copy. An occupied copy location stops startup before changing the schema.
  const fd = openSync(copy, 'wx', privateFileMode);
  try {
    closeSync(fd);
    database.prepare('VACUUM main INTO ?').run(copy);
    using reader = new DatabaseSync(copy, { readOnly: true });
    setExclusiveMode(reader);
    if (verifySchema(reader) !== version) throw new StorageError('storage_unusable');

    syncPath(copy, 'r+');
    if (process.platform !== 'win32') syncPath(dirname(copy), 'r');
  } catch (error) {
    try {
      unlinkSync(copy);
    } catch (cleanup) {
      throw new CleanupError([error, cleanup]);
    }

    throw error;
  }
}

function unconfirmedWrite(database: DatabaseSync, error: unknown, committing: boolean): StorageWriteError {
  if (!database.isTransaction) {
    // Outside commit, SQLite may already have rolled back. After dispatching COMMIT, autocommit alone
    // cannot distinguish a completed commit whose response was lost from an implicit rollback.
    return new StorageWriteError(committing ? 'unknown' : 'not_committed', error);
  }

  try {
    database.exec('ROLLBACK');
  } catch (rollback) {
    return new StorageWriteError('unknown', new AggregateError([error, rollback]));
  }

  return new StorageWriteError('not_committed', error);
}

function transact<T>(database: DatabaseSync, operation: () => T): T {
  let committing = false;
  try {
    database.exec('BEGIN IMMEDIATE');
    const result = operation();
    if (!database.isTransaction) throw new StorageError('storage_write_failed');

    committing = true;
    database.exec('COMMIT');

    return result;
  } catch (error) {
    throw unconfirmedWrite(database, error, committing);
  }
}

function migrate(database: DatabaseSync, version: number): void {
  for (const migration of migrations) {
    if (migration.version <= version) continue;

    transact(database, () => {
      database.exec(migration.sql);
      database.exec(`PRAGMA user_version = ${String(migration.version)}`);
      if (verifySchema(database) !== migration.version) throw new StorageError('storage_unusable');
    });
  }
}

function verifyUnderLock(database: DatabaseSync, version: number): void {
  if (version !== 0) {
    if (verifySchema(database) !== version) throw new StorageError('storage_unusable');

    return;
  }

  const identity = database.prepare('PRAGMA main.application_id').get()?.application_id;
  const stamp = database.prepare('PRAGMA main.user_version').get()?.user_version;
  const object = database.prepare('SELECT name FROM main.sqlite_schema LIMIT 1').get();
  if (identity !== 0 || stamp !== 0 || object) throw new StorageError('storage_unusable');
}

function openExclusive(
  selection: string,
  mode: OpenMode,
  authorize: (action: number) => number,
): DatabaseSync {
  let database: DatabaseSync | undefined;
  try {
    const { path, version } = prepareFile(selection, mode);
    database = new DatabaseSync(path, { timeout: 0 });
    setExclusiveMode(database);
    // The preflight proves format, not a lock. Read again under native exclusive ownership.
    database.exec('PRAGMA synchronous = FULL; BEGIN EXCLUSIVE');
    verifyUnderLock(database, version);
    database.exec('COMMIT');
    if (version !== 0 && version < currentVersion) copyBeforeMigration(database, path, version);

    const journal = database.prepare('PRAGMA journal_mode = WAL').get();
    if (journal?.journal_mode !== 'wal') throw new StorageError('storage_unusable');

    migrate(database, version);
    database.setAuthorizer(authorize);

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
    // SQLite can end the transaction itself on a write error, even if the callback catches it.
    if (!active || !database.isTransaction) throw new StorageError('storage_write_failed');

    return database;
  };

  return {
    // Neither the connection nor a prepared statement is usable beyond this callback.
    access: {
      all: (sql: string, ...values: SQLInputValue[]) =>
        connection()
          .prepare(sql)
          .all(...values),
      exec: (sql: string) => connection().exec(sql),
      run: (sql: string, ...values: SQLInputValue[]) =>
        connection()
          .prepare(sql)
          .run(...values),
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
export function openSubscriptionDatabase(selection: string, mode: OpenMode = 'startup') {
  let writeScopeActive = false;
  // Only the owner issues transaction boundaries; ordinary statements remain available inside the scope.
  const database = openExclusive(selection, mode, (action) => {
    const controlsTransaction = transactionActions.has(action);

    return writeScopeActive && controlsTransaction ? constants.SQLITE_DENY : constants.SQLITE_OK;
  });
  let ready = true;
  let closed = false;

  function writeInScope<T>(mutate: (access: WriteAccess) => Synchronous<T>): T {
    writeScopeActive = true;
    try {
      return runMutation(database, mutate);
    } finally {
      writeScopeActive = false;
    }
  }

  return {
    isReady: () => ready,
    write<T>(mutate: (access: WriteAccess) => Synchronous<T>): T {
      if (!ready || writeScopeActive) {
        throw new StorageWriteError('not_committed', new Error('Storage write scope is unavailable'));
      }

      try {
        if (isAsyncFunction(mutate)) {
          throw new StorageWriteError(
            'not_committed',
            new TypeError('Storage writes must complete synchronously'),
          );
        }

        return transact(database, () => writeInScope(mutate));
      } catch (error) {
        ready = false;
        throw error;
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
