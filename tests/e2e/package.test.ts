import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { chmodSync, existsSync, mkdirSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, sep } from 'node:path';
import process from 'node:process';
import { createInterface, type Interface } from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
import { text } from 'node:stream/consumers';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import type { JWTPayload } from 'jose';
import { afterAll, beforeAll, expect, onTestFinished, test } from 'vitest';
import { discover, exchange, httpPorts, readJsonRpc, startProvider } from '@tests/helpers/http-provider.js';
import { installPackedPackage } from '@tests/helpers/installed-package.js';
import { discoverRequest, initializeRequest } from '@tests/helpers/protocol.js';
import { createWorkspace } from '@tests/helpers/workspace.js';
import manifest from '../../package.json' with { type: 'json' };

const processTimeoutMs = 10_000;
const packagedFile = /^(?:dist\/.+|LICENSE|README\.md|package\.json)$/u;
const workspace = createWorkspace();
let installed: ReturnType<typeof installPackedPackage>;

beforeAll(() => {
  installed = installPackedPackage(workspace.root);
}, 60_000);

afterAll(() => {
  workspace.remove();
});

/** Start the installed stdio command and wait for each requested response. */
async function startServer(env: NodeJS.ProcessEnv = {}, requests: readonly object[] = [initializeRequest]) {
  const { child, endReplies, fail, send, waitForExit } = startStdioChild(env);
  const stderr: string[] = [];
  child.stderr.setEncoding('utf8').on('data', (chunk: string) => stderr.push(chunk));
  const stdout: string[] = [];
  child.stdout.setEncoding('utf8').on('data', (chunk: string) => stdout.push(chunk));
  const lines = createInterface({ input: child.stdout });
  lines.on('error', fail);
  lines.once('close', endReplies);
  try {
    for (const request of requests) await send(lines, request);
  } finally {
    lines.close();
    child.stdout.resume();
  }

  const finish = async () => {
    const exit = await waitForExit();
    const events = stderr.join('').trim().split('\n');
    return {
      exit,
      events: events.map((line) => (JSON.parse(line) as { event: string }).event),
      messages: stdout.join('').trim().split('\n').map(readJsonRpc),
    };
  };
  return { child, finish };
}

const cleanStop = {
  exit: { code: 0, signal: null },
  events: ['server.started', 'server.stopping', 'server.stopped'],
  messages: [{ jsonrpc: '2.0', id: initializeRequest.id }],
};

test('packs only compiled output and metadata', () => {
  expect(installed.files).toEqual(
    expect.arrayContaining(['LICENSE', 'dist/cli.js', 'dist/cli.d.ts', 'package.json']),
  );
  expect(installed.files.filter((file) => !packagedFile.test(file))).toEqual([]);
});

test.each([
  { args: ['--version'], status: 0, stdout: `${manifest.version}\n` },
  { args: ['--unknown'], status: 2, stdout: '' },
])('the installed command maps $args to exit code $status', ({ args, status, stdout }) => {
  const options = { cwd: installed.consumer, env: {}, encoding: 'utf8', timeout: processTimeoutMs } as const;
  const result = spawnSync(process.execPath, [installed.entry, ...args], options);
  expect(result).toMatchObject({ status, stdout });
});

test('an MCP client connects, reads the identity and disconnects', async () => {
  const client = new Client({ name: 'sentinel-test', version: '1.0.0' });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [installed.entry],
    cwd: installed.consumer,
    env: {},
    stderr: 'ignore',
  });
  await client.connect(transport);
  onTestFinished(() => client.close());

  expect(client.getServerVersion()).toMatchObject({ name: manifest.name, version: manifest.version });
  await client.ping();
});

test('default stdio, help and version do not open configured HTTP listeners or storage', async () => {
  const { env, ports } = await startProvider();
  const path = env.SENTINEL_MCP_DATABASE_PATH;
  const { child, finish } = await startServer(env);
  await httpPorts(ports.mcp, ports.health);
  expect(existsSync(path)).toBe(false);
  child.stdin.end();
  expect(await finish()).toMatchObject(cleanStop);

  const result = spawnSync(process.execPath, [installed.entry, '--http', '--help'], {
    cwd: installed.consumer,
    env,
    encoding: 'utf8',
    timeout: processTimeoutMs,
  });
  expect(result).toMatchObject({ status: 0, stderr: '' });
  expect(result.stdout).toContain('Usage: sentinel-mcp');
  expect(result.stdout).toContain('SENTINEL_MCP_DATABASE_PATH');
  const version = spawnSync(process.execPath, [installed.entry, '--http', '--version'], {
    cwd: installed.consumer,
    env,
    encoding: 'utf8',
    timeout: processTimeoutMs,
  });
  expect(version).toMatchObject({ status: 0, stdout: `${manifest.version}\n`, stderr: '' });
  await httpPorts(ports.mcp, ports.health);
  expect(existsSync(path)).toBe(false);
});

