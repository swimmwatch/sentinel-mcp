import { PassThrough } from 'node:stream';
import { text } from 'node:stream/consumers';
import { expect, onTestFinished, test } from 'vitest';
import { runCommand } from '@/command/run-command.js';
import { readHttpConfiguration } from '@/configuration/read.js';
import type { Log } from '@/diagnostics/logger.js';
import type { RecordTestEventResult } from '@/events/record-test-event.js';
import { serveHttp } from '@/mcp/http/run-http.js';
import {
  allowedOrigin,
  discover,
  exchange,
  httpPorts,
  keyServiceMarker,
  readJsonRpc,
  startProvider,
} from '@tests/helpers/http-provider.js';
import { discoverRequest, initializeRequest } from '@tests/helpers/protocol.js';
import manifest from '../../package.json' with { type: 'json' };

const challenge =
  'Bearer resource_metadata="https://sentinel.example.test/.well-known/oauth-protected-resource/mcp"';
const mib = 1_048_576;

async function start(env: NodeJS.ProcessEnv, { mcp, health }: { mcp: number; health: number }) {
  const stdin = new PassThrough();
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  const output = Promise.all([text(stdout), text(stderr)]);
  const started = Promise.withResolvers<void>();
  const stop = new AbortController();
  stderr.setEncoding('utf8').on('data', (chunk: string) => {
    if (chunk.includes('"event":"server.started"')) started.resolve();
  });
  const result = runCommand({
    args: ['--http'],
    env,
    signal: stop.signal,
    stdin: stdin as unknown as NodeJS.ReadStream,
    stdout,
    stderr,
  }).then(async (code) => {
    stdin.end();
    stdout.end();
    stderr.end();
    const [protocol, diagnostics] = await output;
    return { code, protocol, diagnostics };
  });
  const finish = async () => {
    stop.abort();
    return result;
  };
  onTestFinished(async () => {
    const { code, protocol } = await finish();
    await httpPorts(mcp, health);
    expect(code).toBe(0);
    expect(protocol === '').toBe(true);
  });
  const code = await Promise.race([started.promise, result.then((finished) => finished.code)]);
  if (typeof code === 'number') throw new Error(`HTTP mode exited before startup: ${String(code)}`);
  return finish;
}

test('the configured owner can discover a stateless modern Sentinel endpoint', async () => {
  const { env, ports, sign } = await startProvider();
  await start(env, ports);
  const token = await sign();
  const response = await discover(ports.mcp, token);

  expect(response.status).toBe(200);
  expect(response.body.includes(token)).toBe(false);
  expect(response.body.includes(env.SENTINEL_MCP_HTTP_OWNER_SUBJECT)).toBe(false);
  expect(response.headers['mcp-session-id'] === undefined).toBe(true);
  expect(readJsonRpc(response.body)).toMatchObject({
    jsonrpc: '2.0',
    id: 0,
    result: {
      supportedVersions: ['2026-07-28'],
      _meta: {
        'io.modelcontextprotocol/serverInfo': { name: manifest.name, version: manifest.version },
      },
    },
  });
});

