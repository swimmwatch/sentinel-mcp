import { once } from 'node:events';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { text } from 'node:stream/consumers';
import { onTestFinished } from 'vitest';
import { runCommand } from '@/command/run-command.js';
import { temporaryWorkspace } from '@tests/helpers/workspace.js';

interface Ports {
  readonly mcp: number;
  readonly health: number;
}

export async function reservePort(port = 0) {
  const server = createServer();
  await once(server.listen(port, '127.0.0.1'), 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected a TCP listener');
  const release = () =>
    new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  return { port: address.port, release };
}

export async function probeFreePorts(ports?: Ports): Promise<Ports> {
  const mcp = await reservePort(ports?.mcp);
  try {
    const health = await reservePort(ports?.health);
    await health.release();
    return { mcp: mcp.port, health: health.port };
  } finally {
    await mcp.release();
  }
}

export function configuration(
  ports: Ports,
  path = join(temporaryWorkspace(), 'synthetic-state.sqlite'),
): NodeJS.ProcessEnv {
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
    SENTINEL_MCP_DATABASE_PATH: path,
  };
}

export function start(args: readonly string[], env: NodeJS.ProcessEnv) {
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
    if (typeof code === 'number') throw new Error(`Command exited before startup: ${String(code)}`);
  };
  return { stdin, stop, result, running };
}