async function startHttp(env: NodeJS.ProcessEnv, ports: { mcp: number; health: number }) {
  const child = spawn(process.execPath, [installed.entry, '--http'], { cwd: installed.consumer, env });
  const closed = once(child, 'close');
  const stdout = text(child.stdout);
  const stderr = text(child.stderr);
  const lines = createInterface({ input: child.stderr });
  onTestFinished(async () => {
    lines.close();
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    await closed;
    await httpPorts(ports.mcp, ports.health);
  });
  const started = Promise.withResolvers<boolean>();
  const stopping = Promise.withResolvers<boolean>();
  lines.on('line', (line) => {
    if (line.includes('"event":"server.started"')) started.resolve(true);
    if (line.includes('"event":"server.stopping"')) stopping.resolve(true);
  });
  const watchdog = AbortSignal.timeout(processTimeoutMs);
  const finish = () => Promise.race([closed, once(child, 'close', { signal: watchdog })]);
  const observe = (event: Promise<boolean>) => Promise.race([event, finish().then(() => false)]);
  expect(await observe(started.promise)).toBe(true);
  return { child, stdout, stderr, finish, stopping: () => observe(stopping.promise) };
}

function refusedHttp(
  env: NodeJS.ProcessEnv,
  reason: 'invalid_configuration' | 'storage_busy' | 'storage_unusable',
  marker: string,
) {
  const result = spawnSync(process.execPath, [installed.entry, '--http'], {
    cwd: installed.consumer,
    env,
    encoding: 'utf8',
    timeout: processTimeoutMs,
  });
  expect([result.status, result.signal, result.stdout === '']).toEqual([1, null, true]);
  expect(result.stderr.includes(marker)).toBe(false);
  const diagnostic: unknown = JSON.parse(result.stderr);
  if (reason === 'invalid_configuration') {
    expect(diagnostic).toMatchObject({
      event: 'cli.configuration.rejected',
      field: 'SENTINEL_MCP_DATABASE_PATH',
      code: reason,
    });
  } else {
    expect(diagnostic).toMatchObject({ event: 'cli.failed', reason });
  }
}

test('packaged HTTP rejects missing and unusable database selections without listening', async () => {
  const { env, ports } = await startProvider();
  const marker = basename(env.SENTINEL_MCP_DATABASE_PATH);
  const path = join(dirname(env.SENTINEL_MCP_DATABASE_PATH), 'missing-directory', marker);
  refusedHttp({ ...env, SENTINEL_MCP_DATABASE_PATH: undefined }, 'invalid_configuration', marker);
  refusedHttp({ ...env, SENTINEL_MCP_DATABASE_PATH: path }, 'storage_unusable', marker);
  expect(existsSync(path)).toBe(false);
  writeFileSync(env.SENTINEL_MCP_DATABASE_PATH, 'synthetic damaged database', { mode: 0o600 });
  refusedHttp(env, 'storage_unusable', marker);
  await httpPorts(ports.mcp, ports.health);
});

test.skipIf(process.platform === 'win32')(
  'packaged HTTP refuses exposed files and linked side files',
  async () => {
    const { env, ports } = await startProvider();
    const path = env.SENTINEL_MCP_DATABASE_PATH;
    const marker = basename(path);
    writeFileSync(path, '', { mode: 0o600 });
    chmodSync(path, 0o644);
    refusedHttp(env, 'storage_unusable', marker);
    chmodSync(path, 0o600);
    const directory = dirname(path);
    chmodSync(directory, 0o755);
    try {
      refusedHttp(env, 'storage_unusable', marker);
    } finally {
      chmodSync(directory, 0o700);
    }
    symlinkSync(path, `${path}-wal`);
    refusedHttp(env, 'storage_unusable', marker);
    expect(statSync(path, { throwIfNoEntry: false })?.size).toBe(0);
    await httpPorts(ports.mcp, ports.health);
  },
);

