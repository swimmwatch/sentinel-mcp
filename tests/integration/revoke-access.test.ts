import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { JWTPayload } from 'jose';
import { expect, onTestFinished, test, vi } from 'vitest';
import { openSubscriptionDatabase } from '@/storage/subscription-database.js';
import { configuration, probeFreePorts, start } from '@tests/helpers/http-command.js';
import { discover, exchange, startProvider } from '@tests/helpers/http-provider.js';
import { temporaryWorkspace } from '@tests/helpers/workspace.js';

const cutoff = 1_800_000_000;
const expectedGenerations = [{ generation: 3 }, { generation: 9 }];
const unrevoked = {
  subscriptions: expectedGenerations,
  state: [{ last_generation: 9, access_revoked_at_sec: null }],
};

function selection(): string {
  return join(temporaryWorkspace(), 'synthetic-state.sqlite');
}

function seed(path: string): void {
  const store = openSubscriptionDatabase(path);
  try {
    store.write((access) => {
      const insert = `INSERT INTO subscriptions VALUES (?, 'fixture-owner', 'server.test', '{}',
        'https://callback.example.test/unused', 'synthetic-revocation-secret', NULL, NULL, ?, 10, ?)`;
      access.run(insert, 'fixture-first', 4_102_444_800_000, 3);
      access.run(insert, 'fixture-second', 60, 9);
      access.run('UPDATE subscription_state SET last_generation = ?', 9);
    });
  } finally {
    store.close();
  }
}

function inspect(path: string) {
  const store = openSubscriptionDatabase(path, 'existing');
  try {
    return store.write((access) => ({
      subscriptions: access.all('SELECT generation FROM subscriptions ORDER BY generation'),
      state: access.all('SELECT last_generation, access_revoked_at_sec FROM subscription_state'),
    }));
  } finally {
    store.close();
  }
}

function revoke(path: string) {
  return start(['revoke-access'], { SENTINEL_MCP_DATABASE_PATH: path }).result;
}

test('the fieldless command ends all subscriptions and commits a monotonic cutoff only in its selected store', async () => {
  const path = selection();
  const other = selection();
  seed(path);
  seed(other);
  const clock = vi.spyOn(Date, 'now').mockReturnValue(cutoff * 1000 + 500);
  try {
    const first = await revoke(path);
    expect(first).toMatchObject({ code: 0, protocol: '' });
    expect(JSON.parse(first.diagnostics)).toMatchObject({ event: 'cli.revocation.committed' });
    clock.mockReturnValue((cutoff - 10) * 1000);
    expect(await revoke(path)).toMatchObject({ code: 0, protocol: '' });
  } finally {
    clock.mockRestore();
  }

  expect(inspect(path)).toEqual({
    subscriptions: [],
    state: [{ last_generation: 9, access_revoked_at_sec: cutoff }],
  });
  expect(inspect(other)).toEqual(unrevoked);
});

