import { once } from 'node:events';
import { type OutgoingHttpHeaders, request, type RequestOptions } from 'node:http';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { text } from 'node:stream/consumers';
import { expect, onTestFinished, test } from 'vitest';
import { runCommand } from '@/command/run-command.js';
import { discoverRequest } from '@tests/helpers/protocol.js';
import { temporaryWorkspace } from '@tests/helpers/workspace.js';

const loopback = '127.0.0.1';
const requestTimeoutMs = 3000;
const portReservationTimeoutMs = 3000;
const metadataPath = '/.well-known/oauth-protected-resource/mcp';
const allowedOrigin = 'https://app.example.test';

async function withPort<T>(use: (port: number) => T | Promise<T>, port = 0): Promise<T> {
  const server = createServer();
  const signal = AbortSignal.timeout(portReservationTimeoutMs);
  try {
    await once(server.listen(port, loopback), 'listening', { signal });
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Expected a TCP listener');
    return await use(address.port);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        const notRunning = error && 'code' in error && error.code === 'ERR_SERVER_NOT_RUNNING';
        if (error && !notRunning) reject(error);
        else resolve();
      });
    });
  }
}

async function start() {
  const { mcpPort, healthPort } = await withPort((mcpPort) =>
    withPort((healthPort) => ({ mcpPort, healthPort })),
  );
  const host = `localhost:${String(mcpPort)}`;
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
    env: {
      SENTINEL_MCP_HTTP_PORT: String(mcpPort),
      SENTINEL_MCP_HEALTH_PORT: String(healthPort),
      SENTINEL_MCP_HTTP_ALLOWED_HOSTS: host,
      SENTINEL_MCP_HTTP_ALLOWED_ORIGINS: allowedOrigin,
      SENTINEL_MCP_HTTP_RESOURCE: 'https://sentinel.example.test/mcp',
      SENTINEL_MCP_HTTP_ISSUER: 'https://issuer.example.test/',
      SENTINEL_MCP_HTTP_JWKS_URL: 'https://issuer.example.test/jwks',
      SENTINEL_MCP_HTTP_SCOPE: 'sentinel:read',
      SENTINEL_MCP_HTTP_OWNER_SUBJECT: 'synthetic-owner',
      SENTINEL_MCP_DATABASE_PATH: join(temporaryWorkspace(), 'synthetic-state.sqlite'),
    },
    signal: stop.signal,
    stdin: stdin as unknown as NodeJS.ReadStream,
    stdout,
    stderr,
  });
  onTestFinished(async () => {
    stop.abort();
    stdin.end();
    const code = await result;
    stdout.end();
    stderr.end();
    const [protocol, diagnostics] = await output;
    const confirmPortReleased = () => undefined;
    await withPort(confirmPortReleased, mcpPort);
    await withPort(confirmPortReleased, healthPort);
    expect({ code, protocol }).toEqual({ code: 0, protocol: '' });
    expect(diagnostics).not.toContain('forwarded.example.test');
    expect(diagnostics).not.toContain('foreign.example.test');
  });
  const exit = await Promise.race([started.promise, result]);
  if (typeof exit === 'number') throw new Error(`HTTP mode exited before startup: ${String(exit)}`);
  return { host, mcpPort, healthPort };
}

type ExchangeOptions = Pick<RequestOptions, 'method' | 'path' | 'setHost'> & {
  headers?: OutgoingHttpHeaders;
};

function send(port: number, options: ExchangeOptions, payload?: { json: string; withhold?: true }) {
  return new Promise<{
    status: number | undefined;
    body: string;
    contentType: string | undefined;
    challenge: string | undefined;
    informational: readonly number[];
  }>((resolve, reject) => {
    const headers = { ...options.headers };
    if (payload) headers['content-length'] = String(Buffer.byteLength(payload.json));
    const informational: number[] = [];
    const req = request(
      {
        host: loopback,
        port,
        agent: false,
        signal: AbortSignal.timeout(requestTimeoutMs),
        ...options,
        headers,
      },
      (response) => {
        text(response)
          .then((body) =>
            resolve({
              status: response.statusCode,
              contentType: response.headers['content-type'],
              challenge: response.headers['www-authenticate'],
              informational,
              body,
            }),
          )
          .finally(() => {
            req.destroy();
          })
          .catch(reject);
      },
    );
    req.once('error', reject);
    req.on('information', ({ statusCode }) => informational.push(statusCode));
    if (payload?.withhold) req.flushHeaders();
    else req.end(payload?.json);
  });
}

