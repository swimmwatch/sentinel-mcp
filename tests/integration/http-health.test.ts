import { once } from 'node:events';
import { request } from 'node:http';
import { createServer, type Server } from 'node:net';
import { join } from 'node:path';
import process from 'node:process';
import { PassThrough } from 'node:stream';
import { text } from 'node:stream/consumers';
import { expect, onTestFinished, test } from 'vitest';
import { runCommand } from '@/command/run-command.js';
import { readHttpConfiguration } from '@/configuration/read.js';
import { serveHttp } from '@/mcp/http/run-http.js';
import { openSubscriptionDatabase } from '@/storage/subscription-database.js';
import { exchange } from '@tests/helpers/http-provider.js';
import { temporaryWorkspace } from '@tests/helpers/workspace.js';
import manifest from '../../package.json' with { type: 'json' };

const loopback = '127.0.0.1';
const requestTimeoutMs = 3000;

interface Ports {
  readonly mcp: number;
  readonly health: number;
}

function close(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

async function reservePort(port = 0) {
  const server = createServer();
  await once(server.listen(port, loopback), 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected a TCP listener');
  return { port: address.port, release: () => close(server) };
}

async function probeFreePorts(ports?: Ports): Promise<Ports> {
  const mcp = await reservePort(ports?.mcp);
  try {
    const health = await reservePort(ports?.health);
    await health.release();
    return { mcp: mcp.port, health: health.port };
  } finally {
    await mcp.release();
  }
}

function verifyBoundLoopback(ports: Ports): void {
  interface Handle {
    readonly type: string;
    readonly is_active: boolean;
    readonly localEndpoint?: { readonly ip4?: string; readonly port: number } | null;
    readonly remoteEndpoint?: object | null;
  }

  // Node 24 supports excludeNetwork, which prevents DNS lookups, but @types/node omits it.
  const report: typeof process.report & { excludeNetwork?: boolean } = process.report;
  if (report.excludeNetwork === undefined) throw new Error('Node must support a network-excluded report');
  const { excludeEnv, excludeNetwork } = report;
  try {
    report.excludeEnv = true;
    report.excludeNetwork = true;
    const { libuv } = report.getReport() as { readonly libuv: readonly Handle[] };
    for (const port of [ports.mcp, ports.health]) {
      const listeners = libuv.filter((handle) => {
        const ownsPort = handle.localEndpoint?.port === port;
        return handle.type === 'tcp' && handle.is_active && ownsPort && handle.remoteEndpoint === null;
      });
      // Assert scalars so a failure does not print an endpoint or any of the diagnostic report.
      expect(listeners.length).toBe(1);
      expect(listeners[0]?.localEndpoint?.ip4 === loopback).toBe(true);
    }
  } finally {
    report.excludeEnv = excludeEnv;
    report.excludeNetwork = excludeNetwork;
  }
}

function configuration(ports: Ports): NodeJS.ProcessEnv {
  return {
    SENTINEL_MCP_HTTP_PORT: String(ports.mcp),
    SENTINEL_MCP_HEALTH_PORT: String(ports.health),
    SENTINEL_MCP_HTTP_ALLOWED_HOSTS: `localhost:${String(ports.mcp)}`,
    SENTINEL_MCP_HTTP_ALLOWED_ORIGINS: 'https://app.example.test',
    SENTINEL_MCP_HTTP_RESOURCE: 'https://sentinel.example.test/mcp',
    SENTINEL_MCP_HTTP_ISSUER: 'https://issuer.example.test/',
    SENTINEL_MCP_HTTP_JWKS_URL: 'https://issuer.example.test/jwks',
    SENTINEL_MCP_HTTP_SCOPE: 'sentinel:read',
    SENTINEL_MCP_HTTP_OWNER_SUBJECT: 'synthetic-owner',
    SENTINEL_MCP_DATABASE_PATH: join(temporaryWorkspace(), 'synthetic-state.sqlite'),
  };
}

function start(args: readonly string[], env: NodeJS.ProcessEnv) {
  const stdin = new PassThrough();
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  const stop = new AbortController();
  const output = Promise.all([text(stdout), text(stderr)]);
  const started = Promise.withResolvers<void>();
  stderr.setEncoding('utf8').on('data', (chunk: string) => {
    if (chunk.includes('"event":"server.started"')) started.resolve();
  });
  const result = runCommand({
    args,
    env,
    signal: stop.signal,
    stdin: stdin as unknown as NodeJS.ReadStream,
    stdout,
    stderr,
  }).then(async (code) => {
    stdout.end();
    stderr.end();
    const [protocol, diagnostics] = await output;
    return { code, protocol, diagnostics };
  });
  onTestFinished(async () => {
    stop.abort();
    stdin.end();
    await result;
  });
  const running = async () => {
    const code = await Promise.race([started.promise, result.then(({ code }) => code)]);
    if (typeof code === 'number') throw new Error(`HTTP mode exited before startup: ${String(code)}`);
  };
  return { stdin, stop, result, running };
}

function send(
  port: number,
  path: string,
  method = 'GET',
): Promise<{ status: number | undefined; body: string }> {
  return new Promise((resolve, reject) => {
    const req = request(
      { host: loopback, port, path, method, agent: false, signal: AbortSignal.timeout(requestTimeoutMs) },
      (response) => {
        text(response)
          .then((body) => resolve({ status: response.statusCode, body }))
          .catch(reject);
      },
    );
    req.once('error', reject);
    req.end();
  });
}

async function verifyRestart(ports: Ports, env: NodeJS.ProcessEnv): Promise<void> {
  const command = start(['--http'], env);
  await command.running();
  expect((await send(ports.health, '/healthz')).status).toBe(200);
  command.stop.abort();
  expect(await command.result).toMatchObject({ code: 0, protocol: '' });
  await probeFreePorts(ports);
}

test('explicit HTTP is live and ready on its separate loopback health listener', async () => {
  const ports = await probeFreePorts();
  const command = start(['--http'], configuration(ports));
  await command.running();
  verifyBoundLoopback(ports);

  expect(await send(ports.health, '/healthz')).toEqual({ status: 200, body: 'ok\n' });
  expect(await send(ports.health, '/readyz')).toEqual({ status: 200, body: 'ready\n' });
  expect(await send(ports.health, '/healthz', 'POST')).toEqual({ status: 404, body: '' });
  expect(await send(ports.health, '/mcp', 'POST')).toEqual({ status: 404, body: '' });
  expect(await send(ports.mcp, '/healthz')).toEqual({ status: 404, body: '' });
  expect(await send(ports.mcp, '/readyz')).toEqual({ status: 404, body: '' });
  expect(await send(ports.mcp, '/mcp', 'POST')).toEqual({ status: 404, body: '' });

  command.stop.abort();
  command.stop.abort();
  const result = await command.result;
  expect(result).toMatchObject({ code: 0, protocol: '' });
  const events = result.diagnostics
    .trim()
    .split('\n')
    .map((line) => (JSON.parse(line) as { event: string }).event);
  expect(events).toEqual(['server.started', 'server.stopping', 'server.stopped']);
  await probeFreePorts(ports);
});

test('one readiness decision fences MCP after a failure in the injected store', async () => {
  const ports = await probeFreePorts();
  const settings = readHttpConfiguration(configuration(ports));
  const stop = new AbortController();
  const started = Promise.withResolvers<void>();
  const opened = Promise.withResolvers<ReturnType<typeof openSubscriptionDatabase>>();
  const serving = serveHttp({
    configuration: settings,
    signal: stop.signal,
    log(_level, _component, event) {
      if (event === 'server.started') started.resolve();
    },
    openStorage() {
      const store = openSubscriptionDatabase(settings.databasePath);
      opened.resolve(store);
      return { close: store.close, isReady: store.isReady };
    },
  });
  try {
    await Promise.race([started.promise, serving]);
    expect(await send(ports.health, '/readyz')).toEqual({ status: 200, body: 'ready\n' });
    const store = await opened.promise;
    expect(() => store.write((access) => access.exec('INSERT INTO missing_fixture VALUES (1)'))).toThrow(
      'storage_write_failed',
    );

    expect(await send(ports.health, '/healthz')).toEqual({ status: 200, body: 'ok\n' });
    expect(await send(ports.health, '/readyz')).toEqual({ status: 503, body: 'not ready\n' });
    const headers = { host: `localhost:${String(ports.mcp)}` };
    const refused = await exchange(ports.mcp, { path: '/mcp', method: 'POST', headers });
    expect(refused).toMatchObject({ status: 503, body: '' });
    const metadata = await exchange(ports.mcp, {
      path: '/.well-known/oauth-protected-resource/mcp',
      headers,
    });
    expect(metadata.status).toBe(200);
  } finally {
    stop.abort();
    await serving;
  }
  await probeFreePorts(ports);
});

test('accepts a query on the configured HTTPS signing-key URL without contacting a provider', async () => {
  const ports = await probeFreePorts();
  const command = start(['--http'], {
    ...configuration(ports),
    SENTINEL_MCP_HTTP_JWKS_URL: 'https://issuer.example.test/jwks?marker=synthetic',
  });
  await command.running();
  expect((await send(ports.health, '/healthz')).status).toBe(200);
  command.stop.abort();
  const result = await command.result;
  expect(result).toMatchObject({ code: 0, protocol: '' });
  expect(result.diagnostics).not.toContain('marker=synthetic');
  await probeFreePorts(ports);
});

test('rejects invalid HTTP settings before binding without logging the rejected value', async () => {
  const blocker = await reservePort();
  onTestFinished(blocker.release);
  const { health } = await probeFreePorts();
  const result = await start(['--http'], {
    ...configuration({ mcp: blocker.port, health }),
    SENTINEL_MCP_HTTP_OWNER_SUBJECT: ' synthetic-invalid-setting ',
  }).result;

  expect(result).toMatchObject({ code: 1, protocol: '' });
  expect(JSON.parse(result.diagnostics)).toMatchObject({
    event: 'cli.configuration.rejected',
    field: 'SENTINEL_MCP_HTTP_OWNER_SUBJECT',
    code: 'invalid_configuration',
  });
  expect(result.diagnostics).not.toContain('synthetic-invalid-setting');
});

test.each([
  { field: 'SENTINEL_MCP_HTTP_PORT', value: '0' },
  { field: 'SENTINEL_MCP_HEALTH_PORT', value: '65536' },
  { field: 'SENTINEL_MCP_HTTP_ALLOWED_HOSTS', value: 'https://app.example.test' },
  { field: 'SENTINEL_MCP_HTTP_ALLOWED_ORIGINS', value: 'https://app.example.test/path' },
  { field: 'SENTINEL_MCP_HTTP_RESOURCE', value: 'https://sentinel.example.test/other' },
  { field: 'SENTINEL_MCP_HTTP_RESOURCE', value: 'https://sentinel.example.test/mcp?marker=synthetic' },
  { field: 'SENTINEL_MCP_HTTP_ISSUER', value: 'http://issuer.example.test/' },
  { field: 'SENTINEL_MCP_HTTP_ISSUER', value: 'https://issuer.example.test/?marker=synthetic' },
  { field: 'SENTINEL_MCP_HTTP_JWKS_URL', value: '' },
  { field: 'SENTINEL_MCP_HTTP_JWKS_URL', value: 'https://issuer.example.test/jwks#marker' },
  { field: 'SENTINEL_MCP_HTTP_SCOPE', value: 'sentinel:read sentinel:write' },
  { field: 'SENTINEL_MCP_HTTP_OWNER_SUBJECT', value: undefined },
  { field: 'SENTINEL_MCP_DATABASE_PATH', value: '' },
  { field: 'SENTINEL_MCP_DATABASE_PATH', value: ':memory:' },
  { field: 'SENTINEL_MCP_DATABASE_PATH', value: 'file:synthetic-memory?mode=memory' },
])('rejects invalid or missing $field without binding', async ({ field, value }) => {
  const ports = await probeFreePorts();
  const result = await start(['--http'], { ...configuration(ports), [field]: value }).result;
  expect(result).toMatchObject({ code: 1, protocol: '' });
  expect(JSON.parse(result.diagnostics)).toMatchObject({ event: 'cli.configuration.rejected', field });
  await probeFreePorts(ports);
});

test('rejects equal listener ports as configuration, not as a bind failure', async () => {
  const ports = await probeFreePorts();
  const result = await start(['--http'], configuration({ ...ports, health: ports.mcp })).result;
  expect(result).toMatchObject({ code: 1, protocol: '' });
  expect(JSON.parse(result.diagnostics)).toMatchObject({
    event: 'cli.configuration.rejected',
    field: 'SENTINEL_MCP_HEALTH_PORT',
  });
  await probeFreePorts(ports);
});

test('default stdio does not open either HTTP port even with valid HTTP settings', async () => {
  const ports = await probeFreePorts();
  const command = start([], configuration(ports));
  await command.running();
  await probeFreePorts(ports);
  command.stdin.end();
  expect(await command.result).toMatchObject({ code: 0, protocol: '' });
});

test.each([
  { args: ['--http', '--help'], output: 'Usage: sentinel-mcp' },
  { args: ['--http', '--version'], output: `${manifest.version}\n` },
])('$args performs no HTTP startup or validation', async ({ args, output }) => {
  const result = await start(args, { SENTINEL_MCP_HTTP_PORT: 'synthetic-invalid-port' }).result;
  expect(result).toMatchObject({ code: 0, diagnostics: '' });
  expect(result.protocol).toContain(output);
});

test.each(['mcp', 'health'] as const)(
  'a failed bind on %s rolls back and a later start reuses both ports',
  async (port) => {
    const ports = await probeFreePorts();
    const env = configuration(ports);
    const blocker = await reservePort(ports[port]);
    try {
      const result = await start(['--http'], env).result;
      expect(result).toMatchObject({ code: 1, protocol: '' });
      expect(JSON.parse(result.diagnostics)).toMatchObject({ event: 'cli.failed', reason: 'internal_error' });
    } finally {
      await blocker.release();
    }
    await probeFreePorts(ports);
    await verifyRestart(ports, env);
  },
);

test.each(['mcp', 'health'] as const)(
  'a stop during startup with %s occupied permits a later start',
  async (port) => {
    const ports = await probeFreePorts();
    const env = configuration(ports);
    const blocker = await reservePort(ports[port]);
    try {
      // Cancel while the first listen is pending, before startup can report any bind result.
      const command = start(['--http'], env);
      command.stop.abort();
      expect(await command.result).toEqual({ code: 0, protocol: '', diagnostics: '' });
    } finally {
      await blocker.release();
    }
    await probeFreePorts(ports);
    await verifyRestart(ports, env);
  },
);

test('the exclusive store uses WAL/FULL and does not acknowledge a failed write', () => {
  const path = join(temporaryWorkspace(), 'synthetic-state.sqlite');
  const store = openSubscriptionDatabase(path);
  try {
    const modes = store.write((database) => [
      database.all('PRAGMA locking_mode')[0]?.locking_mode,
      database.all('PRAGMA journal_mode')[0]?.journal_mode,
      database.all('PRAGMA synchronous')[0]?.synchronous,
    ]);
    expect(modes).toEqual(['exclusive', 'wal', 2]);
    store.write((database) => {
      database.exec('CREATE TABLE fixture (id INTEGER PRIMARY KEY); INSERT INTO fixture VALUES (1)');
    });
    const ended = store.write((access) => access);
    expect(() => ended.exec('INSERT INTO fixture VALUES (2)')).toThrow('storage_write_failed');
    expect(() =>
      store.write((database) => {
        database.exec('INSERT INTO fixture VALUES (2); INSERT INTO fixture VALUES (1)');
      }),
    ).toThrow('storage_write_failed');
    expect(store.isReady()).toBe(false);
    expect(() => store.write(() => undefined)).toThrow('storage_write_failed');
  } finally {
    store.close();
    store.close();
  }
  const reopened = openSubscriptionDatabase(path);
  try {
    const rows = reopened.write((database) => database.all('SELECT id FROM fixture'));
    expect(rows).toEqual([{ id: 1 }]);
  } finally {
    reopened.close();
  }
});

test.each(['COMMIT', 'SAVEPOINT fixture'])('the database owns transaction control: %s', (control) => {
  const path = join(temporaryWorkspace(), 'synthetic-state.sqlite');
  const store = openSubscriptionDatabase(path);
  try {
    store.write((access) => access.exec('CREATE TABLE fixture (id INTEGER PRIMARY KEY)'));
    expect(() =>
      store.write((access) => {
        access.exec('INSERT INTO fixture VALUES (1)');
        access.exec(control);
      }),
    ).toThrow('storage_write_failed');
    expect(store.isReady()).toBe(false);
  } finally {
    store.close();
  }

  const reopened = openSubscriptionDatabase(path);
  try {
    expect(reopened.write((access) => access.all('SELECT id FROM fixture'))).toEqual([]);
  } finally {
    reopened.close();
  }
});

test('the store refuses further SQL after SQLite rolls back the transaction', () => {
  const path = join(temporaryWorkspace(), 'synthetic-state.sqlite');
  const store = openSubscriptionDatabase(path);
  try {
    store.write((access) => {
      access.exec('CREATE TABLE fixture (id INTEGER PRIMARY KEY); INSERT INTO fixture VALUES (1)');
    });
    expect(() =>
      store.write((access) => {
        access.exec('INSERT INTO fixture VALUES (2)');
        expect(() => access.exec('INSERT OR ROLLBACK INTO fixture VALUES (1)')).toThrow();
        expect(() => access.exec('INSERT INTO fixture VALUES (3)')).toThrow('storage_write_failed');
      }),
    ).toThrow('storage_write_failed');
    expect(store.isReady()).toBe(false);
  } finally {
    store.close();
  }

  const reopened = openSubscriptionDatabase(path);
  try {
    expect(reopened.write((access) => access.all('SELECT id FROM fixture'))).toEqual([{ id: 1 }]);
  } finally {
    reopened.close();
  }
});

test('the store refuses a declared asynchronous write before invoking it', () => {
  const store = openSubscriptionDatabase(join(temporaryWorkspace(), 'synthetic-state.sqlite'));
  let invoked = false;
  const mutate = async () => {
    invoked = true;
    await Promise.resolve();
  };
  try {
    // Unknown return types still need a runtime guard.
    expect(() => store.write<unknown>(mutate)).toThrow('storage_write_failed');
    expect(invoked).toBe(false);
    expect(store.isReady()).toBe(false);
  } finally {
    store.close();
  }
});

test('the store rolls back a write returning a Promise and denies its deferred SQL', async () => {
  const path = join(temporaryWorkspace(), 'synthetic-state.sqlite');
  const store = openSubscriptionDatabase(path);
  try {
    store.write((database) => database.exec('CREATE TABLE fixture (id INTEGER PRIMARY KEY)'));
    let deferred: Promise<void> | undefined;
    const mutate = (database: Parameters<Parameters<typeof store.write>[0]>[0]) => {
      database.exec('INSERT INTO fixture VALUES (1)');
      deferred = Promise.resolve().then(() => database.exec('INSERT INTO fixture VALUES (2)'));
      return deferred;
    };
    expect(() => store.write<unknown>(mutate)).toThrow('storage_write_failed');
    expect(store.isReady()).toBe(false);
    await expect(deferred).rejects.toThrow('storage_write_failed');
  } finally {
    store.close();
  }

  const reopened = openSubscriptionDatabase(path);
  try {
    expect(reopened.write((database) => database.all('SELECT id FROM fixture'))).toEqual([]);
  } finally {
    reopened.close();
  }
});