test.skipIf(process.platform === 'win32')(
  'packaged HTTP refuses a replaceable database directory',
  async () => {
    const { env, ports } = await startProvider();
    const marker = basename(env.SENTINEL_MCP_DATABASE_PATH);
    const parent = join(dirname(env.SENTINEL_MCP_DATABASE_PATH), 'shared');
    const privateDirectory = join(parent, 'private');
    mkdirSync(privateDirectory, { mode: 0o700, recursive: true });
    chmodSync(parent, 0o777);
    const path = join(privateDirectory, marker);
    try {
      refusedHttp({ ...env, SENTINEL_MCP_DATABASE_PATH: path }, 'storage_unusable', marker);
      expect(existsSync(path)).toBe(false);
      await httpPorts(ports.mcp, ports.health);
    } finally {
      chmodSync(parent, 0o700);
    }
    const alias = join(dirname(parent), 'alias');
    symlinkSync(privateDirectory, alias, 'dir');
    refusedHttp({ ...env, SENTINEL_MCP_DATABASE_PATH: join(alias, marker) }, 'storage_unusable', marker);
    const ambiguous = `${alias}${sep}..${sep}${marker}`;
    refusedHttp({ ...env, SENTINEL_MCP_DATABASE_PATH: ambiguous }, 'storage_unusable', marker);
    expect(existsSync(path)).toBe(false);
    expect(existsSync(env.SENTINEL_MCP_DATABASE_PATH)).toBe(false);
  },
);

test('only one installed HTTP process owns the selected store until it stops', async () => {
  const owner = await startProvider();
  const challenger = await startProvider();
  const path = owner.env.SENTINEL_MCP_DATABASE_PATH;
  const env = { ...challenger.env, SENTINEL_MCP_DATABASE_PATH: path };
  const marker = basename(path);
  const running = await startHttp(owner.env, owner.ports);
  expect((await exchange(owner.ports.health, { path: '/healthz' })).status).toBe(200);
  expect((await exchange(owner.ports.health, { path: '/readyz' })).status).toBe(200);
  const privateFiles =
    process.platform === 'win32' ||
    [path, `${path}-wal`].every((file) => {
      const info = statSync(file, { throwIfNoEntry: false });
      return info !== undefined && (info.mode & 0o777) === 0o600;
    });
  expect(privateFiles).toBe(true);
  refusedHttp(env, 'storage_busy', marker);
  await httpPorts(challenger.ports.mcp, challenger.ports.health);
  expect((await exchange(owner.ports.health, { path: '/readyz' })).status).toBe(200);

  expect(running.child.kill('SIGTERM')).toBe(true);
  const exit: unknown[] = await running.finish();
  const [code, signal] = exit;
  expect(process.platform === 'win32' || (code === 0 && signal === null)).toBe(true);
  expect(await running.stdout).toBe('');
  expect((await running.stderr).includes(marker)).toBe(false);
  const reopened = await startHttp(env, challenger.ports);
  expect((await exchange(challenger.ports.health, { path: '/readyz' })).status).toBe(200);
  expect(reopened.child.kill('SIGTERM')).toBe(true);
  await reopened.finish();
});

test('a configured owner discovers the offline-installed HTTP package on the modern revision', async () => {
  const { env, ports, sign } = await startProvider();
  const { child, stdout, stderr, finish } = await startHttp(env, ports);
  expect((await exchange(ports.health, { path: '/readyz' })).status).toBe(200);
  const token = await sign();
  const response = await discover(ports.mcp, token);
  expect(response.status).toBe(200);
  expect(response.body.includes(token)).toBe(false);
  expect(response.headers['mcp-session-id'] === undefined).toBe(true);
  expect(readJsonRpc(response.body)).toMatchObject({
    jsonrpc: '2.0',
    id: 0,
    result: {
      supportedVersions: ['2026-07-28'],
      capabilities: { events: {}, extensions: { 'io.modelcontextprotocol/events': {} } },
      _meta: { 'io.modelcontextprotocol/serverInfo': { name: manifest.name, version: manifest.version } },
    },
  });
  const listing = await mcpRequest(ports.mcp, 'events/list', token);
  expect(listing.status).toBe(200);
  expect(readJsonRpc(listing.body)).toEqual({
    jsonrpc: '2.0',
    id: 1,
    result: {
      _meta: {
        'io.modelcontextprotocol/serverInfo': {
          name: manifest.name,
          title: 'Sentinel MCP',
          version: manifest.version,
        },
      },
      resultType: 'complete',
      events: [
        {
          name: 'server.test',
          delivery: ['webhook'],
          inputSchema: { type: 'object', additionalProperties: false, properties: {} },
          payloadSchema: {
            type: 'object',
            additionalProperties: false,
            properties: { summary: { type: 'string' } },
            required: ['summary'],
          },
        },
      ],
    },
  });
  const legacy = await mcpRequest(ports.mcp, 'events/list', token, {}, { revision: '2025-06-18' });
  expect(legacy.status).toBe(400);
  expect(readJsonRpc(legacy.body)).toMatchObject({ error: { code: -32022 } });

  child.kill('SIGTERM');
  const exit: unknown[] = await finish();
  const [code, signal] = exit;
  // Windows terminates the child instead of delivering SIGTERM.
  expect(process.platform === 'win32' || (code === 0 && signal === null)).toBe(true);
  expect((await stdout) === '').toBe(true);
  const diagnostics = await stderr;
  expect(
    [token, env.SENTINEL_MCP_HTTP_OWNER_SUBJECT, env.SENTINEL_MCP_HTTP_JWKS_URL].some((value) =>
      diagnostics.includes(value),
    ),
  ).toBe(false);
});