test('only signed later issuance admits protected HTTP after restart, before reading any body', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  vi.setSystemTime(new Date(cutoff * 1000 + 500));
  const { env, ports, sign } = await startProvider();
  const path = env.SENTINEL_MCP_DATABASE_PATH;
  seed(path);
  const metadataPath = '/.well-known/oauth-protected-resource/mcp';
  const noIssuance = await sign();
  const first = start(['--http'], env);
  await first.running();
  expect((await discover(ports.mcp, noIssuance)).status).toBe(200);
  const metadata = await exchange(ports.mcp, { path: metadataPath });
  expect(metadata.status).toBe(200);
  first.stop.abort();
  expect(await first.result).toMatchObject({ code: 0 });
  expect(await revoke(path)).toMatchObject({ code: 0 });

  vi.setSystemTime(new Date((cutoff + 10) * 1000));
  const restarted = start(['--http'], env);
  await restarted.running();
  const rejected = [
    noIssuance,
    await sign({ iat: cutoff - 1 }),
    await sign({ iat: cutoff }),
    await sign({ iat: cutoff + 0.9 }),
    await sign({ iat: cutoff + 30 }),
    await sign({ iat: String(cutoff + 1) } as unknown as JWTPayload),
    await sign({ iat: cutoff + 1 }, 'invalid-signature'),
  ];
  for (const token of rejected) {
    const refused = await discover(ports.mcp, token, { delivery: 'continue' });
    expect(refused).toMatchObject({ status: 401, informational: [], body: '' });
    expect(refused.headers['www-authenticate']?.endsWith(', error="invalid_token"')).toBe(true);
  }
  const accepted = await discover(ports.mcp, await sign({ iat: cutoff + 1 }), { delivery: 'continue' });
  expect(accepted).toMatchObject({ status: 200, informational: [100] });
  const withoutScope = await sign({ iat: cutoff + 1, scope: 'synthetic-other-scope' });
  expect(await discover(ports.mcp, withoutScope, { delivery: 'continue' })).toMatchObject({
    status: 403,
    informational: [],
  });
  const after = await exchange(ports.mcp, { path: metadataPath });
  expect(after).toMatchObject({ status: 200, body: metadata.body });
  restarted.stop.abort();
  const { code, diagnostics } = await restarted.result;
  expect(code).toBe(0);
  expect(rejected.some((token) => diagnostics.includes(token))).toBe(false);
  expect(inspect(path)).toEqual({
    subscriptions: [],
    state: [{ last_generation: 9, access_revoked_at_sec: cutoff }],
  });
  await probeFreePorts(ports);
});

function nativeExecutor() {
  const exec: unknown = Reflect.get(DatabaseSync.prototype, 'exec');
  if (typeof exec !== 'function') throw new TypeError('Expected native SQLite exec');
  return (database: DatabaseSync, sql: string): void => {
    Reflect.apply(exec, database, [sql]);
  };
}

const closeFailureMarker = 'synthetic native close confirmation';
const closeCauseMarker = 'synthetic private close cause';

function loseCloseConfirmation(path: string, armed: () => boolean) {
  const native: unknown = Reflect.get(DatabaseSync.prototype, 'close');
  if (typeof native !== 'function') throw new TypeError('Expected native SQLite close');
  let affected = 0;
  const spy = vi.spyOn(DatabaseSync.prototype, 'close').mockImplementation(function (this: DatabaseSync) {
    const chosen = this.location() === path;
    Reflect.apply(native, this, []);
    if (chosen && armed()) {
      affected += 1;
      throw new Error(closeFailureMarker, { cause: new Error(closeCauseMarker) });
    }
  });
  return { restore: () => spy.mockRestore(), count: () => affected };
}

test.each([
  { action: 'revoke-access', reason: 'storage_unusable', cleanup: true },
  { action: '--http', reason: 'cleanup_failed', cleanup: undefined },
])('$action reports its own failure fields when partial-open cleanup also fails', async (entry) => {
  const path = selection();
  const ports = await probeFreePorts();
  const env = entry.action === '--http' ? configuration(ports, path) : { SENTINEL_MCP_DATABASE_PATH: path };
  seed(path);
  const nativeExec = nativeExecutor();
  let openedPartially = false;
  const open = vi.spyOn(DatabaseSync.prototype, 'exec').mockImplementation(function (
    this: DatabaseSync,
    sql,
  ) {
    if (this.location() === path && sql.startsWith('PRAGMA synchronous = FULL')) {
      openedPartially = true;
      nativeExec(this, 'BEGIN INVALID_FIXTURE');
    }
    nativeExec(this, sql);
  });
  const close = loseCloseConfirmation(path, () => openedPartially);
  try {
    const { code, protocol, diagnostics } = await start([entry.action], env).result;
    expect([code, protocol]).toEqual([1, '']);
    const diagnostic = JSON.parse(diagnostics) as Record<string, unknown>;
    expect(diagnostic).toMatchObject({ event: 'cli.failed', reason: entry.reason });
    expect(diagnostic.cleanup_failed).toBe(entry.cleanup);
    expect(diagnostic).not.toHaveProperty('outcome');
    const markers = [basename(path), 'INVALID_FIXTURE', closeFailureMarker, closeCauseMarker];
    expect(markers.some((marker) => diagnostics.includes(marker))).toBe(false);
    expect(close.count()).toBe(1);
  } finally {
    close.restore();
    open.mockRestore();
  }
  expect(inspect(path)).toEqual(unrevoked);
  await probeFreePorts(ports);
});

