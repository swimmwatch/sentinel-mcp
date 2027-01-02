import { once } from 'node:events';
import { request } from 'node:http';
import { PassThrough } from 'node:stream';
import { expect, onTestFinished, test } from 'vitest';
import { runCommand } from '@/command/run-command.js';
import { discover, exchange, httpPorts, startProvider } from '@tests/helpers/http-provider.js';
import { discoverRequest, initializeRequest } from '@tests/helpers/protocol.js';

const capacity = 16;
const watchdogMs = 3000;
const body = JSON.stringify(discoverRequest);

async function start(env: NodeJS.ProcessEnv, { mcp, health }: { mcp: number; health: number }) {
  const stdin = new PassThrough();
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  const stop = new AbortController();
  const started = Promise.withResolvers<void>();
  stderr.setEncoding('utf8').on('data', (chunk: string) => {
    if (chunk.includes('"event":"server.started"')) started.resolve();
  });
  const exit = runCommand({
    args: ['--http'],
    env,
    signal: stop.signal,
    stdin: stdin as unknown as NodeJS.ReadStream,
    stdout,
    stderr,
  });
  onTestFinished(async () => {
    stop.abort();
    const code = await exit;
    stdin.end();
    stdout.end();
    stderr.end();
    await httpPorts(mcp, health);
    expect(code).toBe(0);
  });
  const code = await Promise.race([started.promise, exit]);
  if (typeof code === 'number') throw new Error(`HTTP mode exited before startup: ${String(code)}`);
}

async function holdDiscovery(port: number, token: string) {
  const bodyRequested = Promise.withResolvers<number>();
  const completed = Promise.withResolvers<number | undefined>();
  const client = request(
    {
      host: '127.0.0.1',
      port,
      path: '/mcp',
      method: 'POST',
      agent: false,
      signal: AbortSignal.timeout(watchdogMs),
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
        'content-length': Buffer.byteLength(body),
        accept: 'application/json, text/event-stream',
        expect: '100-continue',
        'mcp-method': 'server/discover',
        'mcp-protocol-version': '2026-07-28',
      },
    },
    (response) => {
      response.once('end', () => completed.resolve(response.statusCode));
      response.once('error', () => completed.resolve(undefined));
      response.resume();
    },
  );
  client.once('continue', () => bodyRequested.resolve(100));
  client.once('error', () => completed.resolve(undefined));
  onTestFinished(() => {
    client.destroy();
  });
  client.flushHeaders();
  const firstStatus = await Promise.race([bodyRequested.promise, completed.promise]);
  expect(firstStatus).toBe(100);
  return {
    disconnect: async () => {
      const { socket } = client;
      if (!socket) throw new Error('Expected a connected HTTP client');
      const closed = once(socket, 'close', { signal: AbortSignal.timeout(watchdogMs) });
      // Cancel the upload and let the peer close, rather than racing a fresh request against the disconnect.
      socket.end();
      await closed;
    },
    finish: () => {
      client.end(body);
      return completed.promise;
    },
  };
}

test('bounds in-progress discovery and reuses slots after completion, refusal and disconnect', async () => {
  const { env, ports, sign } = await startProvider();
  const token = await sign();
  await start(env, ports);
  const first = await holdDiscovery(ports.mcp, token);
  const others = await Promise.all(
    Array.from({ length: capacity - 1 }, () => holdDiscovery(ports.mcp, token)),
  );

  const overflow = await discover(ports.mcp, token, { delivery: 'continue' });
  expect(overflow.status).toBe(503);
  expect(overflow.informational).toEqual([]);

  for (const { headers, status } of [
    { headers: { host: 'foreign.example.test' }, status: 404 },
    { headers: { origin: 'https://foreign.example.test' }, status: 403 },
  ]) {
    const refused = await discover(ports.mcp, token, { headers, delivery: 'continue' });
    expect(refused.status).toBe(status);
    expect(refused.informational).toEqual([]);
  }
  const metadata = await exchange(ports.mcp, { path: '/.well-known/oauth-protected-resource/mcp' });
  expect(metadata.status).toBe(200);
  for (const path of ['/healthz', '/readyz']) {
    expect((await exchange(ports.health, { path })).status).toBe(200);
  }

  expect(await first.finish()).toBe(200);
  const refusedBearer = await discover(ports.mcp, undefined, { delivery: 'continue' });
  expect(refusedBearer.status).toBe(401);
  expect(refusedBearer.informational).toEqual([]);
  const refusedInitialization = await discover(ports.mcp, token, {
    headers: { 'mcp-method': 'initialize', 'mcp-protocol-version': '2025-06-18' },
    body: JSON.stringify(initializeRequest),
  });
  expect(refusedInitialization.status).toBe(400);
  expect((await discover(ports.mcp, token)).status).toBe(200);

  const cancelled = await holdDiscovery(ports.mcp, token);
  await cancelled.disconnect();
  const replacement = await holdDiscovery(ports.mcp, token);
  const stillFull = await discover(ports.mcp, token, { delivery: 'continue' });
  expect(stillFull.status).toBe(503);
  expect(stillFull.informational).toEqual([]);
  expect(await replacement.finish()).toBe(200);

  expect(await Promise.all(others.map((exchange) => exchange.finish()))).toEqual(
    Array.from({ length: capacity - 1 }, () => 200),
  );
});