const syntheticDestination = 'https://challenge.invalid/synthetic-webhook';
const syntheticSecret = `whsec_${btoa('a'.repeat(24))}`;
const subscribeParams = {
  name: 'server.test',
  arguments: {},
  delivery: { mode: 'webhook', url: syntheticDestination, secret: syntheticSecret },
};
const unsubscribeParams = { name: 'server.test', arguments: {}, delivery: { url: syntheticDestination } };
const serverTest = { name: 'server_test', arguments: {} };
const protectedRequests = [
  { method: 'events/list', params: {} },
  { method: 'events/subscribe', params: subscribeParams },
  { method: 'events/unsubscribe', params: unsubscribeParams },
  { method: 'tools/list', params: {} },
  { method: 'tools/call', params: serverTest },
];

function mcpRequest(
  port: number,
  method: string,
  token: string | undefined,
  params: object = {},
  options: { readonly delivery?: 'continue'; readonly revision?: string; readonly metadata?: object } = {},
) {
  const metadata = {
    ...discoverRequest.params._meta,
    ...(options.revision !== undefined && { 'io.modelcontextprotocol/protocolVersion': options.revision }),
    ...options.metadata,
  };
  const request = { ...discoverRequest, method, id: 1, params: { _meta: metadata, ...params } };

  return discover(port, token, {
    headers: {
      'mcp-method': method,
      ...('name' in params && typeof params.name === 'string' && { 'mcp-name': params.name }),
      ...(options.revision !== undefined && { 'mcp-protocol-version': options.revision }),
    },
    body: JSON.stringify(request),
    ...(options.delivery !== undefined && { delivery: options.delivery }),
  });
}

function recordedEventId(body: string): string {
  const response = readJsonRpc(body);
  const result = response && typeof response === 'object' && 'result' in response ? response.result : null;
  if (
    !result ||
    typeof result !== 'object' ||
    !('structuredContent' in result) ||
    ('isError' in result && result.isError === true)
  ) {
    throw new Error('Expected a complete test Event result');
  }
  const { structuredContent: output } = result;
  if (!output || typeof output !== 'object') throw new Error('Expected structured test Event output');
  const keys = Object.keys(output);
  if (
    keys.length !== 1 ||
    !('eventId' in output) ||
    typeof output.eventId !== 'string' ||
    output.eventId === ''
  ) {
    throw new Error('Expected only the recorded Event ID as structured success');
  }
  return output.eventId;
}

test('the offline-installed owner can discover and record a test Event without subscribers', async () => {
  const { env, ports, sign } = await startProvider();
  const { child, stdout, stderr, finish } = await startHttp(env, ports);
  const token = await sign();
  const listing = await mcpRequest(ports.mcp, 'tools/list', token);
  expect(listing.status).toBe(200);
  expect(readJsonRpc(listing.body)).toMatchObject({
    result: {
      tools: [
        {
          name: 'server_test',
          description: 'Record a test Event.',
          inputSchema: { type: 'object', additionalProperties: false, properties: {} },
          outputSchema: {
            type: 'object',
            additionalProperties: false,
            properties: { eventId: { type: 'string' } },
            required: ['eventId'],
          },
        },
      ],
    },
  });
  const marker = 'synthetic-tool-field';
  const malformedCalls = [
    { ...serverTest, arguments: { [marker]: 1 } },
    { ...serverTest, arguments: { ['__proto__']: {} } },
    { ...serverTest, arguments: null },
    { ...serverTest, arguments: [] },
    { ...serverTest, arguments: false },
    { ...serverTest, [marker]: 1 },
    { ...serverTest, inputResponses: {} },
    { ...serverTest, requestState: marker },
  ];
  for (const params of malformedCalls) {
    const refused = await mcpRequest(ports.mcp, 'tools/call', token, params);
    const invalidParams = { jsonrpc: '2.0', id: 1, error: { code: -32602, message: 'MCP request rejected' } };
    expect(refused.body.includes(marker)).toBe(false);
    expect(readJsonRpc(refused.body)).toEqual(invalidParams);
  }
  const legacy = await mcpRequest(ports.mcp, 'tools/call', token, serverTest, { revision: '2025-06-18' });
  expect(legacy.status).toBe(400);
  expect(readJsonRpc(legacy.body)).toMatchObject({ error: { code: -32022 } });
  const response = await mcpRequest(ports.mcp, 'tools/call', token, serverTest);
  expect(response.status).toBe(200);
  const eventId = recordedEventId(response.body);
  expect(child.kill('SIGTERM')).toBe(true);
  await finish();
  expect(await stdout).toBe('');
  const diagnostics = await stderr;
  expect([token, marker].some((value) => diagnostics.includes(value))).toBe(false);

  using database = new DatabaseSync(env.SENTINEL_MCP_DATABASE_PATH, { readOnly: true });
  const events = database.prepare('SELECT event_id, name FROM events').all();
  expect(events.length).toBe(1);
  expect(events[0]?.event_id === eventId).toBe(true);
  expect(events[0]?.name).toBe('server.test');
  expect(database.prepare('SELECT count(*) AS total FROM first_attempts').get()?.total).toBe(0);
});