function interceptRevocationCommit(path: string, fault: 'constraint' | 'lost-confirmation' | (() => void)) {
  const nativeExec = nativeExecutor();
  let affectedCommits = 0;
  const spy = vi.spyOn(DatabaseSync.prototype, 'exec').mockImplementation(function (this: DatabaseSync, sql) {
    if (this.location() === path && sql === 'COMMIT' && this.isTransaction) {
      const state = this.prepare('SELECT access_revoked_at_sec FROM subscription_state').get();
      const subscriptions = this.prepare('SELECT count(*) AS count FROM subscriptions').get();
      if (typeof state?.access_revoked_at_sec === 'number' && subscriptions?.count === 0) {
        affectedCommits += 1;
        if (fault === 'constraint')
          nativeExec(this, 'UPDATE subscription_state SET access_revoked_at_sec = -1');
        nativeExec(this, sql);
        if (typeof fault === 'function') {
          fault();
          return;
        }
        // The native commit completed, but the transaction owner receives no confirmation.
        throw new Error('Synthetic loss of commit confirmation');
      }
    }
    nativeExec(this, sql);
  });
  return { restore: () => spy.mockRestore(), count: () => affectedCommits };
}

test('revocation reports confirmed commit and cleanup failure when close confirmation is lost afterward', async () => {
  const path = selection();
  seed(path);
  const clock = vi.spyOn(Date, 'now').mockReturnValue(cutoff * 1000);
  let confirmed = false;
  const commit = interceptRevocationCommit(path, () => {
    confirmed = true;
  });
  const close = loseCloseConfirmation(path, () => confirmed);
  try {
    const { code, protocol, diagnostics } = await revoke(path);
    expect([code, protocol]).toEqual([1, '']);
    const diagnostic: unknown = JSON.parse(diagnostics);
    expect(diagnostic).toMatchObject({ event: 'cli.failed', reason: 'cleanup_failed', outcome: 'committed' });
    const markers = [basename(path), 'synthetic-revocation-secret', closeFailureMarker, closeCauseMarker];
    expect(markers.some((marker) => diagnostics.includes(marker))).toBe(false);
    expect(commit.count()).toBe(1);
    expect(close.count()).toBe(1);
  } finally {
    close.restore();
    commit.restore();
    clock.mockRestore();
  }
  expect(inspect(path)).toEqual({
    subscriptions: [],
    state: [{ last_generation: 9, access_revoked_at_sec: cutoff }],
  });
});

test.each([
  ['constraint', 'not_committed', false],
  ['constraint', 'not_committed', true],
  ['lost-confirmation', 'unknown', false],
  ['lost-confirmation', 'unknown', true],
] as const)(
  'reports %s as %s without acknowledging or repeating revocation (cleanup also failed: %s)',
  async (kind, outcome, cleanupFailed) => {
    const path = selection();
    const other = selection();
    seed(path);
    seed(other);
    const clock = vi.spyOn(Date, 'now').mockReturnValue(cutoff * 1000);
    const fault = interceptRevocationCommit(path, kind);
    const close = cleanupFailed ? loseCloseConfirmation(path, () => fault.count() === 1) : undefined;
    try {
      const { code, protocol, diagnostics } = await revoke(path);
      expect([code, protocol]).toEqual([1, '']);
      const diagnostic = JSON.parse(diagnostics) as Record<string, unknown>;
      expect(diagnostic).toMatchObject({ event: 'cli.failed', outcome, reason: 'storage_write_failed' });
      expect(diagnostic.cleanup_failed).toBe(cleanupFailed ? true : undefined);
      expect(close?.count()).toBe(cleanupFailed ? 1 : undefined);
      const markers = [
        basename(path),
        'Synthetic loss',
        'synthetic-revocation-secret',
        closeFailureMarker,
        closeCauseMarker,
      ];
      expect(markers.some((marker) => diagnostics.includes(marker))).toBe(false);
      expect(fault.count()).toBe(1);
    } finally {
      close?.restore();
      fault.restore();
      clock.mockRestore();
    }
    expect(inspect(other)).toEqual(unrevoked);
    expect(inspect(path)).toEqual(
      kind === 'constraint'
        ? unrevoked
        : { subscriptions: [], state: [{ last_generation: 9, access_revoked_at_sec: cutoff }] },
    );
  },
);