test('recording refusals return safe outcomes without an Event ID', async () => {
  const { env, ports, sign } = await startProvider();
  const stop = new AbortController();
  const started = Promise.withResolvers<void>();
  const marker = 'synthetic-recording-diagnostic';
  const diagnostics: Parameters<Log>[] = [];
  type Refusal = Exclude<RecordTestEventResult['kind'], 'ok'>;
  const cases: readonly (readonly [Refusal | 'exception', string])[] = [
    ['rate-limited', 'Test Event rate limit reached.'],
    ['cancelled', 'Test Event recording was cancelled.'],
    ['not_committed', 'Test Event was not recorded.'],
    ['unknown', 'Test Event recording could not be confirmed.'],
    ['unavailable', 'Test Event storage is unavailable.'],
    ['operational-failure', 'Test Event recording failed.'],
    ['exception', 'Test Event recording failed.'],
  ];
  let outcome: Refusal | 'exception' = 'rate-limited';
  let calls = 0;
  let exceptionDiagnostics: Parameters<Log>[] = [];
  const unexpected = () => {
    throw new Error('The test tool must not use the webhook store adapter');
  };
  const serving = serveHttp({
    configuration: readHttpConfiguration(env),
    signal: stop.signal,
    log(...entry) {
      diagnostics.push(entry);
      if (entry[2] === 'server.started') started.resolve();
    },
    openStorage: () => ({
      close: () => undefined,
      isReady: () => true,
      readAccessCutoff: () => null,
      recorder: {
        record(signal) {
          expect(signal instanceof AbortSignal).toBe(true);
          calls += 1;
          if (outcome === 'exception') throw new Error(marker);
          return { kind: outcome };
        },
      },
      webhookStore: { get: unexpected, put: unexpected, delete: unexpected, listByName: unexpected },
    }),
  });
  try {
    await Promise.race([started.promise, serving]);
    const token = await sign();
    const method = 'tools/call';
    const name = 'server_test';
    const headers = { 'mcp-method': method, 'mcp-name': name };
    const body = JSON.stringify({ ...discoverRequest, method, params: { ...discoverRequest.params, name } });
    for (const [kind, message] of cases) {
      outcome = kind;
      const diagnosticStart = diagnostics.length;
      const response = await discover(ports.mcp, token, { headers, body });
      expect(response.status).toBe(200);
      expect(response.body.includes(marker)).toBe(false);
      const decoded = readJsonRpc(response.body);
      expect(decoded).toMatchObject({
        result: { isError: true, content: [{ type: 'text', text: message }] },
      });
      expect(decoded).not.toHaveProperty('result.structuredContent');
      if (kind === 'exception') exceptionDiagnostics = diagnostics.slice(diagnosticStart);
    }
    expect(calls).toBe(cases.length);
  } finally {
    stop.abort();
    await serving;
    await httpPorts(ports.mcp, ports.health);
  }
  const failures = exceptionDiagnostics.filter((entry) => entry[2] === 'server.connection.error');
  expect(failures.length).toBe(1);
  const expected = ['error', 'http', 'server.connection.error', { type: 'mcp_request_failed' }];
  expect(JSON.stringify(failures[0]) === JSON.stringify(expected)).toBe(true);
  expect(JSON.stringify(diagnostics).includes(marker)).toBe(false);
});

test('one Bearer credential accepts a case-insensitive scheme and multiple separating spaces', async () => {
  const { env, ports, sign } = await startProvider();
  await start(env, ports);
  const token = await sign();
  const authorization = `bEaReR   ${token}`;
  const response = await discover(ports.mcp, undefined, { headers: { authorization } });
  expect(response.status).toBe(200);
  const repeated = await discover(ports.mcp, undefined, {
    headers: { Authorization: [authorization, authorization] },
    delivery: 'continue',
  });
  expect(repeated.status).toBe(401);
  expect(repeated.informational).toEqual([]);
});

test.each([
  { name: 'missing credential', kind: 'missing', status: 401 },
  { name: 'unusable bearer', kind: 'unusable', status: 401 },
  { name: 'different issuer', claims: { iss: 'https://synthetic-other-issuer.example.test/' }, status: 401 },
  {
    name: 'different audience',
    claims: { aud: 'https://synthetic-other-resource.example.test/mcp' },
    status: 401,
  },
  { name: 'different subject', claims: { sub: 'synthetic-other-subject' }, status: 401 },
  { name: 'insufficient scope', claims: { scope: 'sentinel:read-other' }, status: 403 },
  { name: 'expired', claims: { exp: 1 }, status: 401 },
  { name: 'not yet valid', claims: { nbf: 4_102_444_800, exp: 4_102_448_400 }, status: 401 },
  { name: 'missing expiration', kind: 'missing-expiration', status: 401 },
  { name: 'invalid signature', kind: 'invalid-signature', status: 401 },
] as const)('refuses $name before the body is sent', async (entry) => {
  const { env, ports, sign } = await startProvider();
  const finish = await start(env, ports);
  const kind = 'kind' in entry ? entry.kind : undefined;
  const claims = 'claims' in entry ? entry.claims : undefined;
  const token =
    kind === 'missing' ? undefined : kind === 'unusable' ? 'synthetic-unusable' : await sign(claims, kind);
  const response = await discover(ports.mcp, token, { delivery: 'continue' });
  const result = await finish();
  const error = entry.status === 403 ? 'insufficient_scope' : 'invalid_token';
  const expected = token === undefined ? challenge : `${challenge}, error="${error}"`;

  expect(response.status).toBe(entry.status);
  expect(response.informational).toEqual([]);
  expect(response.headers['www-authenticate'] === expected).toBe(true);
  expect(response.body === '').toBe(true);
  const markers: readonly unknown[] = [token, ...Object.values<string | number>(claims ?? {})];
  expect(markers.some((marker) => typeof marker === 'string' && result.diagnostics.includes(marker))).toBe(
    false,
  );
});