test('packaged HTTP distinguishes malformed Events input from a closed callback destination', async () => {
  const { env, ports, sign } = await startProvider();
  const { child, stdout, stderr, finish } = await startHttp(env, ports);
  const token = await sign();
  const extra = 'synthetic-unknown-field';
  const cases = [
    { params: {}, label: 'missing subscription data' },
    { params: { ...subscribeParams, [extra]: 1 }, label: 'unknown operation field' },
    { params: { ...subscribeParams, arguments: null }, label: 'null arguments' },
    { params: { ...subscribeParams, arguments: [] }, label: 'array arguments' },
    { params: { ...subscribeParams, arguments: { watcherId: extra } }, label: 'filter arguments' },
    { params: { ...subscribeParams, arguments: { ['__proto__']: {} } }, label: 'unknown prototype key' },
    { params: { ...subscribeParams, cursor: 'synthetic-replay-cursor' }, label: 'replay cursor' },
    { params: { ...subscribeParams, maxAgeMs: 0 }, label: 'replay age' },
    { params: { ...subscribeParams, ttlMs: false }, label: 'boolean TTL' },
    { params: { ...subscribeParams, inputResponses: {} }, label: 'unneeded request state' },
    { params: { ...subscribeParams, delivery: { mode: 'webhook', url: '' } }, label: 'missing secret' },
    {
      params: { ...subscribeParams, delivery: { ...subscribeParams.delivery, url: null } },
      label: 'null URL',
    },
    {
      params: { ...subscribeParams, delivery: { ...subscribeParams.delivery, [extra]: 0 } },
      label: 'unknown delivery field',
    },
    { params: { ...subscribeParams, delivery: { mode: 'poll' } }, label: 'poll delivery' },
  ];
  const invalidParams = { jsonrpc: '2.0', id: 1, error: { code: -32602, message: 'MCP request rejected' } };
  for (const { params, label } of cases) {
    const response = await mcpRequest(ports.mcp, 'events/subscribe', token, params);
    expect({ label, response: readJsonRpc(response.body) }).toEqual({ label, response: invalidParams });
  }
  const unknownList = await mcpRequest(ports.mcp, 'events/list', token, { [extra]: 1 });
  const unknownTarget = await mcpRequest(ports.mcp, 'events/unsubscribe', token, {
    ...unsubscribeParams,
    delivery: { ...unsubscribeParams.delivery, [extra]: null },
  });
  for (const { body } of [unknownList, unknownTarget]) {
    expect(readJsonRpc(body)).toEqual(invalidParams);
  }
  const closed = await mcpRequest(ports.mcp, 'events/subscribe', token, subscribeParams);
  const ended = await mcpRequest(ports.mcp, 'events/unsubscribe', token, unsubscribeParams);
  const absentArguments = await mcpRequest(ports.mcp, 'events/subscribe', token, {
    name: subscribeParams.name,
    delivery: subscribeParams.delivery,
    ttlMs: null,
  });
  for (const { body } of [closed, ended, absentArguments]) {
    expect(readJsonRpc(body)).toEqual({
      jsonrpc: '2.0',
      id: 1,
      error: { code: -32024, message: 'MCP request rejected' },
    });
  }
  for (const method of ['events/poll', 'events/stream']) {
    const disabled = await mcpRequest(ports.mcp, method, token, { name: 'server.test' });
    expect(disabled.headers['content-type']).toBe('application/json');
    expect(readJsonRpc(disabled.body)).toMatchObject({ error: { code: -32601 } });
  }

  expect(child.kill('SIGTERM')).toBe(true);
  await finish();
  expect(await stdout).toBe('');
  const diagnostics = await stderr;
  expect(
    [extra, syntheticDestination, syntheticSecret, token].some((value) => diagnostics.includes(value)),
  ).toBe(false);
});

