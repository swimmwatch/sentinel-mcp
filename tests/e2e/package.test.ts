import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import process from 'node:process';
import { text } from 'node:stream/consumers';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { afterAll, beforeAll, expect, onTestFinished, test } from 'vitest';
import { installPackedPackage } from '@tests/helpers/installed-package.js';
import { initializeRequest } from '@tests/helpers/protocol.js';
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

/** Start the installed command with an empty environment and wait for the initialize response. */
async function startServer() {
  const child = spawn(process.execPath, [installed.entry], { cwd: installed.consumer, env: {} });
  onTestFinished(() => {
    child.kill('SIGKILL');
  });
  const closed = once(child, 'close');
  const diagnostics = text(child.stderr);
  const stdout: string[] = [];
  child.stdout.setEncoding('utf8').on('data', (chunk: string) => stdout.push(chunk));
  child.stdin.write(`${JSON.stringify(initializeRequest)}\n`);
  await once(child.stdout, 'data');

  const finish = async () => {
    const [code, signal] = (await closed) as [number | null, NodeJS.Signals | null];
    const events = (await diagnostics).trim().split('\n');
    return {
      exit: { code, signal },
      events: events.map((line) => (JSON.parse(line) as { event: string }).event),
      messages: stdout
        .join('')
        .trim()
        .split('\n')
        .map((line) => JSON.parse(line) as unknown),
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
