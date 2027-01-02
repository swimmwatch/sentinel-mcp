import { PassThrough } from 'node:stream';
import { text } from 'node:stream/consumers';
import { expect, test } from 'vitest';
import { runCommand } from '@/command/run-command.js';
import { initializeRequest } from '@tests/helpers/protocol.js';
import manifest from '../../package.json' with { type: 'json' };

function start(args: readonly string[] = [], env: NodeJS.ProcessEnv = {}) {
  const stdin = new PassThrough();
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  const stop = new AbortController();
  const output = Promise.all([text(stdout), text(stderr)]);
  const exitCode = runCommand({
    args,
    env,
    signal: stop.signal,
    stdin: stdin as unknown as NodeJS.ReadStream,
    stdout,
    stderr,
  });
  const finish = async () => {
    const code = await exitCode;
    stdout.end();
    stderr.end();
    const [protocol, diagnostics] = await output;
    const events = diagnostics
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    return { code, protocol, diagnostics, events };
  };
  return { stdin, stdout, stop, finish };
}

const lifecycle = ['server.started', 'server.stopping', 'server.stopped'];

test.each([
  [['--help'], 'Usage: sentinel-mcp'],
  [['-h'], 'Usage: sentinel-mcp'],
  [['--version'], `${manifest.version}\n`],
])('%j writes to stdout without starting a server', async (args, expected) => {
  const result = await start(args).finish();
  expect(result).toMatchObject({ code: 0, diagnostics: '' });
  expect(result.protocol).toContain(expected);
});

test.each([[['--synthetic-secret']], [['synthetic-secret']]])(
  'rejects %j without repeating it',
  async (args) => {
    const result = await start(args).finish();
    expect(result).toMatchObject({ code: 2, protocol: '', events: [{ event: 'cli.arguments.rejected' }] });
    expect(result.diagnostics).not.toContain('synthetic-secret');
  },
);

test('rejects invalid configuration without repeating the value', async () => {
  const result = await start([], { SENTINEL_MCP_LOG_LEVEL: 'synthetic-secret' }).finish();
  expect(result).toMatchObject({
    code: 1,
    protocol: '',
    events: [{ event: 'cli.configuration.rejected', field: 'SENTINEL_MCP_LOG_LEVEL' }],
  });
  expect(result.diagnostics).not.toContain('synthetic-secret');
});

test('stops cleanly when the client closes the input before initialization', async () => {
  const server = start();
  server.stdin.end();
  const { code, protocol, events } = await server.finish();
  expect({ code, protocol }).toEqual({ code: 0, protocol: '' });
  expect(events.map(({ event }) => event)).toEqual(lifecycle);
  expect(events[1]).toMatchObject({ reason: 'client_disconnected' });
});

test('runs one cleanup when a stop request and the end of input arrive together', async () => {
  const server = start();
  server.stop.abort();
  server.stdin.end();
  const { code, events } = await server.finish();
  expect(code).toBe(0);
  expect(events.map(({ event }) => event)).toEqual(lifecycle);
  expect(events[1]).toMatchObject({ reason: 'stop_requested' });
});

test('exits normally when the stop request precedes the start', async () => {
  const server = start();
  server.stop.abort();
  expect(await server.finish()).toMatchObject({ code: 0 });
});

test('survives malformed input and keeps its content out of the diagnostics', async () => {
  const server = start();
  server.stdin.write('synthetic-secret is not JSON\n');
  server.stdin.write('{"synthetic-secret":"not a protocol message"}\n');
  server.stdin.write(`${JSON.stringify(initializeRequest)}\n`);
  const [response] = (await new Promise<Buffer[]>((resolve) => {
    server.stdout.once('data', (chunk: Buffer) => {
      resolve([chunk]);
    });
  })) as [Buffer];
  server.stdin.end();

  expect(JSON.parse(response.toString())).toMatchObject({
    id: initializeRequest.id,
    result: { serverInfo: { name: manifest.name, version: manifest.version } },
  });
  const { code, diagnostics, events } = await server.finish();
  expect(code).toBe(0);
  expect(events.map(({ event }) => event)).toContain('server.connection.error');
  expect(diagnostics).not.toContain('synthetic-secret');
});