test('unknown outcome withholds cutoff reads and writes until exclusive reopen and authoritative reread', () => {
  const path = selection();
  seed(path);
  const store = openSubscriptionDatabase(path, 'existing');
  try {
    expect(store.readAccessCutoff()).toBe(null);
    const fault = interceptRevocationCommit(path, 'lost-confirmation');
    try {
      expect(() => store.revokeAccess(cutoff)).toThrow(
        expect.objectContaining({ code: 'storage_write_failed', outcome: 'unknown' }),
      );
      expect(store.isReady()).toBe(false);
      expect(() => store.readAccessCutoff()).toThrow('storage_unusable');
      expect(() => store.revokeAccess(cutoff + 1)).toThrow(
        expect.objectContaining({ code: 'storage_write_failed', outcome: 'not_committed' }),
      );
      expect(() => openSubscriptionDatabase(path, 'existing')).toThrow('storage_busy');
      expect(fault.count()).toBe(1);
    } finally {
      fault.restore();
    }
  } finally {
    store.close();
  }
  const recovered = openSubscriptionDatabase(path, 'existing');
  try {
    expect(recovered.readAccessCutoff()).toBe(cutoff);
    expect(recovered.write((access) => access.all('SELECT generation FROM subscriptions'))).toEqual([]);
  } finally {
    recovered.close();
  }
});

test('a late change to persisted generation state is refused inside the dependent transaction', async () => {
  const path = selection();
  seed(path);
  const nativeExec = nativeExecutor();
  let changed = false;
  const spy = vi.spyOn(DatabaseSync.prototype, 'exec').mockImplementation(function (this: DatabaseSync, sql) {
    nativeExec(this, sql);
    if (this.location() === path && sql === 'BEGIN IMMEDIATE') {
      // This remains individually valid SQL but makes the generation state stale for the selected rows.
      nativeExec(this, 'UPDATE subscription_state SET last_generation = 1');
      changed = true;
    }
  });
  try {
    const result = await revoke(path);
    expect(result).toMatchObject({ code: 1, protocol: '' });
    expect(JSON.parse(result.diagnostics)).toMatchObject({
      reason: 'storage_write_failed',
      outcome: 'not_committed',
    });
  } finally {
    spy.mockRestore();
  }
  expect(changed).toBe(true);
  expect(inspect(path)).toEqual(unrevoked);
});

test('revocation preserves the cutoff and rows when a persisted subscription has unsupported arguments', async () => {
  const path = selection();
  const priorCutoff = cutoff - 10;
  const marker = 'synthetic-unsupported-revocation-record';
  seed(path);
  {
    using native = new DatabaseSync(path);
    native.prepare('UPDATE subscription_state SET access_revoked_at_sec = ?').run(priorCutoff);
    native
      .prepare(
        "UPDATE subscriptions SET principal = 'fixture-other-owner', arguments_json = ? WHERE generation = 9",
      )
      .run(JSON.stringify({ [marker]: true }));
  }
  const before = readFileSync(path);
  const clock = vi.spyOn(Date, 'now').mockReturnValue(cutoff * 1000);
  onTestFinished(() => {
    clock.mockRestore();
  });
  const result = await revoke(path);
  expect(result).toMatchObject({ code: 1, protocol: '' });
  expect(JSON.parse(result.diagnostics)).toMatchObject({
    reason: 'storage_write_failed',
    outcome: 'not_committed',
  });
  expect([marker, basename(path)].some((value) => result.diagnostics.includes(value))).toBe(false);
  expect(readFileSync(path).equals(before)).toBe(true);
  expect(inspect(path)).toEqual({
    subscriptions: expectedGenerations,
    state: [{ last_generation: 9, access_revoked_at_sec: priorCutoff }],
  });
});

