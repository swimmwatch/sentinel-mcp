import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { basename } from 'node:path';
import process from 'node:process';
import { createInterface } from 'node:readline';
import { expect, onTestFinished, test } from 'vitest';
import { discover, exchange, httpPorts, startProvider } from '@tests/helpers/http-provider.js';
import { installPackedPackage } from '@tests/helpers/installed-package.js';
import { temporaryWorkspace } from '@tests/helpers/workspace.js';

const timeoutMs = 10_000;

async function startInstalledHttp(
  installed: ReturnType<typeof installPackedPackage>,
  env: NodeJS.ProcessEnv,
) {
  const child = spawn(process.execPath, [installed.entry, '--http'], { cwd: installed.consumer, env });
  const closed = once(child, 'close');
  const lines = createInterface({ input: child.stderr });
  child.stdout.resume();
  const ready = Promise.withResolvers<boolean>();
  lines.on('line', (line) => {
    if (line.includes('"event":"server.started"')) ready.resolve(true);
  });
  onTestFinished(async () => {
    lines.close();
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    await closed;
  });
  const watch = () => once(child, 'close', { signal: AbortSignal.timeout(timeoutMs) });
  const started = await Promise.race([ready.promise, closed.then(() => false), watch().then(() => false)]);
  expect(started).toBe(true);

  return async () => {
    expect(child.kill('SIGTERM')).toBe(true);
    expect(await Promise.race([closed, watch()])).toEqual([0, null]);
  };
}

// Windows terminates the child instead of delivering the graceful SIGTERM stop request.
test.skipIf(process.platform === 'win32')(
  'the offline-installed command revokes its stopped HTTP core',
  async () => {
    const installed = installPackedPackage(temporaryWorkspace());
    const { env, ports, sign } = await startProvider();
    const onlySelection = { SENTINEL_MCP_DATABASE_PATH: env.SENTINEL_MCP_DATABASE_PATH };
    const invoke = () =>
      spawnSync(process.execPath, [installed.entry, 'revoke-access'], {
        cwd: installed.consumer,
        env: onlySelection,
        encoding: 'utf8',
        timeout: timeoutMs,
      });

    const before = await startInstalledHttp(installed, env);
    const token = await sign();
    expect(await discover(ports.mcp, token)).toMatchObject({ status: 200 });
    const busy = invoke();
    expect([busy.status, busy.signal, busy.stdout === '']).toEqual([1, null, true]);
    expect(JSON.parse(busy.stderr)).toMatchObject({ event: 'cli.failed', reason: 'storage_busy' });
    expect(busy.stderr.includes(basename(onlySelection.SENTINEL_MCP_DATABASE_PATH))).toBe(false);
    await before();

    const committed = invoke();
    expect([committed.status, committed.signal, committed.stdout === '']).toEqual([0, null, true]);
    expect(JSON.parse(committed.stderr)).toMatchObject({ event: 'cli.revocation.committed' });
    const after = await startInstalledHttp(installed, env);
    expect(await discover(ports.mcp, token, { delivery: 'continue' })).toMatchObject({
      status: 401,
      informational: [],
      body: '',
    });
    expect(await exchange(ports.mcp, { path: '/.well-known/oauth-protected-resource/mcp' })).toMatchObject({
      status: 200,
    });
    await after();
    await httpPorts(ports.mcp, ports.health);
  },
);
