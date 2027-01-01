import { once } from 'node:events';
import { request } from 'node:http';
import { createServer, type Server } from 'node:net';
import { PassThrough } from 'node:stream';
import { text } from 'node:stream/consumers';
import { expect, onTestFinished, test } from 'vitest';
import { runCommand } from '@/command.js';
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

async function freePorts() {
  const mcp = await reservePort();
  try {
    const health = await reservePort();
    await health.release();
    return { mcp: mcp.port, health: health.port };
  } finally {
    await mcp.release();
  }
}

async function verifyPortsReleased(ports: Ports): Promise<void> {
  const mcp = await reservePort(ports.mcp);
  try {
    const health = await reservePort(ports.health);
    await health.release();
  } finally {
    await mcp.release();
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

async function verifyRestart(ports: Ports): Promise<void> {
  const command = start(['--http'], configuration(ports));
  await command.running();
  expect((await send(ports.health, '/healthz')).status).toBe(200);
  command.stop.abort();
  expect(await command.result).toMatchObject({ code: 0, protocol: '' });
  await verifyPortsReleased(ports);
}

test('explicit HTTP is live but not ready and offers no MCP dispatch', async () => {
  const ports = await freePorts();
  const command = start(['--http'], configuration(ports));
  await command.running();

  expect(await send(ports.health, '/healthz')).toEqual({ status: 200, body: 'ok\n' });
  expect(await send(ports.health, '/readyz')).toEqual({ status: 503, body: 'not ready\n' });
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
  await verifyPortsReleased(ports);
});

test('rejects invalid HTTP settings before binding without logging the rejected value', async () => {
  const blocker = await reservePort();
  onTestFinished(blocker.release);
  const { health } = await freePorts();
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
  { field: 'SENTINEL_MCP_HTTP_ISSUER', value: 'http://issuer.example.test/' },
  { field: 'SENTINEL_MCP_HTTP_JWKS_URL', value: '' },
  { field: 'SENTINEL_MCP_HTTP_JWKS_URL', value: 'https://issuer.example.test/jwks?marker=synthetic' },
  { field: 'SENTINEL_MCP_HTTP_SCOPE', value: 'sentinel:read sentinel:write' },
  { field: 'SENTINEL_MCP_HTTP_OWNER_SUBJECT', value: undefined },
])('rejects invalid or missing $field without binding', async ({ field, value }) => {
  const ports = await freePorts();
  const result = await start(['--http'], { ...configuration(ports), [field]: value }).result;
  expect(result).toMatchObject({ code: 1, protocol: '' });
  expect(JSON.parse(result.diagnostics)).toMatchObject({ event: 'cli.configuration.rejected', field });
  await verifyPortsReleased(ports);
});

test('rejects equal listener ports as configuration, not as a bind failure', async () => {
  const ports = await freePorts();
  const result = await start(['--http'], configuration({ ...ports, health: ports.mcp })).result;
  expect(result).toMatchObject({ code: 1, protocol: '' });
  expect(JSON.parse(result.diagnostics)).toMatchObject({
    event: 'cli.configuration.rejected',
    field: 'SENTINEL_MCP_HEALTH_PORT',
  });
  await verifyPortsReleased(ports);
});

test('default stdio does not open either HTTP port even with valid HTTP settings', async () => {
  const ports = await freePorts();
  const command = start([], configuration(ports));
  await command.running();
  await verifyPortsReleased(ports);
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

test('a failed second bind rolls back and a later start reuses both ports', async () => {
  const { mcp, health } = await freePorts();
  const blocker = await reservePort(health);
  try {
    const result = await start(['--http'], configuration({ mcp, health })).result;
    expect(result).toMatchObject({ code: 1, protocol: '' });
    expect(JSON.parse(result.diagnostics)).toMatchObject({ event: 'cli.failed', reason: 'internal_error' });
  } finally {
    await blocker.release();
  }
  await verifyPortsReleased({ mcp, health });
  await verifyRestart({ mcp, health });
});

test('a stop during the first bind skips the second port and permits a later start', async () => {
  const { mcp, health } = await freePorts();
  const blocker = await reservePort(health);
  try {
    // The local listen call settles asynchronously; the health port cannot be acquired while blocked.
    const command = start(['--http'], configuration({ mcp, health }));
    command.stop.abort();
    expect(await command.result).toEqual({ code: 0, protocol: '', diagnostics: '' });
  } finally {
    await blocker.release();
  }
  await verifyPortsReleased({ mcp, health });
  await verifyRestart({ mcp, health });
});