test('revocation refuses a row that becomes incompatible only inside the dependent transaction', async () => {
  const path = selection();
  seed(path);
  const before = readFileSync(path);
  const nativeExec = nativeExecutor();
  let changed = false;
  const spy = vi.spyOn(DatabaseSync.prototype, 'exec').mockImplementation(function (this: DatabaseSync, sql) {
    nativeExec(this, sql);
    if (this.location() === path && sql === 'BEGIN IMMEDIATE') {
      // The schema still accepts this field, but the canonical record decoder does not.
      nativeExec(this, "UPDATE subscriptions SET url = '' WHERE generation = 9");
      changed = true;
    }
  });
  try {
    const result = await revoke(path);
    expect(result).toMatchObject({ code: 1, protocol: '' });
    expect(JSON.parse(result.diagnostics)).toMatchObject({
      reason: 'storage_write_failed',
      outcome: 'not_committed',
    });
  } finally {
    spy.mockRestore();
  }
  expect(changed).toBe(true);
  expect(readFileSync(path).equals(before)).toBe(true);
  expect(inspect(path)).toEqual(unrevoked);
});

test('an unusable clock value cannot remove a previously committed cutoff', () => {
  const path = selection();
  seed(path);
  const store = openSubscriptionDatabase(path, 'existing');
  try {
    store.revokeAccess(cutoff);
    expect(() => store.revokeAccess(Number.NaN)).toThrow(
      expect.objectContaining({ code: 'storage_write_failed', outcome: 'not_committed' }),
    );
  } finally {
    store.close();
  }
  expect(inspect(path)).toEqual({
    subscriptions: [],
    state: [{ last_generation: 9, access_revoked_at_sec: cutoff }],
  });
});

test('revocation requires an explicit selection and never accepts operation fields or flags', async () => {
  const missing = await start(['revoke-access'], {}).result;
  expect(missing).toMatchObject({ code: 1, protocol: '' });
  expect(JSON.parse(missing.diagnostics)).toMatchObject({
    event: 'cli.configuration.rejected',
    field: 'SENTINEL_MCP_DATABASE_PATH',
  });
  const mixed = await start(['revoke-access', '--http'], {}).result;
  expect(mixed).toMatchObject({ code: 2, protocol: '' });
});

test('a missing selected store is refused without creating any files', async () => {
  const path = selection();
  const result = await revoke(path);
  expect(result).toMatchObject({ code: 1, protocol: '' });
  expect(JSON.parse(result.diagnostics)).toMatchObject({ reason: 'storage_unusable' });
  expect(readdirSync(dirname(path))).toEqual([]);
});

test.each([
  ['damaged bytes', null],
  [
    'supported v1 schema',
    'DROP TABLE first_attempts; DROP TABLE events; DROP TABLE event_state; DROP TABLE subscription_state; PRAGMA user_version = 1',
  ],
  [
    'supported v2 schema',
    'DROP TABLE first_attempts; DROP TABLE events; DROP TABLE event_state; PRAGMA user_version = 2',
  ],
  ['unsupported future schema', 'PRAGMA user_version = 91'],
  [
    'unusable cutoff',
    'PRAGMA ignore_check_constraints = ON; UPDATE subscription_state SET access_revoked_at_sec = -1',
  ],
] as const)('revocation leaves %s unchanged and makes no backup or migration', async (_label, setup) => {
  const path = selection();
  if (setup === null) writeFileSync(path, 'synthetic damaged database data', { mode: 0o600 });
  else {
    seed(path);
    using native = new DatabaseSync(path);
    native.exec(setup);
  }
  const before = readFileSync(path);
  const result = await revoke(path);
  expect(result).toMatchObject({ code: 1, protocol: '' });
  expect(JSON.parse(result.diagnostics)).toMatchObject({ reason: 'storage_unusable' });
  expect(readdirSync(dirname(path))).toEqual([basename(path)]);
  expect(readFileSync(path).equals(before)).toBe(true);
  expect(result.diagnostics).not.toContain(basename(path));
});

test('revocation refuses a busy store while its HTTP core remains ready', async () => {
  const { env, ports } = await startProvider();
  const path = env.SENTINEL_MCP_DATABASE_PATH;
  seed(path);
  const server = start(['--http'], env);
  await server.running();
  const result = await revoke(path);
  expect(result).toMatchObject({ code: 1, protocol: '' });
  expect(JSON.parse(result.diagnostics)).toMatchObject({ reason: 'storage_busy' });
  expect((await exchange(ports.health, { path: '/readyz' })).status).toBe(200);
  server.stop.abort();
  expect(await server.result).toMatchObject({ code: 0 });
  expect(inspect(path)).toEqual(unrevoked);
  await probeFreePorts(ports);
});