test('packaged Events accepts explicit no-replay and string transport metadata without widening the DTO', async () => {
  const { env, ports, sign } = await startProvider();
  const { child, stderr, finish } = await startHttp(env, ports);
  const token = await sign();
  const marker = 'synthetic-trace-detail';
  const metadata = {
    traceparent: `00-${'1'.repeat(32)}-${'2'.repeat(16)}-00`,
    tracestate: `fixture=${marker}`,
    baggage: `fixture=${marker}`,
  };
  const cases = [
    { label: 'null cursor', params: { ...subscribeParams, cursor: null }, code: -32024 },
    {
      label: 'largest safe TTL',
      params: { ...subscribeParams, ttlMs: Number.MAX_SAFE_INTEGER },
      code: -32024,
    },
    { label: 'unsafe TTL', params: { ...subscribeParams, ttlMs: Number.MAX_SAFE_INTEGER + 1 }, code: -32602 },
    { label: 'string trace metadata', params: subscribeParams, metadata, code: -32024 },
    { label: 'non-string traceparent', params: subscribeParams, metadata: { traceparent: 1 }, code: -32602 },
    { label: 'non-string tracestate', params: subscribeParams, metadata: { tracestate: {} }, code: -32602 },
    { label: 'non-string baggage', params: subscribeParams, metadata: { baggage: null }, code: -32602 },
    {
      label: 'trace key as an operation field',
      params: { ...subscribeParams, baggage: marker },
      code: -32602,
    },
    { label: 'unknown metadata', params: subscribeParams, metadata: { unknown: marker }, code: -32602 },
  ];
  for (const { label, params, metadata: trace, code } of cases) {
    const response = await mcpRequest(ports.mcp, 'events/subscribe', token, params, {
      ...(trace !== undefined && { metadata: trace }),
    });
    expect.soft({ label, response: readJsonRpc(response.body) }).toEqual({
      label,
      response: { jsonrpc: '2.0', id: 1, error: { code, message: 'MCP request rejected' } },
    });
  }
  const listed = await mcpRequest(ports.mcp, 'events/list', token, {}, { metadata });
  expect.soft(readJsonRpc(listed.body)).toMatchObject({ result: { events: [{ name: 'server.test' }] } });
  expect(listed.body.includes(marker)).toBe(false);
  const ended = await mcpRequest(ports.mcp, 'events/unsubscribe', token, unsubscribeParams, { metadata });
  expect(readJsonRpc(ended.body)).toEqual({
    jsonrpc: '2.0',
    id: 1,
    error: { code: -32024, message: 'MCP request rejected' },
  });
  expect(child.kill('SIGTERM')).toBe(true);
  await finish();
  expect((await stderr).includes(marker)).toBe(false);
});

test('the offline-installed owner gate denies Events and tools before reading the body or recording', async () => {
  const { env, ports, sign } = await startProvider();
  const { child, finish } = await startHttp(env, ports);
  const credentials = [
    { token: undefined, status: 401 },
    { token: await sign({ sub: 'synthetic-foreign-owner' }), status: 401 },
    { token: await sign({ exp: 1 }), status: 401 },
    { token: await sign({ scope: 'synthetic-foreign-scope' }), status: 403 },
  ];
  for (const { method, params } of protectedRequests) {
    for (const { token, status } of credentials) {
      const response = await mcpRequest(ports.mcp, method, token, params, { delivery: 'continue' });
      expect(response).toMatchObject({ status, informational: [], body: '' });
    }
  }
  expect(child.kill('SIGTERM')).toBe(true);
  await finish();
  using database = new DatabaseSync(env.SENTINEL_MCP_DATABASE_PATH, { readOnly: true });
  expect(database.prepare('SELECT count(*) AS total FROM events').get()?.total).toBe(0);
});