test('verification service unavailability fails closed without disclosing its response', async () => {
  const { env, ports, sign } = await startProvider({ available: false });
  const finish = await start(env, ports);
  expect((await exchange(ports.health, { path: '/readyz' })).status).toBe(200);
  const token = await sign();
  const response = await discover(ports.mcp, token, { delivery: 'hold' });
  const { code, protocol, diagnostics } = await finish();

  expect(response.status).toBe(401);
  expect(response.headers['www-authenticate'] === `${challenge}, error="invalid_token"`).toBe(true);
  expect(response.body === '').toBe(true);
  expect(code).toBe(0);
  expect(protocol === '').toBe(true);
  expect(
    [token, env.SENTINEL_MCP_HTTP_JWKS_URL, keyServiceMarker].some((value) => diagnostics.includes(value)),
  ).toBe(false);
});

test('host and origin refusals precede body access even for the configured owner', async () => {
  const { env, ports, sign } = await startProvider();
  await start(env, ports);
  const token = await sign();
  for (const { headers, status } of [
    { headers: { host: 'foreign.example.test' }, status: 404 },
    { headers: { origin: 'https://foreign.example.test' }, status: 403 },
    { headers: { origin: 'https://app.example.test/not-an-origin' }, status: 403 },
  ]) {
    const response = await discover(ports.mcp, token, { headers, delivery: 'continue' });
    expect(response.status).toBe(status);
    expect(response.informational).toEqual([]);
    expect(response.headers['www-authenticate'] === undefined).toBe(true);
  }
  const allowed = await discover(ports.mcp, token, {
    headers: { origin: allowedOrigin },
    delivery: 'continue',
  });
  expect(allowed.status).toBe(200);
  expect(allowed.informational).toEqual([100]);
});

test('accepts a 1 MiB discovery body and returns 413 above it with or without a declared length', async () => {
  const { env, ports, sign } = await startProvider();
  await start(env, ports);
  const token = await sign();
  const json = JSON.stringify(discoverRequest);
  const exact = json.padEnd(mib, ' ');
  const excess = `${exact} `;

  const accepted = await discover(ports.mcp, token, { body: exact });
  expect(accepted.status).toBe(200);
  for (const delivery of ['continue', 'chunked'] as const) {
    const rejected = await discover(ports.mcp, token, { body: excess, delivery });
    expect(rejected.status).toBe(413);
    expect(rejected.informational).toEqual([]);
    expect(rejected.body.includes('io.modelcontextprotocol/serverInfo')).toBe(false);
  }
  for (const method of ['GET', 'HEAD']) {
    const rejected = await exchange(ports.mcp, {
      path: '/mcp',
      method,
      headers: { authorization: `Bearer ${token}`, 'content-length': mib + 1 },
      delivery: 'hold',
    });
    expect(rejected.status).toBe(413);
    expect(rejected.informational).toEqual([]);
  }
});

test.each(['GET', 'HEAD'])('bounds chunked %s bodies without enabling the method for MCP', async (method) => {
  const { env, ports, sign } = await startProvider();
  await start(env, ports);
  const token = await sign();
  const headers = { authorization: `Bearer ${token}`, 'transfer-encoding': 'chunked' };
  const body = ' '.repeat(mib);

  const unauthenticated = await exchange(ports.mcp, {
    path: '/mcp',
    method,
    body: '{}',
    delivery: 'continue',
  });
  expect(unauthenticated.status).toBe(401);
  expect(unauthenticated.informational).toEqual([]);
  const withinLimit = await exchange(ports.mcp, { path: '/mcp', method, headers, body, delivery: 'chunked' });
  expect(withinLimit.status).toBe(405);
  const excess = await exchange(ports.mcp, {
    path: '/mcp',
    method,
    headers,
    body: `${body} `,
    delivery: 'chunked',
  });
  expect(excess.status).toBe(413);
});