test.each([
  ['missing singleton', 'SELECT 1 WHERE false'],
  ['malformed cutoff', 'SELECT 1 AS singleton, -1 AS access_revoked_at_sec'],
  ['unreadable cutoff', 'SELECT * FROM missing_fixture'],
] as const)('the HTTP gate fails closed on %s without gating metadata', async (_label, faultyRead) => {
  const { env, ports, sign, keyRequests } = await startProvider();
  const server = start(['--http'], env);
  await server.running();
  const native: unknown = Reflect.get(DatabaseSync.prototype, 'prepare');
  if (typeof native !== 'function') throw new TypeError('Expected native SQLite prepare');
  const spy = vi.spyOn(DatabaseSync.prototype, 'prepare').mockImplementation(function (
    this: DatabaseSync,
    sql,
  ) {
    const target = this.location() === env.SENTINEL_MCP_DATABASE_PATH;
    const readingCutoff = sql.includes('access_revoked_at_sec FROM main.subscription_state');
    const statement = target && readingCutoff ? faultyRead : sql;
    return Reflect.apply(native, this, [statement]) as ReturnType<DatabaseSync['prepare']>;
  });
  try {
    const metadata = { path: '/.well-known/oauth-protected-resource/mcp' };
    expect(await exchange(ports.mcp, metadata)).toMatchObject({ status: 200 });
    expect(keyRequests()).toBe(0);
    const token = await sign();
    expect(await discover(ports.mcp, token, { delivery: 'continue' })).toMatchObject({
      status: 500,
      informational: [],
      body: '',
    });
    expect(await exchange(ports.health, { path: '/healthz' })).toMatchObject({ status: 200 });
    expect(await exchange(ports.health, { path: '/readyz' })).toMatchObject({ status: 503 });
    expect(await discover(ports.mcp, token, { delivery: 'continue' })).toMatchObject({
      status: 503,
      informational: [],
      body: '',
    });
    expect(await exchange(ports.mcp, metadata)).toMatchObject({ status: 200 });
  } finally {
    spy.mockRestore();
  }
  server.stop.abort();
  const { code, diagnostics } = await server.result;
  expect(code).toBe(0);
  expect(diagnostics).not.toContain('missing_fixture');
  expect(diagnostics).not.toContain(basename(env.SENTINEL_MCP_DATABASE_PATH));
  await probeFreePorts(ports);
});

test('cancellation before revocation is distinct from confirmed commit and leaves both effects untouched', async () => {
  const path = selection();
  seed(path);
  const command = start(['revoke-access'], { SENTINEL_MCP_DATABASE_PATH: path });
  command.stop.abort();
  const result = await command.result;
  expect(result).toMatchObject({ code: 1, protocol: '' });
  expect(JSON.parse(result.diagnostics)).toMatchObject({ event: 'cli.revocation.cancelled' });
  expect(inspect(path)).toEqual(unrevoked);
});

test('cancellation after native commit does not turn the committed revocation into a failure', async () => {
  const path = selection();
  seed(path);
  const clock = vi.spyOn(Date, 'now').mockReturnValue(cutoff * 1000);
  const command = start(['revoke-access'], { SENTINEL_MCP_DATABASE_PATH: path });
  const witness = interceptRevocationCommit(path, () => command.stop.abort());
  try {
    const result = await command.result;
    expect(result).toMatchObject({ code: 0, protocol: '' });
    expect(JSON.parse(result.diagnostics)).toMatchObject({ event: 'cli.revocation.committed' });
    expect(witness.count()).toBe(1);
    expect(command.stop.signal.aborted).toBe(true);
  } finally {
    witness.restore();
    clock.mockRestore();
  }
  expect(inspect(path)).toEqual({
    subscriptions: [],
    state: [{ last_generation: 9, access_revoked_at_sec: cutoff }],
  });
});