// Windows terminates the child instead of delivering the graceful SIGTERM stop request.
test.skipIf(process.platform === 'win32')(
  'revocation protects installed Events and tools while allowing proven later issuance and public metadata',
  async () => {
    const { env, ports, sign } = await startProvider();
    const cutoff = 1_577_836_800;
    const earlier = await sign({ iat: cutoff - 1 });
    const sameSecond = await sign({ iat: cutoff + 0.9 });
    const missingIssuance = await sign();
    const invalidIssuance = await sign({ iat: String(cutoff + 1) } as unknown as JWTPayload);
    const before = await startHttp(env, ports);
    expect((await mcpRequest(ports.mcp, 'events/list', earlier)).status).toBe(200);
    expect((await mcpRequest(ports.mcp, 'events/list', missingIssuance)).status).toBe(200);
    const metadata = { path: '/.well-known/oauth-protected-resource/mcp' };
    const beforeMetadata = await exchange(ports.mcp, metadata);
    expect(beforeMetadata.status).toBe(200);
    expect(before.child.kill('SIGTERM')).toBe(true);
    expect(await before.finish()).toEqual([0, null]);

    // Sample a past, fixed cutoff in the stopped-core test process, without waiting for a clock tick.
    const clock = `data:text/javascript,Date.now=()=>${String(cutoff * 1000 + 500)}`;
    const stopped = spawnSync(process.execPath, ['--import', clock, installed.entry, 'revoke-access'], {
      cwd: installed.consumer,
      env: { SENTINEL_MCP_DATABASE_PATH: env.SENTINEL_MCP_DATABASE_PATH },
      encoding: 'utf8',
      timeout: processTimeoutMs,
    });
    expect([stopped.status, stopped.signal, stopped.stdout === '']).toEqual([0, null, true]);
    expect(JSON.parse(stopped.stderr) as unknown).toMatchObject({ event: 'cli.revocation.committed' });

    const after = await startHttp(env, ports);
    for (const { method, params } of protectedRequests) {
      for (const token of [earlier, sameSecond, missingIssuance, invalidIssuance]) {
        const response = await mcpRequest(ports.mcp, method, token, params, { delivery: 'continue' });
        expect(response).toMatchObject({ status: 401, informational: [], body: '' });
      }
    }
    const later = await sign({ iat: cutoff + 1 });
    const discovery = await discover(ports.mcp, later);
    expect(discovery.status).toBe(200);
    expect(readJsonRpc(discovery.body)).toMatchObject({ result: { capabilities: { events: {} } } });
    const list = await mcpRequest(ports.mcp, 'events/list', later);
    expect(list.status).toBe(200);
    expect(readJsonRpc(list.body)).toMatchObject({ result: { events: [{ name: 'server.test' }] } });
    const recorded = await mcpRequest(ports.mcp, 'tools/call', later, serverTest);
    expect(recorded.status).toBe(200);
    const eventId = recordedEventId(recorded.body);
    const afterMetadata = await exchange(ports.mcp, metadata);
    expect(afterMetadata.status).toBe(200);
    expect(afterMetadata.body === beforeMetadata.body).toBe(true);
    expect(after.child.kill('SIGTERM')).toBe(true);
    expect(await after.finish()).toEqual([0, null]);
    using database = new DatabaseSync(env.SENTINEL_MCP_DATABASE_PATH, { readOnly: true });
    const events = database.prepare('SELECT event_id FROM events').all();
    expect(events.length).toBe(1);
    expect(events[0]?.event_id === eventId).toBe(true);
  },
);

// Windows terminates the child instead of delivering SIGTERM.
test.skipIf(process.platform === 'win32')(
  'a repeated SIGTERM does not interrupt an installed HTTP drain',
  async () => {
    const release = Promise.withResolvers<void>();
    const { env, ports, sign, keysRequested } = await startProvider({ holdKeys: release.promise });
    const { child, stdout, stderr, finish, stopping } = await startHttp(env, ports);
    const token = await sign();
    const discovery = discover(ports.mcp, token);
    void discovery.catch(() => undefined);
    try {
      await Promise.race([
        keysRequested,
        discovery.then(() => {
          throw new Error('Discovery ended before reaching the held verification request');
        }),
      ]);
      expect(child.kill('SIGTERM')).toBe(true);
      expect(await stopping()).toBe(true);
      expect(child.kill('SIGTERM')).toBe(true);
      const health = await exchange(ports.health, { path: '/healthz' }).then(
        ({ status }) => status,
        () => undefined,
      );
      expect(health).toBe(200);
      expect((await exchange(ports.health, { path: '/readyz' })).status).toBe(503);
      const nextPorts = await httpPorts();
      refusedHttp(
        {
          ...env,
          SENTINEL_MCP_HTTP_PORT: String(nextPorts.mcp),
          SENTINEL_MCP_HEALTH_PORT: String(nextPorts.health),
        },
        'storage_busy',
        basename(env.SENTINEL_MCP_DATABASE_PATH),
      );
      release.resolve();
      const response = await discovery;
      expect(response.status).toBe(200);
      expect(readJsonRpc(response.body)).toMatchObject({
        result: { _meta: { 'io.modelcontextprotocol/serverInfo': { name: manifest.name } } },
      });
      expect(await finish()).toEqual([0, null]);
      expect(await stdout).toBe('');
      const diagnostics = await stderr;
      expect(diagnostics.match(/"event":"[a-z.]+"/gu)).toEqual([
        '"event":"server.started"',
        '"event":"server.stopping"',
        '"event":"server.stopped"',
      ]);
      expect(diagnostics.includes(token)).toBe(false);
    } finally {
      release.resolve();
    }
  },
);

