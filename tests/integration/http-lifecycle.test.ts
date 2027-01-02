import { once } from 'node:events';
import { Agent, request, Server } from 'node:http';
import { Server as NetServer } from 'node:net';
import { PassThrough } from 'node:stream';
import { text } from 'node:stream/consumers';
import { expect, onTestFinished, test, vi } from 'vitest';
import { runCommand } from '@/command/run-command.js';
import { discover, exchange, httpPorts, readJsonRpc, startProvider } from '@tests/helpers/http-provider.js';
import { discoverRequest } from '@tests/helpers/protocol.js';
import manifest from '../../package.json' with { type: 'json' };

const loopback = '127.0.0.1';
const watchdogMs = 10_000;

function start(env: NodeJS.ProcessEnv, stop = new AbortController()) {
  const stdin = new PassThrough();
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  const output = Promise.all([text(stdout), text(stderr)]);
  const started = Promise.withResolvers<void>();
  const stopping = Promise.withResolvers<void>();
  stderr.setEncoding('utf8').on('data', (chunk: string) => {
    if (chunk.includes('"event":"server.started"')) started.resolve();
    if (chunk.includes('"event":"server.stopping"')) stopping.resolve();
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
  onTestFinished(async () => {
    stop.abort();
    await result;
  });
  const running = async () => {
    const code = await Promise.race([started.promise, result.then((finished) => finished.code)]);
    if (typeof code === 'number') throw new Error(`HTTP mode exited before startup: ${String(code)}`);
  };
  return { stop, result, running, stopping: stopping.promise };
}

function holdDiscovery(port: number, token: string) {
  const body = JSON.stringify(discoverRequest);
  const agent = new Agent({ keepAlive: true });
  const req = request({
    host: loopback,
    port,
    path: '/mcp',
    method: 'POST',
    agent,
    signal: AbortSignal.timeout(watchdogMs),
    headers: {
      authorization: `Bearer ${token}`,
      expect: '100-continue',
      'content-length': Buffer.byteLength(body),
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'mcp-method': 'server/discover',
      'mcp-protocol-version': '2026-07-28',
    },
  });
  const result = new Promise<{ status: number | undefined; body: string }>((resolve, reject) => {
    req.once('response', (res) => {
      text(res)
        .then((content) => resolve({ status: res.statusCode, body: content }))
        .catch(reject);
    });
    req.once('error', reject);
  });
  // The deadline case attaches its assertion after the exchange may have ended.
  void result.catch(() => undefined);
  const authorized = once(req, 'continue');
  req.flushHeaders();
  return { authorized, result, complete: () => req.end(body), close: () => agent.destroy() };
}

function delayCloseAcknowledgement(port: number, duringBind?: () => void) {
  const nativeClosed = Promise.withResolvers<() => void>();
  let closeCalls = 0;
  let beganListening = false;
  const listen = vi.spyOn(Server.prototype, 'listen').mockImplementation(function (this: Server, ...args) {
    NetServer.prototype.listen.apply(this, args);
    if (args[0] !== port) return this;
    listen.mockRestore();

    // Let Node do real I/O; hold only the acknowledgment on this owned listener.
    this.once('listening', () => {
      beganListening = true;
    });
    const nativeClose = this.close.bind(this);
    vi.spyOn(this, 'close').mockImplementation((callback) => {
      closeCalls += 1;
      return nativeClose((error) => {
        nativeClosed.resolve(() => callback?.(error));
      });
    });
    duringBind?.();
    return this;
  });
  onTestFinished(() => {
    listen.mockRestore();
  });
  return {
    nativeClosed: nativeClosed.promise,
    closeCalls: () => closeCalls,
    listening: () => beganListening,
  };
}

test('stopping closes admission and readiness before draining an authorized request', async () => {
  const { env, ports, sign } = await startProvider();
  const command = start(env);
  await command.running();
  expect((await exchange(ports.health, { path: '/readyz' })).status).toBe(200);
  const token = await sign();
  const held = holdDiscovery(ports.mcp, token);
  try {
    await held.authorized;
    command.stop.abort();
    command.stop.abort();
    await command.stopping;

    expect(
      await exchange(ports.health, { path: '/readyz' }).then(
        ({ status }) => status,
        () => undefined,
      ),
    ).toBe(503);
    expect((await exchange(ports.health, { path: '/healthz' })).status).toBe(200);
    const newRequest = await discover(ports.mcp, token).then(
      ({ status }) => status,
      (error: unknown) => (error instanceof Error && 'code' in error ? error.code : undefined),
    );
    expect(newRequest).toBe('ECONNREFUSED');

    held.complete();
    const response = await held.result;
    expect(response.status).toBe(200);
    expect(readJsonRpc(response.body)).toMatchObject({
      id: discoverRequest.id,
      result: { _meta: { 'io.modelcontextprotocol/serverInfo': { name: manifest.name } } },
    });
    const { code, protocol, diagnostics } = await command.result;
    expect({ code, protocol }).toEqual({ code: 0, protocol: '' });
    expect(diagnostics.match(/"event":"[a-z.]+"/gu)).toEqual([
      '"event":"server.started"',
      '"event":"server.stopping"',
      '"event":"server.stopped"',
    ]);
    expect(diagnostics.includes(token)).toBe(false);
  } finally {
    held.close();
  }
  await httpPorts(ports.mcp, ports.health);
});

test('the cleanup deadline frees a live socket without claiming an unacknowledged close succeeded', async () => {
  const { env, ports, sign } = await startProvider();
  const observed = delayCloseAcknowledgement(ports.mcp);
  const command = start(env);
  await command.running();
  const token = await sign();
  const held = holdDiscovery(ports.mcp, token);
  let peerEnded = false;
  let nativeEnded = false;
  const nativeClosed = observed.nativeClosed.then((acknowledge) => {
    nativeEnded = true;
    return acknowledge;
  });
  const outcome = held.result
    .then(
      () => undefined,
      (error: unknown) => (error instanceof Error && 'code' in error ? error.code : undefined),
    )
    .finally(() => {
      peerEnded = true;
    });

  let acknowledge: (() => void) | undefined;
  let deadlineReached = false;
  try {
    await held.authorized;
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    command.stop.abort();
    await command.stopping;
    expect((await exchange(ports.health, { path: '/readyz' })).status).toBe(503);

    await vi.advanceTimersByTimeAsync(4999);
    expect(peerEnded).toBe(false);
    expect(nativeEnded).toBe(false);
    expect(observed.closeCalls()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    deadlineReached = true;
    expect(await outcome).toBe('ECONNRESET');
    acknowledge = await nativeClosed;

    const { code, protocol, diagnostics } = await command.result;
    expect({ code, protocol }).toEqual({ code: 1, protocol: '' });
    expect(diagnostics).toContain('"event":"cli.failed","reason":"cleanup_failed"');
    expect(diagnostics).not.toContain('"event":"server.stopped"');
    expect(diagnostics.includes(token)).toBe(false);
    expect(observed.closeCalls()).toBe(1);
    await httpPorts(ports.mcp, ports.health);
  } finally {
    acknowledge?.();
    held.close();
    if (vi.isFakeTimers()) {
      if (!deadlineReached) await vi.advanceTimersByTimeAsync(5000);
      vi.useRealTimers();
    }
  }
  const restarted = start(env);
  await restarted.running();
  expect((await exchange(ports.health, { path: '/readyz' })).status).toBe(200);
  restarted.stop.abort();
  expect((await restarted.result).code).toBe(0);
  await httpPorts(ports.mcp, ports.health);
});

test('a pending bind rolls back once and reports a missed cleanup deadline without raw errors', async () => {
  const { env, ports } = await startProvider();
  const stop = new AbortController();
  const stopMarker = 'synthetic-startup-stop';
  const observed = delayCloseAcknowledgement(ports.mcp, () => {
    stop.abort(new Error(stopMarker));
    stop.abort();
  });
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const command = start(env, stop);
  let finished = false;
  const result = command.result.finally(() => {
    finished = true;
  });

  let notifyClose: (() => void) | undefined;
  try {
    notifyClose = await observed.nativeClosed;
    await vi.advanceTimersByTimeAsync(4999);
    expect(finished).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(finished).toBe(true);
    const { code, protocol, diagnostics } = await result;
    expect({ code, protocol }).toEqual({ code: 1, protocol: '' });
    expect(JSON.parse(diagnostics)).toMatchObject({ event: 'cli.failed', reason: 'cleanup_failed' });
    expect(diagnostics.includes(stopMarker)).toBe(false);
    expect(observed.closeCalls()).toBe(1);
    expect(observed.listening()).toBe(false);
  } finally {
    notifyClose?.();
    stop.abort();
    await result;
    vi.useRealTimers();
  }
  await httpPorts(ports.mcp, ports.health);
});