test('discovers the configured protected resource twice without credentials', async () => {
  const { host, mcpPort } = await start();
  for (const headers of [
    { host },
    {
      host,
      origin: allowedOrigin,
      forwarded: 'host=forwarded.example.test;proto=http',
      'x-forwarded-host': 'forwarded.example.test',
      'x-forwarded-proto': 'http',
    },
  ]) {
    const response = await send(mcpPort, { path: metadataPath, headers });
    expect(response.status).toBe(200);
    expect(response.contentType).toBe('application/json');
    expect(JSON.parse(response.body)).toEqual({
      resource: 'https://sentinel.example.test/mcp',
      authorization_servers: ['https://issuer.example.test/'],
      scopes_supported: ['sentinel:read'],
    });
  }
});

test('refuses token-free MCP discovery and advertises the same metadata URL', async () => {
  const { host, mcpPort } = await start();
  const body = { json: JSON.stringify(discoverRequest) };
  const headers = { host, 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
  const first = await send(mcpPort, { path: '/mcp', method: 'POST', headers }, body);
  const second = await send(
    mcpPort,
    {
      path: '/mcp',
      method: 'POST',
      headers: {
        ...headers,
        host: host.toUpperCase(),
        origin: allowedOrigin,
        'x-forwarded-host': 'forwarded.example.test',
      },
    },
    body,
  );
  for (const response of [first, second]) {
    expect(response.status).toBe(401);
    expect(response.challenge).toBe(
      'Bearer resource_metadata="https://sentinel.example.test/.well-known/oauth-protected-resource/mcp"',
    );
    expect(response.body).toBe('');
  }
});

test.each([
  { name: 'missing Host', hostHeader: null, status: 400 },
  { name: 'foreign Host', hostHeader: 'foreign.example.test', status: 404 },
  { name: 'Host without the configured port', hostHeader: 'localhost', status: 404 },
  { name: 'foreign Origin', origin: 'https://foreign.example.test', status: 403 },
  { name: 'Origin with another scheme', origin: 'http://app.example.test', status: 403 },
  { name: 'Origin with a path', origin: 'https://app.example.test/path', status: 403 },
  { name: 'empty Origin', origin: '', status: 403 },
])(
  'refuses $name before the MCP request body and on the metadata route',
  async ({ hostHeader, origin, status }) => {
    const { host, mcpPort } = await start();
    const setHost = hostHeader !== null;
    const headers: OutgoingHttpHeaders = {
      forwarded: `host=${host};proto=https`,
      'x-forwarded-host': host,
      'x-forwarded-proto': 'https',
    };
    if (setHost) headers.host = hostHeader ?? host;
    if (origin !== undefined) headers.origin = origin;

    const refused = await send(
      mcpPort,
      {
        path: '/mcp',
        method: 'POST',
        headers: {
          ...headers,
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
        },
        setHost,
      },
      { json: JSON.stringify(discoverRequest), withhold: true },
    );
    expect(refused).toMatchObject({ status, challenge: undefined });
    expect(refused.body).not.toContain('foreign.example.test');
    const metadata = await send(mcpPort, { path: metadataPath, headers, setHost });
    expect(metadata).toMatchObject({ status, challenge: undefined });
    expect(metadata.body).not.toContain('foreign.example.test');
  },
);

test.each([
  { name: 'foreign Host', status: 404, headers: { host: 'foreign.example.test' } },
  { name: 'foreign Origin', status: 403, headers: { origin: 'https://foreign.example.test' } },
  { name: 'allowed headers', status: 401, headers: { origin: allowedOrigin } },
])('returns a final refusal without 100 Continue for $name', async ({ status, headers }) => {
  const { host, mcpPort } = await start();
  const response = await send(
    mcpPort,
    {
      path: '/mcp',
      method: 'POST',
      headers: { host, expect: '100-continue', 'content-type': 'application/json', ...headers },
    },
    { json: JSON.stringify(discoverRequest), withhold: true },
  );

  expect(response).toMatchObject({ status, informational: [] });
});

test('does not expose provider metadata, sign-in or health on the MCP listener', async () => {
  const { host, mcpPort, healthPort } = await start();
  const headers = { host };
  for (const path of [
    '/.well-known/oauth-protected-resource',
    '/.well-known/oauth-authorization-server',
    '/authorize',
    '/token',
    '/healthz',
    '/readyz',
  ]) {
    expect(await send(mcpPort, { path, headers })).toMatchObject({ status: 404, body: '' });
  }
  expect(await send(healthPort, { path: metadataPath })).toMatchObject({ status: 404, body: '' });
});
