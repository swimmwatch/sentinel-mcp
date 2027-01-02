import {
  type BigIntStats,
  closeSync,
  copyFileSync,
  fstatSync,
  fsyncSync,
  lstatSync,
  mkdtempDisposableSync,
  openSync,
  readSync,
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
import {
  currentVersion,
  migrations,
  type SupportedVersion,
  supportedVersion,
} from '#src/storage/subscription-migrations';
import { subscriptionColumns, subscriptionFrom } from '#src/storage/subscription-record';

const privateFileMode = 0o600;
const otherPermissions = 0o077;
const otherWrite = 0o022;
const sticky = 0o1000;
const sqliteBusy = 5;
const sqliteLocked = 6;
const sqliteReadOnly = 8;
const sqliteIoError = 10;
const sqlitePrimaryResultMask = 0xff;
const walHeaderBytes = 32n;
const walFrameHeaderBytes = 24n;
const walIndexHeaderBytes = 48;
const walIndexChangeOffset = 8;
const walIndexStateOffset = 12;
const walIndexChecksumOffset = 40;
const transactionActions = new Set([constants.SQLITE_TRANSACTION, constants.SQLITE_SAVEPOINT]);
type OpenMode = 'startup' | 'existing';
interface FreshFile {
  readonly path: string;
  readonly version: 0;
  readonly created: BigIntStats;
}
type PreparedFile = FreshFile | { path: string; version: SupportedVersion; shm: BigIntStats | undefined };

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

function withDescriptor<T>(fd: number, use: (fd: number) => T): T {
  let result: T;
  try {
    result = use(fd);
  } catch (error) {
    try {
      closeSync(fd);
    } catch (cleanup) {
      throw new CleanupError([error, cleanup]);
    }

    throw error;
  }

  closeSync(fd);

  return result;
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

function openError(error: unknown): StorageError | CleanupError {
  if (error instanceof StorageError || error instanceof CleanupError) return error;

  const result = sqlitePrimaryCode(error);
  if (result === sqliteBusy || result === sqliteLocked) return new StorageError('storage_busy', error);

  return new StorageError('storage_unusable', error);
}

function setExclusiveMode(database: DatabaseSync): void {
  const locking = database.prepare('PRAGMA locking_mode = EXCLUSIVE').get();
  if (locking?.locking_mode !== 'exclusive') throw new StorageError('storage_unusable');

  database.exec('PRAGMA trusted_schema = OFF');
}

function verifySchema(database: DatabaseSync): SupportedVersion {
  const version = supportedVersion((sql) => database.prepare(sql).all());
  if (version === undefined) throw new StorageError('storage_unusable');

  return version;
}

function verifyWalExtent(probe: DatabaseSync, size: bigint): void {
  const journal = probe.prepare('PRAGMA main.journal_mode').get();
  if (journal?.journal_mode !== 'wal') throw new StorageError('storage_unusable');

  if (size === 0n) return;

  const pageSize = probe.prepare('PRAGMA main.page_size').get()?.page_size;
  const report = probe.prepare('PRAGMA main.wal_checkpoint(PASSIVE)').get();
  const committedFrames = report?.log;
  const checkpointedFrames = report?.checkpointed;
  if (typeof pageSize !== 'number' || typeof committedFrames !== 'number' || committedFrames < 1) {
    throw new StorageError('storage_unusable');
  }

  // SQLite accepts a valid committed prefix and can ignore a damaged or uncommitted suffix.
  // Only accept a nonempty WAL whose entire file is accounted for by native recovery.
  const committedBytes = walHeaderBytes + BigInt(committedFrames) * (walFrameHeaderBytes + BigInt(pageSize));
  if (report?.busy !== 0 || checkpointedFrames !== committedFrames || committedBytes !== size) {
    throw new StorageError('storage_unusable');
  }
}

function readIndexHeader(path: string): Buffer {
  const headers = Buffer.alloc(walIndexHeaderBytes * 2);

  return withDescriptor(openSync(`${path}-shm`, 'r'), (fd) => {
    const bytes = readSync(fd, headers, 0, headers.length, 0);
    const first = headers.subarray(0, walIndexHeaderBytes);
    const second = headers.subarray(walIndexHeaderBytes);
    if (bytes !== headers.length || !first.equals(second)) throw new StorageError('storage_unusable');

    return first;
  });
}

function verifyWalIndex(path: string, snapshot: string): void {
  const attached = readIndexHeader(path);
  const rebuilt = readIndexHeader(snapshot);
  // Compare SQLite's native-version and committed-WAL fields. A rebuilt index can have a
  // different local change counter and thus different header checksums. Neither index is authority.
  const version = attached.subarray(0, walIndexChangeOffset);
  const walState = attached.subarray(walIndexStateOffset, walIndexChecksumOffset);
  const rightVersion = version.equals(rebuilt.subarray(0, walIndexChangeOffset));
  const rightWal = walState.equals(rebuilt.subarray(walIndexStateOffset, walIndexChecksumOffset));
  if (!rightVersion || !rightWal) throw new StorageError('storage_unusable');
}

function verifyDetached(path: string, { wal, shm }: ReturnType<typeof inventory>): SupportedVersion {
  using directory = mkdtempDisposableSync(join(dirname(path), '.sentinel-inspect-'));
  const snapshot = join(directory.path, 'database.sqlite');
  copyFileSync(path, snapshot);
  if (wal) copyFileSync(`${path}-wal`, `${snapshot}-wal`);

  using probe = new DatabaseSync(snapshot, { timeout: 0 });
  // In the private copy only, allow SQLite to reconstruct its own ordinary SHM for comparison.
  probe.exec('PRAGMA trusted_schema = OFF');
  const version = verifySchema(probe);
  if (wal) verifyWalExtent(probe, wal.size);

  if (shm) verifyWalIndex(path, snapshot);

  return version;
}

function preflight(path: string, files: ReturnType<typeof inventory>): SupportedVersion {
  let version: SupportedVersion;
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

    return verifyDetached(path, files);
  }

  return files.wal ? verifyDetached(path, files) : version;
}

function sameIdentity(previous: BigIntStats, current: BigIntStats | undefined): current is BigIntStats {
  return current?.dev === previous.dev && current.ino === previous.ino;
}

function sameFile(previous: BigIntStats | undefined, current: BigIntStats | undefined): boolean {
  if (!previous || !current) return previous === current;

  return (
    sameIdentity(previous, current) &&
    previous.size === current.size &&
    previous.mtimeNs === current.mtimeNs &&
    previous.ctimeNs === current.ctimeNs
  );
}

function createFile(path: string): BigIntStats {
  let fd: number;
  try {
    fd = openSync(path, 'wx', privateFileMode);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'EEXIST') {
      throw new StorageError('storage_busy', error);
    }

    throw error;
  }

  return withDescriptor(fd, (handle) => fstatSync(handle, { bigint: true }));
}