test('the end of input alone stops the process and leaves only protocol messages on stdout', async () => {
  const { child, finish } = await startServer();
  child.stdin.end();
  expect(await finish()).toMatchObject(cleanStop);
});

// Windows terminates the process instead of delivering the signal.
test.skipIf(process.platform === 'win32').each(['SIGINT', 'SIGTERM'] as const)(
  '%s stops the process while the client keeps the input open',
  async (signal) => {
    const { child, finish } = await startServer();
    child.kill(signal);
    expect(await finish()).toMatchObject(cleanStop);
  },
);

test('a leaked resource cannot keep the process alive and is reported by the exit code', () => {
  const leak = 'data:text/javascript,setInterval(() => undefined, 1000000)';
  const options = {
    cwd: installed.consumer,
    env: {},
    input: '',
    encoding: 'utf8',
    timeout: processTimeoutMs,
  } as const;
  const result = spawnSync(process.execPath, ['--import', leak, installed.entry], options);
  expect(result).toMatchObject({ status: 1, signal: null, stdout: '' });
});

function startStdioChild(env: NodeJS.ProcessEnv) {
  const cleanupTimeoutMs = 3000;
  const child = spawn(process.execPath, [installed.entry], { cwd: installed.consumer, env });
  const failure = new AbortController();
  const repliesEnded = new AbortController();
  const fail = () => failure.abort(new Error('Installed stdio command I/O failed'));
  const endReplies = () => repliesEnded.abort(new Error('Installed stdio output closed before a reply'));
  child.on('error', fail);
  child.stdin.on('error', fail);
  child.stdout.on('error', fail);
  child.stderr.on('error', fail);
  const closed = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) => {
    child.once('close', (code, signal) => {
      resolve({ code, signal });
      endReplies();
    });
  });
  const waitForClose = async (signal: AbortSignal) => {
    signal.throwIfAborted();
    const listening = new AbortController();
    try {
      return await Promise.race([
        closed,
        once(signal, 'abort', { signal: listening.signal }).then(() => {
          throw new Error('Installed stdio close wait ended', { cause: signal.reason as unknown });
        }),
      ]);
    } finally {
      listening.abort();
    }
  };
  onTestFinished(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    await waitForClose(AbortSignal.timeout(cleanupTimeoutMs));
  });

  const running = AbortSignal.any([AbortSignal.timeout(processTimeoutMs), failure.signal]);
  const replying = AbortSignal.any([running, repliesEnded.signal]);
  const send = async (lines: Interface, request: object) => {
    const message = `${JSON.stringify(request)}\n`;
    replying.throwIfAborted();
    const response = once(lines, 'line', { signal: replying });
    try {
      child.stdin.write(message);
    } catch {
      fail();
    }
    await response;
  };
  return { child, endReplies, fail, send, waitForExit: () => waitForClose(running) };
}

test('the installed command rejects an invalid setting without repeating its value', () => {
  const marker = 'synthetic-secret';
  const result = spawnSync(process.execPath, [installed.entry], {
    cwd: installed.consumer,
    env: { SENTINEL_MCP_LOG_LEVEL: marker },
    encoding: 'utf8',
    timeout: processTimeoutMs,
    killSignal: 'SIGKILL',
  });

  expect(result.status).toBe(1);
  expect(result.signal).toBeNull();
  expect(result.stdout).toBe('');
  expect(result.stderr.includes(marker)).toBe(false);
  expect(JSON.parse(result.stderr) as unknown).toMatchObject({
    level: 'error',
    component: 'cli',
    event: 'cli.configuration.rejected',
    field: 'SENTINEL_MCP_LOG_LEVEL',
    code: 'invalid_configuration',
  });
});

test('modern installed stdio keeps an empty Events registry and has no tools', async () => {
  const listRequest = { ...discoverRequest, id: 1, method: 'events/list' };
  const listTools = { ...discoverRequest, id: 2, method: 'tools/list' };
  const { child, finish } = await startServer({}, [discoverRequest, listRequest, listTools]);
  child.stdin.end();

  const { messages } = await finish();
  expect(messages).toMatchObject([
    {
      jsonrpc: '2.0',
      id: discoverRequest.id,
      result: {
        supportedVersions: [discoverRequest.params._meta['io.modelcontextprotocol/protocolVersion']],
        capabilities: { events: {}, extensions: { 'io.modelcontextprotocol/events': {} } },
        _meta: {
          'io.modelcontextprotocol/serverInfo': { name: manifest.name, version: manifest.version },
        },
      },
    },
    { jsonrpc: '2.0', id: listRequest.id, result: { events: [] } },
    { jsonrpc: '2.0', id: listTools.id, error: { code: -32601 } },
  ]);
});
