import {
  closeSync,
  copyFileSync,
  fsyncSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import process from 'node:process';
import { DatabaseSync } from 'node:sqlite';
import { expect, test, vi } from 'vitest';
import { openSubscriptionDatabase } from '@/storage/subscription-database.js';
import { configuration, probeFreePorts, start } from '@tests/helpers/http-command.js';
import { exchange } from '@tests/helpers/http-provider.js';
import { temporaryWorkspace } from '@tests/helpers/workspace.js';

vi.mock('node:fs', async (importOriginal) => {
  const native = await importOriginal<{ closeSync: typeof closeSync; fsyncSync: typeof fsyncSync }>();
  return { ...native, closeSync: vi.fn(native.closeSync), fsyncSync: vi.fn(native.fsyncSync) };
});

// Persisted version 1 fixture, not a released product schema or an import from the migrations.
const versionOne = `
PRAGMA application_id = 1397642316;
CREATE TABLE subscriptions (
  id TEXT NOT NULL PRIMARY KEY,
  principal TEXT NOT NULL,
  name TEXT NOT NULL,
  arguments_json TEXT NOT NULL CHECK (json_valid(arguments_json) AND json_type(arguments_json) = 'object'),
  url TEXT NOT NULL,
  secret TEXT NOT NULL,
  previous_secret TEXT,
  previous_secret_expires_at INTEGER CHECK (previous_secret_expires_at BETWEEN 0 AND 9007199254740991),
  expires_at INTEGER NOT NULL CHECK (expires_at BETWEEN created_at AND 9007199254740991),
  created_at INTEGER NOT NULL CHECK (created_at BETWEEN 0 AND 9007199254740991),
  generation INTEGER NOT NULL UNIQUE CHECK (generation BETWEEN 1 AND 9007199254740991),
  CHECK ((previous_secret IS NULL) = (previous_secret_expires_at IS NULL))
) STRICT;
PRAGMA user_version = 1;`;
const versionTwo = `${versionOne}
CREATE TABLE subscription_state (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  last_generation INTEGER NOT NULL CHECK (last_generation BETWEEN 0 AND 9007199254740991),
  access_revoked_at_sec INTEGER CHECK (access_revoked_at_sec BETWEEN 0 AND 9007199254740991)
) STRICT;
INSERT INTO subscription_state (singleton, last_generation) VALUES (1, 0);
PRAGMA user_version = 2;`;
const committedState = 'UPDATE subscription_state SET last_generation = 18, access_revoked_at_sec = 9';
const insertSubscription = `INSERT INTO subscriptions VALUES (?, 'fixture-owner', 'server.test', '{}',
  'https://callback.example.test/unused', 'fixture-value', 'previous-fixture-value', 30, 60, 10, ?)`;

function selection(): string {
  return join(temporaryWorkspace(), 'synthetic-state.sqlite');
}

function fixture(path: string) {
  closeSync(openSync(path, 'wx', 0o600));
  return new DatabaseSync(path);
}

function storedVersion(path: string) {
  using database = new DatabaseSync(path, { readOnly: true });
  return database.prepare('PRAGMA user_version').get()?.user_version;
}

test('startup creates the current owned schema without backing up a new store', () => {
  const path = selection();
  const store = openSubscriptionDatabase(path);
  try {
    expect(store.isReady()).toBe(true);
    expect(store.readAccessCutoff()).toBeNull();
    expect(
      store.write((access) => [
        access.all('SELECT * FROM subscriptions'),
        access.all('SELECT * FROM events'),
        access.all('SELECT * FROM first_attempts'),
      ]),
    ).toEqual([[], [], []]);
  } finally {
    store.close();
  }
  expect(readdirSync(dirname(path))).toEqual([basename(path)]);
  expect(storedVersion(path)).toBe(3);
});

function walFixture(
  path: string,
  options: { extraSql?: string; includeShm?: boolean; schema?: string } = {},
): void {
  const source = selection();
  using database = fixture(source);
  database.exec(`${options.schema ?? versionOne} PRAGMA journal_mode = WAL; PRAGMA wal_autocheckpoint = 0;`);
  database.prepare(insertSubscription).run('fixture-subscription', 7);
  if (options.extraSql) database.exec(options.extraSql);
  copyFileSync(source, path);
  const mainOnly = selection();
  copyFileSync(source, mainOnly);
  using uncheckpointedMain = new DatabaseSync(mainOnly, { readOnly: true });
  expect(storedSubscriptions(uncheckpointedMain)).toEqual([]);
  // Keep the committed WAL frames and main image as they stood before the writer closed/checkpointed.
  copyFileSync(`${source}-wal`, `${path}-wal`);
  if (options.includeShm) copyFileSync(`${source}-shm`, `${path}-shm`);
}

function storedSubscriptions(database: DatabaseSync) {
  return database.prepare('SELECT * FROM subscriptions ORDER BY id').all();
}

function readEventState(path: string) {
  const store = openSubscriptionDatabase(path);
  try {
    expect(store.isReady()).toBe(true);

    return store.write((access) => access.all('SELECT * FROM event_state'));
  } finally {
    store.close();
  }
}

test('startup backs up committed v2 WAL state and keeps one installation identity on repeat open', () => {
  const path = selection();
  walFixture(path, { extraSql: committedState, includeShm: true, schema: versionTwo });
  const state = readEventState(path);
  expect(state).toHaveLength(1);
  expect(state[0]).toMatchObject({ singleton: 1, last_sequence: 0, last_recorded_at_ms: null });
  expect(state[0]?.installation_id).toMatch(/^[0-9a-f]{32}$/);

  const copy = `${path}.pre-v3.sqlite`;
  const saved = readFileSync(copy);
  const copyMode = statSync(copy).mode;
  expect(process.platform === 'win32' || (copyMode & 0o777) === 0o600).toBe(true);
  expect(storedVersion(copy)).toBe(2);
  expect(storedVersion(path)).toBe(3);
  {
    using prior = new DatabaseSync(copy, { readOnly: true });
    using upgraded = new DatabaseSync(path, { readOnly: true });
    expect(storedSubscriptions(prior)).toMatchObject([{ id: 'fixture-subscription', generation: 7 }]);
    expect(storedSubscriptions(upgraded)).toEqual(storedSubscriptions(prior));
    const cutoff = 'SELECT last_generation, access_revoked_at_sec FROM subscription_state';
    expect(prior.prepare(cutoff).get()).toEqual({ last_generation: 18, access_revoked_at_sec: 9 });
    expect(upgraded.prepare(cutoff).get()).toEqual(prior.prepare(cutoff).get());
  }
  expect(readEventState(path)).toEqual(state);
  expect(readFileSync(copy).equals(saved)).toBe(true);
  expect(readdirSync(dirname(path)).sort()).toEqual([basename(path), basename(copy)].sort());
});

test.each([false, true])(
  'the HTTP command migrates and retains committed WAL rows (ordinary SHM: %s)',
  async (includeShm) => {
    const path = selection();
    walFixture(path, { includeShm });
    const ports = await probeFreePorts();
    const env = configuration(ports, path);
    const command = start(['--http'], env);
    await command.running();
    const ready = await exchange(ports.health, { path: '/readyz' });
    expect(ready.status).toBe(200);
    command.stop.abort();
    expect(await command.result).toMatchObject({ code: 0, protocol: '' });

    const copy = `${path}.pre-v2.sqlite`;
    expect(readdirSync(dirname(path)).sort()).toEqual([basename(path), basename(copy)].sort());
    const copyMode = statSync(copy).mode;
    expect(process.platform === 'win32' || (copyMode & 0o777) === 0o600).toBe(true);
    expect(storedVersion(copy)).toBe(1);
    expect(storedVersion(path)).toBe(3);
    {
      using prior = new DatabaseSync(copy, { readOnly: true });
      using migrated = new DatabaseSync(path, { readOnly: true });
      expect(storedSubscriptions(prior)).toMatchObject([
        { id: 'fixture-subscription', generation: 7, previous_secret_expires_at: 30 },
      ]);
      expect(storedSubscriptions(migrated)).toEqual(storedSubscriptions(prior));
      expect(
        migrated.prepare('SELECT last_generation, access_revoked_at_sec FROM subscription_state').get(),
      ).toEqual({
        last_generation: 7,
        access_revoked_at_sec: null,
      });
    }
    const repeat = start(['--http'], env);
    await repeat.running();
    repeat.stop.abort();
    expect(await repeat.result).toMatchObject({ code: 0, protocol: '' });
    await probeFreePorts(ports);
  },
);

test('one exact Event and its first attempts survive the end and replacement of a subscription', () => {
  const path = selection();
  const body = '{ "summary": "synthetic Event 🟩" }\n';
  const event = "INSERT INTO events VALUES (?, 'server.test', 60001, ?)";
  const attempt = "INSERT INTO first_attempts VALUES ('synthetic-event', ?, ?, 'unstarted')";
  const store = openSubscriptionDatabase(path);
  try {
    store.write((access) => {
      access.exec(committedState);
      access.run(insertSubscription, 'fixture-subscription', 7);
      access.run(insertSubscription, 'another-subscription', 8);
      access.run(event, 'synthetic-event', body);
      access.run(attempt, 'fixture-subscription', 7);
      access.run(attempt, 'another-subscription', 8);
      expect(() => access.run(attempt, 'other-id', 7)).toThrow('UNIQUE constraint failed');
      expect(() => access.run(event, 'synthetic-event', body)).toThrow('UNIQUE constraint failed');
      const oversized = `{"fixture":"${'🟩'.repeat(65_536)}"}`;
      expect(() => access.run(event, 'oversized-event', oversized)).toThrow('CHECK constraint failed');
      access.run('UPDATE event_state SET last_sequence = 1, last_recorded_at_ms = 60001');
    });
    store.revokeAccess(10);
    store.write((access) => {
      access.run(insertSubscription, 'fixture-subscription', 19);
      access.run('UPDATE subscription_state SET last_generation = 19');
    });
  } finally {
    store.close();
  }

  const reopened = openSubscriptionDatabase(path, 'existing');
  try {
    expect(reopened.readAccessCutoff()).toBe(10);
    expect(reopened.write((access) => access.all('SELECT * FROM events'))).toEqual([
      { event_id: 'synthetic-event', name: 'server.test', occurred_at_ms: 60_001, body },
    ]);
    expect(
      reopened.write((access) => access.all('SELECT * FROM first_attempts ORDER BY subscription_generation')),
    ).toEqual([
      {
        event_id: 'synthetic-event',
        subscription_id: 'fixture-subscription',
        subscription_generation: 7,
        state: 'unstarted',
      },
      {
        event_id: 'synthetic-event',
        subscription_id: 'another-subscription',
        subscription_generation: 8,
        state: 'unstarted',
      },
    ]);
    expect(
      reopened.write((access) => access.all('SELECT last_sequence, last_recorded_at_ms FROM event_state')),
    ).toEqual([{ last_sequence: 1, last_recorded_at_ms: 60_001 }]);
  } finally {
    reopened.close();
  }
});

function nativeExecutor() {
  const method: unknown = Reflect.get(DatabaseSync.prototype, 'exec');
  if (typeof method !== 'function') throw new TypeError('Expected native SQLite exec');
  return (database: DatabaseSync, sql: string): void => {
    Reflect.apply(method, database, [sql]);
  };
}

function failEarlyAcquisition(path: string) {
  const nativeExec = nativeExecutor();
  return vi.spyOn(DatabaseSync.prototype, 'exec').mockImplementation(function (this: DatabaseSync, sql) {
    if (this.location() === path && sql.startsWith('PRAGMA synchronous')) {
      nativeExec(this, 'BEGIN INVALID_LOCK');
    }
    nativeExec(this, sql);
  });
}

test('a failed early native acquisition lets startup retry a pristine new selection', () => {
  const path = selection();
  const exec = failEarlyAcquisition(path);
  try {
    expect(() => openSubscriptionDatabase(path)).toThrow('storage_unusable');
  } finally {
    exec.mockRestore();
  }
  expect(readdirSync(dirname(path))).toEqual([]);
  const recovered = openSubscriptionDatabase(path);
  try {
    expect(recovered.isReady()).toBe(true);
  } finally {
    recovered.close();
  }
  expect(storedVersion(path)).toBe(3);
});

test.each(['changed file', 'surviving side file', 'unconfirmed close'])(
  'early acquisition cleanup retains a selection with %s',
  (condition) => {
    const path = selection();
    const marker = 'synthetic change';
    const exec = failEarlyAcquisition(path);
    const nativeClose: unknown = Reflect.get(DatabaseSync.prototype, 'close');
    if (typeof nativeClose !== 'function') throw new TypeError('Expected native SQLite close');
    const close = vi.spyOn(DatabaseSync.prototype, 'close').mockImplementation(function (this: DatabaseSync) {
      const location = this.location();
      Reflect.apply(nativeClose, this, []);
      if (location !== path) return;
      if (condition === 'changed file') writeFileSync(path, marker);
      if (condition === 'surviving side file') writeFileSync(`${path}-wal`, marker, { mode: 0o600 });
      if (condition === 'unconfirmed close') throw new Error('Synthetic loss of SQLite close confirmation');
    });
    try {
      expect(() => openSubscriptionDatabase(path)).toThrow(
        condition === 'unconfirmed close' ? 'Resource cleanup failed' : 'storage_unusable',
      );
    } finally {
      close.mockRestore();
      exec.mockRestore();
    }
    const files =
      condition === 'surviving side file' ? [basename(path), `${basename(path)}-wal`] : [basename(path)];
    expect(readdirSync(dirname(path)).sort()).toEqual(files);
    expect(readFileSync(path, 'utf8')).toBe(condition === 'changed file' ? marker : '');
  },
);

function failFirstMigration(path: string) {
  const nativeExec = nativeExecutor();
  return vi.spyOn(DatabaseSync.prototype, 'exec').mockImplementation(function (this: DatabaseSync, sql) {
    if (this.location() === path && sql === 'COMMIT') {
      const version = this.prepare('PRAGMA user_version').get()?.user_version;
      if (version === 1) nativeExec(this, 'INSERT INTO subscriptions (id) VALUES (NULL)');
    }
    nativeExec(this, sql);
  });
}

test('a confirmed first-migration rollback on a new selection allows ordinary startup retry', () => {
  const path = selection();
  const exec = failFirstMigration(path);
  try {
    expect(() => openSubscriptionDatabase(path)).toThrow(
      expect.objectContaining({ code: 'storage_write_failed', outcome: 'not_committed' }),
    );
  } finally {
    exec.mockRestore();
  }
  expect(readdirSync(dirname(path))).toEqual([]);
  const recovered = openSubscriptionDatabase(path);
  try {
    expect(recovered.isReady()).toBe(true);
  } finally {
    recovered.close();
  }
  expect(readdirSync(dirname(path))).toEqual([basename(path)]);
  expect(storedVersion(path)).toBe(3);
});

test('failed initialization does not remove a replacement at the selected path', () => {
  const path = selection();
  const renamed = join(dirname(path), 'original.sqlite');
  const marker = 'synthetic replacement';
  const exec = failFirstMigration(path);
  const nativeClose: unknown = Reflect.get(DatabaseSync.prototype, 'close');
  if (typeof nativeClose !== 'function') throw new TypeError('Expected native SQLite close');
  const close = vi.spyOn(DatabaseSync.prototype, 'close').mockImplementation(function (this: DatabaseSync) {
    const location = this.location();
    Reflect.apply(nativeClose, this, []);
    if (location === path) {
      renameSync(path, renamed);
      writeFileSync(path, marker, { mode: 0o600 });
    }
  });
  try {
    expect(() => openSubscriptionDatabase(path)).toThrow(
      expect.objectContaining({ code: 'storage_write_failed', outcome: 'not_committed' }),
    );
  } finally {
    close.mockRestore();
    exec.mockRestore();
  }
  expect(readFileSync(path, 'utf8')).toBe(marker);
  expect(storedVersion(renamed)).toBe(0);
});

test.each([true, false])(
  'a native constraint failure in migration 2 preserves committed version 1 (existing: %s)',
  (existing) => {
    const path = selection();
    if (existing) {
      using prior = fixture(path);
      prior.exec(versionOne);
      prior.prepare(insertSubscription).run('fixture-subscription', 7);
    }
    const nativeExec = nativeExecutor();
    let faultObserved = false;
    const exec = vi.spyOn(DatabaseSync.prototype, 'exec').mockImplementation(function (
      this: DatabaseSync,
      sql,
    ) {
      if (this.location() === path && sql === 'COMMIT' && this.isTransaction) {
        const version = this.prepare('PRAGMA user_version').get()?.user_version;
        if (version === 2) {
          faultObserved = true;
          nativeExec(this, 'INSERT INTO subscription_state (singleton, last_generation) VALUES (1, 0)');
        }
      }
      nativeExec(this, sql);
    });
    try {
      expect(() => openSubscriptionDatabase(path)).toThrow(
        expect.objectContaining({ code: 'storage_write_failed', outcome: 'not_committed' }),
      );
    } finally {
      exec.mockRestore();
    }
    expect(faultObserved).toBe(true);
    expect(storedVersion(path)).toBe(1);
    const copy = `${path}.pre-v2.sqlite`;
    expect(readdirSync(dirname(path)).includes(basename(copy))).toBe(existing);
    using prior = existing ? new DatabaseSync(copy, { readOnly: true }) : undefined;
    using unchanged = new DatabaseSync(path, { readOnly: true });
    expect(unchanged.prepare("SELECT name FROM sqlite_schema WHERE name = 'subscription_state'").get()).toBe(
      undefined,
    );
    expect(prior?.prepare('PRAGMA user_version').get()?.user_version).toBe(existing ? 1 : undefined);
    expect(storedSubscriptions(unchanged)).toEqual(prior ? storedSubscriptions(prior) : []);
  },
);

function loseCommitConfirmation(path: string, version?: number) {
  const nativeExec = nativeExecutor();
  let lost = 0;
  const exec = vi.spyOn(DatabaseSync.prototype, 'exec').mockImplementation(function (
    this: DatabaseSync,
    sql,
  ) {
    const chosenConnection = this.location() === path;
    const commit = sql === 'COMMIT';
    if (!chosenConnection || !commit) {
      nativeExec(this, sql);
      return;
    }
    const observedVersion = this.prepare('PRAGMA user_version').get()?.user_version;
    nativeExec(this, sql);
    if (version === undefined || observedVersion === version) {
      lost++;
      // The real commit returned to the fixture. The owner deliberately receives no confirmation.
      throw new Error('Synthetic loss of commit confirmation');
    }
  });
  return { restore: () => exec.mockRestore(), count: () => lost };
}

test('unknown first-migration confirmation preserves a newly committed supported store', () => {
  const path = selection();
  const fault = loseCommitConfirmation(path, 1);
  try {
    expect(() => openSubscriptionDatabase(path)).toThrow(
      expect.objectContaining({ code: 'storage_write_failed', outcome: 'unknown' }),
    );
  } finally {
    fault.restore();
  }
  expect(fault.count()).toBe(1);
  expect(storedVersion(path)).toBe(1);
  const recovered = openSubscriptionDatabase(path);
  try {
    expect(recovered.isReady()).toBe(true);
  } finally {
    recovered.close();
  }
  expect(storedVersion(path)).toBe(3);
  expect(storedVersion(`${path}.pre-v2.sqlite`)).toBe(1);
});

test('an unconfirmed native write fences retries until exclusive reopen and authoritative reread', () => {
  const path = selection();
  const store = openSubscriptionDatabase(path);
  const other = openSubscriptionDatabase(selection());
  try {
    other.write((access) => access.run('UPDATE subscription_state SET last_generation = ?', 5));
    const fault = loseCommitConfirmation(path);
    try {
      expect(() =>
        store.write((access) => access.run('UPDATE subscription_state SET last_generation = ?', 7)),
      ).toThrow(expect.objectContaining({ code: 'storage_write_failed', outcome: 'unknown' }));
    } finally {
      fault.restore();
    }
    expect(fault.count()).toBe(1);
    expect(store.isReady()).toBe(false);
    const retry = vi.fn<() => void>();
    expect(() => store.write(retry)).toThrow(
      expect.objectContaining({ code: 'storage_write_failed', outcome: 'not_committed' }),
    );
    expect(retry).not.toHaveBeenCalled();
    expect(() => openSubscriptionDatabase(path, 'existing')).toThrow('storage_busy');
    expect(other.write((access) => access.all('SELECT last_generation FROM subscription_state'))).toEqual([
      { last_generation: 5 },
    ]);
    expect(other.isReady()).toBe(true);
  } finally {
    store.close();
    other.close();
  }

  const recovered = openSubscriptionDatabase(path, 'existing');
  try {
    expect(recovered.write((access) => access.all('SELECT last_generation FROM subscription_state'))).toEqual(
      [{ last_generation: 7 }],
    );
    expect(recovered.isReady()).toBe(true);
  } finally {
    recovered.close();
  }
});

async function observeRefusal(path: string, reason: 'storage_unusable' | 'storage_write_failed') {
  const ports = await probeFreePorts();
  const command = start(['--http'], configuration(ports, path));
  const started = command.running().then(
    () => command.stop.abort(),
    () => undefined,
  );
  await started;
  const result = await command.result;
  expect(result).toMatchObject({ code: 1, protocol: '' });
  expect(JSON.parse(result.diagnostics)).toMatchObject({ event: 'cli.failed', reason });
  expect(result.diagnostics).not.toContain(basename(path));
  expect(result.diagnostics).not.toContain('fixture-value');
  await probeFreePorts(ports);
}

test('losing migration commit confirmation does not make the command ready or repeat the migration', async () => {
  const path = selection();
  walFixture(path, { extraSql: committedState, schema: versionTwo });
  const fault = loseCommitConfirmation(path, 3);
  try {
    await observeRefusal(path, 'storage_write_failed');
  } finally {
    fault.restore();
  }
  expect(fault.count()).toBe(1);
  const copy = `${path}.pre-v3.sqlite`;
  const saved = readFileSync(copy);
  const stateBeforeRecovery = (() => {
    using native = new DatabaseSync(path, { readOnly: true });

    return native.prepare('SELECT * FROM event_state').all();
  })();
  const recovered = openSubscriptionDatabase(path);
  try {
    expect(recovered.readAccessCutoff()).toBe(9);
    expect(recovered.write((access) => access.all('SELECT id FROM subscriptions'))).toEqual([
      { id: 'fixture-subscription' },
    ]);
    expect(recovered.write((access) => access.all('SELECT * FROM event_state'))).toEqual(stateBeforeRecovery);
    expect(recovered.isReady()).toBe(true);
  } finally {
    recovered.close();
  }
  expect(storedVersion(path)).toBe(3);
  expect(readFileSync(copy).equals(saved)).toBe(true);
});

test('a confirmed v3 rollback preserves the prior store and its verified copy', () => {
  const path = selection();
  walFixture(path, { extraSql: committedState, schema: versionTwo });
  const nativeExec = nativeExecutor();
  const exec = vi.spyOn(DatabaseSync.prototype, 'exec').mockImplementation(function (
    this: DatabaseSync,
    sql,
  ) {
    if (this.location() === path && sql === 'COMMIT') {
      const version = this.prepare('PRAGMA user_version').get()?.user_version;
      if (version === 3) nativeExec(this, 'INSERT INTO event_state SELECT * FROM event_state');
    }
    nativeExec(this, sql);
  });
  const duplicateSingleton: unknown = expect.objectContaining({
    code: 'ERR_SQLITE_ERROR',
    message: 'UNIQUE constraint failed: event_state.singleton',
  });
  try {
    expect(() => openSubscriptionDatabase(path)).toThrow(
      expect.objectContaining({
        code: 'storage_write_failed',
        outcome: 'not_committed',
        cause: duplicateSingleton,
      }),
    );
  } finally {
    exec.mockRestore();
  }

  const copy = `${path}.pre-v3.sqlite`;
  expect(storedVersion(path)).toBe(2);
  expect(storedVersion(copy)).toBe(2);
  using native = new DatabaseSync(path, { readOnly: true });
  using prior = new DatabaseSync(copy, { readOnly: true });
  expect(
    native
      .prepare("SELECT name FROM sqlite_schema WHERE name IN ('events', 'event_state', 'first_attempts')")
      .all(),
  ).toEqual([]);
  expect(storedSubscriptions(native)).toEqual(storedSubscriptions(prior));
  expect(
    native.prepare('SELECT last_generation, access_revoked_at_sec FROM subscription_state').get(),
  ).toEqual({
    last_generation: 18,
    access_revoked_at_sec: 9,
  });
});

test('a blocked backup destination refuses the command before changing the old store', async () => {
  const path = selection();
  {
    using prior = fixture(path);
    prior.exec(versionOne);
    prior.prepare(insertSubscription).run('fixture-subscription', 7);
  }
  const copy = `${path}.pre-v2.sqlite`;
  writeFileSync(copy, 'occupied', { mode: 0o600 });
  const before = readFileSync(path);
  await observeRefusal(path, 'storage_unusable');
  expect(readFileSync(path).equals(before)).toBe(true);
  expect(readFileSync(copy, 'utf8')).toBe('occupied');
  expect(storedVersion(path)).toBe(1);
  using native = new DatabaseSync(path, { readOnly: true });
  expect(storedSubscriptions(native)).toMatchObject([{ id: 'fixture-subscription', generation: 7 }]);
});

test('a failed backup preserves both the sync failure and the descriptor-close failure', () => {
  const path = selection();
  {
    using prior = fixture(path);
    prior.exec(versionOne);
  }
  const before = snapshot(path);
  const syncFailure = new Error('Synthetic backup synchronization failure');
  const closeFailure = new Error('Synthetic backup descriptor close failure');
  const nativeClose = vi.mocked(closeSync).getMockImplementation();
  if (!nativeClose) throw new TypeError('Expected native descriptor close');
  vi.mocked(fsyncSync).mockImplementationOnce(() => {
    vi.mocked(closeSync).mockImplementationOnce((fd) => {
      nativeClose(fd);
      throw closeFailure;
    });
    throw syncFailure;
  });
  try {
    expect(() => openSubscriptionDatabase(path)).toThrow(
      expect.objectContaining({ code: 'cleanup_failed', errors: [syncFailure, closeFailure] }),
    );
  } finally {
    vi.mocked(fsyncSync).mockReset();
    vi.mocked(closeSync).mockReset();
  }
  expectUntouched(path, before);
  expect(storedVersion(path)).toBe(1);
});

function snapshot(path: string) {
  const directory = dirname(path);
  return readdirSync(directory)
    .sort()
    .map((name) => [name, readFileSync(join(directory, name))] as const);
}

function expectUntouched(path: string, before: ReturnType<typeof snapshot>): void {
  const after = snapshot(path);
  expect(after.map(([name]) => name)).toEqual(before.map(([name]) => name));
  expect(after.every(([, data], index) => data.equals(before[index]?.[1] ?? Buffer.alloc(0)))).toBe(true);
}

function liveFiles(path: string) {
  const directory = dirname(path);
  const names = readdirSync(directory).sort();
  // Windows can deny byte reads of live SQLite files even to the process holding the owner connection.
  const contents = process.platform === 'win32' ? undefined : snapshot(path);
  const identity = names.map((name) => {
    const { dev, ino, size, mtimeMs } = statSync(join(directory, name));
    return { name, dev, ino, size, mtimeMs };
  });
  return { names, identity, contents };
}

test.each(['-wal', '-journal'])('a foreign %s file is not ignored beside a supported main file', (suffix) => {
  const path = selection();
  {
    using prior = fixture(path);
    prior.exec(versionOne);
  }
  writeFileSync(`${path}${suffix}`, 'synthetic foreign side file', { mode: 0o600 });
  const before = snapshot(path);
  expect(() => openSubscriptionDatabase(path)).toThrow('storage_unusable');
  expectUntouched(path, before);
});

test('an unsupported version visible only in committed WAL is refused without checkpoint or file changes', async () => {
  const path = selection();
  walFixture(path, { extraSql: 'PRAGMA user_version = 91', includeShm: true });
  const before = snapshot(path);
  expect(before.map(([name]) => name)).toEqual([
    basename(path),
    `${basename(path)}-shm`,
    `${basename(path)}-wal`,
  ]);
  await observeRefusal(path, 'storage_unusable');
  expectUntouched(path, before);
});

test('a damaged final WAL frame does not authorize startup from an earlier valid commit', async () => {
  const path = selection();
  walFixture(path, { extraSql: 'UPDATE subscriptions SET expires_at = 61', includeShm: true });
  const walPath = `${path}-wal`;
  const wal = readFileSync(walPath);
  const lastByte = wal.readUInt8(wal.length - 1);
  wal.writeUInt8(lastByte ^ 1, wal.length - 1);
  writeFileSync(walPath, wal);

  const before = snapshot(path);
  await observeRefusal(path, 'storage_unusable');
  expect(readFileSync(walPath).equals(wal)).toBe(true);
  expectUntouched(path, before);
});

test('native WAL reuse can leave an unexplained old suffix that startup refuses unchanged', () => {
  const source = selection();
  const path = selection();
  using native = fixture(source);
  native.exec(`${versionOne} PRAGMA journal_mode = WAL; PRAGMA wal_autocheckpoint = 0;`);
  native.prepare(insertSubscription).run('fixture-subscription', 7);
  const wideArguments = JSON.stringify({ fixture: 'x'.repeat(65_536) });
  native.prepare('UPDATE subscriptions SET arguments_json = ?').run(wideArguments);
  const previous = native.prepare('PRAGMA wal_checkpoint(RESTART)').get();
  const previousSize = statSync(`${source}-wal`).size;
  expect(previous?.busy).toBe(0);

  native.prepare(insertSubscription).run('post-checkpoint-subscription', 8);
  expect(statSync(`${source}-wal`).size).toBe(previousSize);
  copyFileSync(source, path);
  copyFileSync(`${source}-wal`, `${path}-wal`);
  const current = native.prepare('PRAGMA wal_checkpoint(PASSIVE)').get();
  const earlierFrames = previous?.log;
  if (typeof earlierFrames !== 'number') throw new Error('Expected native WAL frame data');
  expect(current?.busy).toBe(0);
  expect(current?.log).toBeGreaterThan(0);
  expect(current?.log).toBeLessThan(earlierFrames);

  const before = snapshot(path);
  expect(() => openSubscriptionDatabase(path)).toThrow('storage_unusable');
  expectUntouched(path, before);
});

test('a valid WAL does not authorize removing an unrelated SHM file', () => {
  const path = selection();
  walFixture(path);
  writeFileSync(`${path}-shm`, 'synthetic unrelated file', { mode: 0o600 });
  const before = snapshot(path);
  expect(() => openSubscriptionDatabase(path)).toThrow('storage_unusable');
  expectUntouched(path, before);
});

test('a live native owner retains its WAL and ordinary SHM when a second owner is refused', () => {
  const path = selection();
  using native = fixture(path);
  native.exec(`${versionOne} PRAGMA journal_mode = WAL; PRAGMA wal_autocheckpoint = 0;`);
  native.prepare(insertSubscription).run('fixture-subscription', 7);
  native.exec('BEGIN IMMEDIATE');
  const before = liveFiles(path);
  expect(before.names).toEqual([basename(path), `${basename(path)}-shm`, `${basename(path)}-wal`]);
  expect(() => openSubscriptionDatabase(path)).toThrow('storage_busy');
  expect(liveFiles(path)).toEqual(before);
  native.exec('ROLLBACK');
  expect(storedSubscriptions(native)).toMatchObject([{ id: 'fixture-subscription', generation: 7 }]);
});

test.each([
  ['future schema', 'PRAGMA user_version = 91'],
  ['wrong identity', 'PRAGMA application_id = 1'],
  ['unowned stamp', 'PRAGMA user_version = 0'],
  ['extra schema object', 'CREATE VIEW unrelated AS SELECT id FROM subscriptions'],
  ['different preservation constraint', 'CREATE INDEX extra_generation ON subscriptions (generation)'],
  ['table instead of the owned format', 'DROP TABLE subscriptions; CREATE TABLE subscriptions(id TEXT)'],
])('refuses %s without writing or creating side files', (_case, patch) => {
  const path = selection();
  {
    using prior = fixture(path);
    prior.exec(`${versionOne} ${patch}`);
  }
  const before = snapshot(path);
  expect(() => openSubscriptionDatabase(path)).toThrow('storage_unusable');
  expectUntouched(path, before);
});

test.each(['', 'synthetic invalid SQLite file'])(
  'refuses a pre-existing damaged or empty file (%j)',
  (data) => {
    const path = selection();
    writeFileSync(path, data, { mode: 0o600 });
    const before = snapshot(path);
    expect(() => openSubscriptionDatabase(path)).toThrow('storage_unusable');
    expectUntouched(path, before);
  },
);

test.each(['-journal', '-wal', '-shm'])('never creates a main file next to orphaned %s', (suffix) => {
  const path = selection();
  writeFileSync(`${path}${suffix}`, 'synthetic orphan', { mode: 0o600 });
  const before = snapshot(path);
  expect(() => openSubscriptionDatabase(path)).toThrow('storage_unusable');
  expectUntouched(path, before);
});

test('existing-only opening does not initialize or migrate', () => {
  const path = selection();
  expect(() => openSubscriptionDatabase(path, 'existing')).toThrow('storage_unusable');
  expect(readdirSync(dirname(path))).toEqual([]);
  {
    using prior = fixture(path);
    prior.exec(versionOne);
  }
  const before = snapshot(path);
  expect(() => openSubscriptionDatabase(path, 'existing')).toThrow('storage_unusable');
  expectUntouched(path, before);
});

test('startup refuses v2 with an invalid generation watermark in committed WAL before making a copy', () => {
  const path = selection();
  walFixture(path, { extraSql: 'UPDATE subscription_state SET last_generation = 6', schema: versionTwo });
  const before = snapshot(path);
  expect(() => openSubscriptionDatabase(path)).toThrow('storage_unusable');
  expectUntouched(path, before);
});

test('startup refuses an Event in a v3 store with initial recording state without changing the files', () => {
  const path = selection();
  openSubscriptionDatabase(path).close();
  {
    using native = new DatabaseSync(path);
    native.exec("INSERT INTO events VALUES ('synthetic-event', 'server.test', 1, '{}')");
  }
  const before = snapshot(path);
  expect(() => openSubscriptionDatabase(path).close()).toThrow('storage_unusable');
  expectUntouched(path, before);
});

test.each([
  "INSERT INTO subscriptions VALUES ('fixture-subscription', 'fixture-owner', 'server.test', '{}', 'synthetic-url', 'fixture-value', NULL, NULL, 60, 10, 7)",
  'DELETE FROM subscription_state',
  'PRAGMA ignore_check_constraints = ON; UPDATE subscription_state SET access_revoked_at_sec = -1',
  'DELETE FROM event_state',
  "PRAGMA ignore_check_constraints = ON; UPDATE event_state SET installation_id = 'invalid'",
  'PRAGMA ignore_check_constraints = ON; UPDATE event_state SET last_sequence = 1',
  "PRAGMA foreign_keys = OFF; INSERT INTO first_attempts VALUES ('missing-event', 'fixture-subscription', 7, 'unstarted')",
  "PRAGMA ignore_check_constraints = ON; INSERT INTO events VALUES ('large-event', 'server.test', 1, json_object('fixture', printf('%262144s', ' ')))",
])('refuses unverifiable preservation metadata without modifying it (%#)', (change) => {
  const path = selection();
  openSubscriptionDatabase(path).close();
  {
    using native = new DatabaseSync(path);
    native.exec(change);
  }
  const before = snapshot(path);
  expect(() => openSubscriptionDatabase(path)).toThrow('storage_unusable');
  expectUntouched(path, before);
});