function prepareFile(selection: string, mode: OpenMode): PreparedFile {
  const uid = process.getuid?.();
  const path = privatePath(selection, uid);
  const before = inventory(path, uid);
  if (!before.main) {
    if (mode === 'existing') throw new StorageError('storage_unusable');

    return { path, version: 0, created: createFile(path) };
  }

  if (before.main.size === 0n) throw new StorageError('storage_unusable');

  const version = preflight(path, before);
  const after = inventory(path, uid);
  const unchanged = sameFile(before.main, after.main) && sameFile(before.wal, after.wal);
  if (!unchanged || !sameFile(before.shm, after.shm)) throw new StorageError('storage_unusable');

  if (mode === 'existing' && version !== currentVersion) throw new StorageError('storage_unusable');

  return { path, version, shm: before.shm };
}

function syncPath(path: string, access: 'r' | 'r+'): void {
  withDescriptor(openSync(path, access), (fd) => fsyncSync(fd));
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

function verifiedEmptyArtifact(
  database: DatabaseSync,
  { path, created }: FreshFile,
): BigIntStats | undefined {
  const actual = privateFile(path, process.getuid?.());
  if (!sameIdentity(created, actual) || !isUnstampedEmpty(database)) return undefined;

  return actual;
}

function discardClosedArtifact(path: string, before: BigIntStats): void {
  // Other Sentinel opens refuse an existing v0 file. After SQLite has retired its side files,
  // remove only the unchanged file that this startup proved safe to discard.
  const after = inventory(path, process.getuid?.());
  if (after.wal || after.shm || !sameFile(before, after.main)) return;

  unlinkSync(path);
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

function isUnstampedEmpty(database: DatabaseSync): boolean {
  const identity = database.prepare('PRAGMA main.application_id').get()?.application_id;
  const stamp = database.prepare('PRAGMA main.user_version').get()?.user_version;
  const object = database.prepare('SELECT name FROM main.sqlite_schema LIMIT 1').get();

  return identity === 0 && stamp === 0 && !object;
}

function verifyUnderLock(database: DatabaseSync, prepared: PreparedFile): void {
  if (prepared.version !== 0) {
    if (verifySchema(database) !== prepared.version) throw new StorageError('storage_unusable');

    return;
  }

  const actual = privateFile(prepared.path, process.getuid?.());
  if (!sameIdentity(prepared.created, actual) || !isUnstampedEmpty(database)) {
    throw new StorageError('storage_unusable');
  }
}

function retireRedundantIndex(path: string, expected: BigIntStats): void {
  const index = `${path}-shm`;
  const current = privateFile(index, process.getuid?.());
  if (!sameFile(expected, current)) throw new StorageError('storage_unusable');

  // This exclusive-mode connection uses a private WAL index. No other owner can be using this one.
  unlinkSync(index);
}

function failOpen(
  database: DatabaseSync | undefined,
  failure: StorageError | CleanupError,
  fresh?: { file: FreshFile; verifiedUnderLock: boolean },
): never {
  const failures: unknown[] = [failure];
  let discard: BigIntStats | undefined;
  try {
    if (fresh?.verifiedUnderLock) {
      if (database) discard = verifiedEmptyArtifact(database, fresh.file);
    } else if (fresh?.file.created.size === 0n && failure.code === 'storage_unusable') {
      // Before exclusive verification, only the pristine inode from successful wx creation
      // and descriptor close is proof of disposable state. Never discard a busy selection.
      discard = fresh.file.created;
    }
  } catch (verification) {
    failures.push(verification);
  }

  try {
    database?.close();
    if (fresh && discard) discardClosedArtifact(fresh.file.path, discard);
  } catch (cleanup) {
    failures.push(cleanup);
  }

  if (failures.length > 1) throw new CleanupError(failures);

  throw failure;
}

function openExclusive(
  selection: string,
  mode: OpenMode,
  authorize: (action: number) => number,
): DatabaseSync {
  let database: DatabaseSync | undefined;
  let fresh: FreshFile | undefined;
  let verifiedUnderLock = false;
  let attemptedSchema = false;
  try {
    const prepared = prepareFile(selection, mode);
    const { path, version } = prepared;
    if (prepared.version === 0) fresh = prepared;

    database = new DatabaseSync(path, { timeout: 0 });
    setExclusiveMode(database);
    // The preflight proves format, not a lock. Read again under native exclusive ownership.
    database.exec('PRAGMA synchronous = FULL; BEGIN EXCLUSIVE');
    verifyUnderLock(database, prepared);
    database.exec('COMMIT');
    verifiedUnderLock = true;

    if (prepared.version !== 0 && prepared.shm) retireRedundantIndex(path, prepared.shm);

    if (version !== 0 && version < currentVersion) copyBeforeMigration(database, path, version);

    const journal = database.prepare('PRAGMA journal_mode = WAL').get();
    if (journal?.journal_mode !== 'wal') throw new StorageError('storage_unusable');

    attemptedSchema = true;
    migrate(database, version);
    fresh = undefined;
    database.setAuthorizer(authorize);

    return database;
  } catch (error) {
    const failure = openError(error);
    const rolledBack = error instanceof StorageWriteError && error.outcome === 'not_committed';
    const cleanup =
      fresh && (!attemptedSchema || rolledBack) ? { file: fresh, verifiedUnderLock } : undefined;
    failOpen(database, failure, cleanup);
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

const cutoffQuery = 'SELECT singleton, access_revoked_at_sec FROM main.subscription_state';

function isCutoffSecond(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function readCutoff(rows: readonly Readonly<Record<string, unknown>>[]): number | null {
  const [state] = rows;
  if (rows.length !== 1 || state?.singleton !== 1) throw new StorageError('storage_unusable');

  const cutoff = state.access_revoked_at_sec;
  if (cutoff === null) return null;

  if (!isCutoffSecond(cutoff)) throw new StorageError('storage_unusable');

  return cutoff;
}

function revokeSubscriptions(database: DatabaseSync, access: WriteAccess, cutoffSeconds: number): void {
  if (!isCutoffSecond(cutoffSeconds)) throw new StorageError('storage_write_failed');

  if (supportedVersion(access.all) !== currentVersion) throw new StorageError('storage_unusable');

  const previous = readCutoff(access.all(cutoffQuery));
  // Unlike partition-scoped operations, revocation affects every row. Decode on the owned
  // transaction before either effect, without retaining any row or exposing a native cursor.
  for (const row of database.prepare(`SELECT ${subscriptionColumns} FROM main.subscriptions`).iterate()) {
    subscriptionFrom(row);
  }
  const cutoff = Math.max(previous ?? cutoffSeconds, cutoffSeconds);
  access.run('UPDATE main.subscription_state SET access_revoked_at_sec = ? WHERE singleton = 1', cutoff);
  access.run('DELETE FROM main.subscriptions');
}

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

  function write<T>(mutate: (access: WriteAccess) => Synchronous<T>): T {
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
  }

  return {
    isReady: () => ready,
    write,
    readAccessCutoff: (): number | null => {
      if (!ready || writeScopeActive) throw new StorageError('storage_unusable');

      try {
        return readCutoff(database.prepare(cutoffQuery).all());
      } catch (error) {
        ready = false;
        throw new StorageError('storage_unusable', error);
      }
    },
    revokeAccess(cutoffSeconds: number): void {
      write((access) => revokeSubscriptions(database, access, cutoffSeconds));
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
