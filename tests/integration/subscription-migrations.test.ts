import {
  closeSync,
  copyFileSync,
  openSync,
  readdirSync,
  readFileSync,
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
    expect(store.write((database) => database.all('SELECT count(*) AS count FROM subscriptions'))).toEqual([
      { count: 0 },
    ]);
  } finally {
    store.close();
  }
  expect(readdirSync(dirname(path))).toEqual([basename(path)]);
  expect(storedVersion(path)).toBe(2);
});

function walFixture(path: string, extraWalSql?: string): void {
  const source = selection();
  using database = fixture(source);
  database.exec(`${versionOne} PRAGMA journal_mode = WAL; PRAGMA wal_autocheckpoint = 0;`);
  database.prepare(insertSubscription).run('fixture-subscription', 7);
  if (extraWalSql) database.exec(extraWalSql);
  copyFileSync(source, path);
  const mainOnly = selection();
  copyFileSync(source, mainOnly);
  using uncheckpointedMain = new DatabaseSync(mainOnly, { readOnly: true });
  expect(storedSubscriptions(uncheckpointedMain)).toEqual([]);
  // Keep the committed WAL frames and main image as they stood before the writer closed/checkpointed.
  copyFileSync(`${source}-wal`, `${path}-wal`);
  if (extraWalSql) copyFileSync(`${source}-shm`, `${path}-shm`);
}

function storedSubscriptions(database: DatabaseSync) {
  return database.prepare('SELECT * FROM subscriptions ORDER BY id').all();
}

test('the HTTP command migrates and retains committed WAL rows in both the store and private prior copy', async () => {
  const path = selection();
  walFixture(path);
  const ports = await probeFreePorts();
  const env = configuration(ports, path);
  const command = start(['--http'], env);
  await command.running();
  const ready = await exchange(ports.health, { path: '/readyz' });
  expect(ready.status).toBe(200);
  command.stop.abort();
  expect(await command.result).toMatchObject({ code: 0, protocol: '' });

  const copy = `${path}.pre-v2.sqlite`;
  const copyMode = statSync(copy).mode;
  expect(process.platform === 'win32' || (copyMode & 0o777) === 0o600).toBe(true);
  expect(storedVersion(copy)).toBe(1);
  expect(storedVersion(path)).toBe(2);
  {
    using prior = new DatabaseSync(copy, { readOnly: true });
    using migrated = new DatabaseSync(path, { readOnly: true });
    expect(storedSubscriptions(prior)).toMatchObject([
      { id: 'fixture-subscription', generation: 7, previous_secret_expires_at: 30 },
    ]);
    expect(storedSubscriptions(migrated)).toEqual(storedSubscriptions(prior));
    expect(migrated.prepare('SELECT last_generation FROM subscription_state').get()).toEqual({
      last_generation: 7,
    });
  }
  const repeat = start(['--http'], env);
  await repeat.running();
  repeat.stop.abort();
  expect(await repeat.result).toMatchObject({ code: 0, protocol: '' });
  await probeFreePorts(ports);
});

function nativeExecutor() {
  const method: unknown = Reflect.get(DatabaseSync.prototype, 'exec');
  if (typeof method !== 'function') throw new TypeError('Expected native SQLite exec');
  return (database: DatabaseSync, sql: string): void => {
    Reflect.apply(method, database, [sql]);
  };
}

test('a native constraint failure during migration rolls back both the schema and stamped version', () => {
  const path = selection();
  {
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
  expect(storedVersion(copy)).toBe(1);
  using prior = new DatabaseSync(copy, { readOnly: true });
  using unchanged = new DatabaseSync(path, { readOnly: true });
  expect(unchanged.prepare("SELECT name FROM sqlite_schema WHERE name = 'subscription_state'").get()).toBe(
    undefined,
  );
  expect(storedSubscriptions(unchanged)).toEqual(storedSubscriptions(prior));
});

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
  walFixture(path);
  const fault = loseCommitConfirmation(path, 2);
  try {
    await observeRefusal(path, 'storage_write_failed');
  } finally {
    fault.restore();
  }
  expect(fault.count()).toBe(1);
  const copy = `${path}.pre-v2.sqlite`;
  const saved = readFileSync(copy);
  const recovered = openSubscriptionDatabase(path);
  try {
    expect(recovered.write((access) => access.all('SELECT id FROM subscriptions'))).toEqual([
      { id: 'fixture-subscription' },
    ]);
    expect(recovered.isReady()).toBe(true);
  } finally {
    recovered.close();
  }
  expect(storedVersion(path)).toBe(2);
  expect(readFileSync(copy).equals(saved)).toBe(true);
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
  walFixture(path, 'PRAGMA user_version = 91');
  const before = snapshot(path);
  expect(before.map(([name]) => name)).toEqual([
    basename(path),
    `${basename(path)}-shm`,
    `${basename(path)}-wal`,
  ]);
  await observeRefusal(path, 'storage_unusable');
  expectUntouched(path, before);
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

test.each([
  "INSERT INTO subscriptions VALUES ('fixture-subscription', 'fixture-owner', 'server.test', '{}', 'synthetic-url', 'fixture-value', NULL, NULL, 60, 10, 7)",
  'DELETE FROM subscription_state',
  'PRAGMA ignore_check_constraints = ON; UPDATE subscription_state SET access_revoked_at_sec = -1',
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