test('an ordinary disconnected request leaves the command able to serve and stop', async () => {
  const { env, ports, sign } = await startProvider();
  await start(env, ports);
  const token = await sign();
  const disconnected = await discover(ports.mcp, token, { delivery: 'disconnect' });
  expect(disconnected.informational).toEqual([100]);
  expect((await discover(ports.mcp, token)).status).toBe(200);
});

test('disconnecting during signing-key retrieval does not interrupt the next owner request', async () => {
  const release = Promise.withResolvers<void>();
  const { env, ports, sign, keysRequested, keyRequests } = await startProvider({ holdKeys: release.promise });
  const finish = await start(env, ports);
  const token = await sign();
  const client = new AbortController();
  const reason = new Error('Synthetic client closed');
  const cancelled = discover(ports.mcp, token, { delivery: 'continue', signal: client.signal }).then(
    () => false,
    (error: unknown) => error instanceof Error && error.cause === reason,
  );

  try {
    await Promise.race([
      keysRequested,
      cancelled.then(() => {
        throw new Error('Client ended before the key request reached the fixture');
      }),
    ]);
    client.abort(reason);
    expect(await cancelled).toBe(true);
    const next = discover(ports.mcp, token);
    release.resolve();
    expect((await next).status).toBe(200);
    expect(keyRequests()).toBe(1);
  } finally {
    client.abort();
    release.resolve();
  }
  expect((await finish()).code).toBe(0);
});

test('there is no older handshake bridge and SDK refusals do not echo private request input', async () => {
  const { env, ports, sign } = await startProvider();
  const finish = await start(env, ports);
  const token = await sign();
  const legacy = await discover(ports.mcp, token, {
    headers: { 'mcp-method': 'initialize', 'mcp-protocol-version': '2025-06-18' },
    body: JSON.stringify(initializeRequest),
  });
  expect(legacy.status).toBe(400);
  expect(legacy.body.includes(token)).toBe(false);
  expect(readJsonRpc(legacy.body)).toMatchObject({
    jsonrpc: '2.0',
    error: { code: -32022, data: { supported: ['2026-07-28'], requested: '2025-06-18' } },
  });

  const revisionMarker = '2024-01-01';
  const unknown = await discover(ports.mcp, token, {
    headers: { 'mcp-method': 'initialize', 'mcp-protocol-version': revisionMarker },
    body: JSON.stringify({
      ...initializeRequest,
      params: { ...initializeRequest.params, protocolVersion: revisionMarker },
    }),
  });
  expect(unknown.status).toBe(400);
  expect(unknown.body.includes(revisionMarker)).toBe(false);
  expect(readJsonRpc(unknown.body)).toMatchObject({
    error: { code: -32022, data: { requested: 'unknown' } },
  });

  const headerMarker = 'synthetic-request-header-marker';
  const bodyMarker = 'synthetic-request-body-marker';
  const refused = await discover(ports.mcp, token, {
    headers: { 'mcp-method': headerMarker },
    body: JSON.stringify({ ...discoverRequest, method: bodyMarker }),
  });
  const result = await finish();
  expect(refused.status).toBe(400);
  expect([token, headerMarker, bodyMarker].some((value) => refused.body.includes(value))).toBe(false);
  expect(
    result.diagnostics.includes(
      '"level":"warn","component":"http","event":"server.connection.error","type":"mcp_request_rejected"',
    ),
  ).toBe(true);
  expect(result.diagnostics.includes('"level":"error"')).toBe(false);
  expect(
    [token, headerMarker, bodyMarker, env.SENTINEL_MCP_HTTP_OWNER_SUBJECT].some((value) =>
      result.diagnostics.includes(value),
    ),
  ).toBe(false);
});
