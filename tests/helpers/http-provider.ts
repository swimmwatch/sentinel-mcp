import { once } from 'node:events';
import {
  createServer,
  type IncomingHttpHeaders,
  type OutgoingHttpHeaders,
  request,
  type RequestListener,
} from 'node:http';
import { join } from 'node:path';
import { text } from 'node:stream/consumers';
import { exportJWK, generateKeyPair, type JWTPayload, SignJWT } from 'jose';
import { onTestFinished } from 'vitest';
import { discoverRequest } from '@tests/helpers/protocol.js';
import { temporaryWorkspace } from '@tests/helpers/workspace.js';

const loopback = '127.0.0.1';
const timeoutMs = 3000;
export const allowedOrigin = 'https://app.example.test';
export const keyServiceMarker = 'synthetic-provider-unavailable';
const resource = 'https://sentinel.example.test/mcp';
const ownerSubject = 'synthetic-owner';
const scope = 'sentinel:read';
const algorithm = 'ES256';

async function openListener(handle?: RequestListener, port = 0) {
  const server = createServer(handle);
  const close = () =>
    new Promise<void>((resolve, reject) => {
      server.close((error) => {
        const notRunning = error && 'code' in error && error.code === 'ERR_SERVER_NOT_RUNNING';
        if (error && !notRunning) reject(error);
        else resolve();
      });
    });
  try {
    await once(server.listen(port, loopback), 'listening', { signal: AbortSignal.timeout(timeoutMs) });
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Expected a TCP listener');
    return { port: address.port, close };
  } catch (error) {
    await close();
    throw error;
  }
}

/** Prove that the owned ports can be bound again, or reserve distinct ports for the next command. */
export async function httpPorts(mcpPort = 0, healthPort = 0) {
  const mcp = await openListener(undefined, mcpPort);
  try {
    const health = await openListener(undefined, healthPort);
    await health.close();
    return { mcp: mcp.port, health: health.port };
  } finally {
    await mcp.close();
  }
}

/** Serve only synthetic public signing keys on an owned loopback port. */
export async function startProvider({
  available = true,
  holdKeys,
}: { available?: boolean; holdKeys?: Promise<void> } = {}) {
  const keys = await generateKeyPair(algorithm);
  const jwks = JSON.stringify({ keys: [await exportJWK(keys.publicKey)] });
  const keysRequested = Promise.withResolvers<void>();
  let requests = 0;
  const listener = await openListener((req, res) => {
    if (req.method === 'GET' && req.url === '/jwks') {
      requests += 1;
      keysRequested.resolve();
      const answer = () => {
        if (res.destroyed) return;
        if (available) res.writeHead(200, { 'content-type': 'application/json' }).end(jwks);
        else res.writeHead(503).end(keyServiceMarker);
      };
      if (holdKeys) void holdKeys.then(answer, () => res.destroy());
      else answer();
      return;
    }
    res.writeHead(404).end();
  });
  onTestFinished(async () => {
    await listener.close();
    const probe = await openListener(undefined, listener.port);
    await probe.close();
  });
  const issuer = `http://${loopback}:${String(listener.port)}/`;
  const ports = await httpPorts();
  const env = {
    SENTINEL_MCP_HTTP_PORT: String(ports.mcp),
    SENTINEL_MCP_HEALTH_PORT: String(ports.health),
    SENTINEL_MCP_HTTP_ALLOWED_HOSTS: `${loopback}:${String(ports.mcp)}`,
    SENTINEL_MCP_HTTP_ALLOWED_ORIGINS: allowedOrigin,
    SENTINEL_MCP_HTTP_RESOURCE: resource,
    SENTINEL_MCP_HTTP_ISSUER: issuer,
    SENTINEL_MCP_HTTP_JWKS_URL: `${issuer}jwks`,
    SENTINEL_MCP_HTTP_SCOPE: scope,
    SENTINEL_MCP_HTTP_OWNER_SUBJECT: ownerSubject,
    SENTINEL_MCP_DATABASE_PATH: join(temporaryWorkspace(), 'synthetic-state.sqlite'),
  };
  const sign = async (overrides: JWTPayload = {}, kind?: 'invalid-signature' | 'missing-expiration') => {
    const expiresAt = Math.floor(Date.now() / 1000) + 3600;
    const claims = {
      iss: issuer,
      aud: resource,
      sub: ownerSubject,
      scope,
      ...(kind !== 'missing-expiration' && { exp: expiresAt }),
      ...overrides,
    };
    const signingKeys = kind === 'invalid-signature' ? await generateKeyPair(algorithm) : keys;
    return new SignJWT(claims).setProtectedHeader({ alg: algorithm }).sign(signingKeys.privateKey);
  };
  return { env, ports, sign, keysRequested: keysRequested.promise, keyRequests: () => requests };
}

interface HttpExchange {
  readonly headers?: OutgoingHttpHeaders;
  readonly method?: string;
  readonly path: string;
  readonly body?: string;
  readonly delivery?: 'chunked' | 'continue' | 'disconnect' | 'hold';
  readonly signal?: AbortSignal;
}

/** Make an ordinary loopback exchange, optionally withholding or streaming the body. */
export function exchange(port: number, { method, path, headers, body, delivery, signal }: HttpExchange) {
  return new Promise<{
    informational: readonly number[];
    status: number | undefined;
    body: string;
    headers: IncomingHttpHeaders;
  }>((resolve, reject) => {
    const informational: number[] = [];
    const requestHeaders = { ...headers };
    if (body !== undefined && delivery !== 'chunked')
      requestHeaders['content-length'] = Buffer.byteLength(body);
    if (delivery === 'continue' || delivery === 'disconnect') requestHeaders.expect = '100-continue';
    const watchdog = AbortSignal.timeout(timeoutMs);
    const req = request(
      {
        host: loopback,
        port,
        path,
        method,
        headers: requestHeaders,
        agent: false,
        signal: signal ? AbortSignal.any([signal, watchdog]) : watchdog,
      },
      (res) => {
        text(res)
          .then((content) =>
            resolve({ status: res.statusCode, headers: res.headers, body: content, informational }),
          )
          .finally(() => req.destroy())
          .catch(reject);
      },
    );
    req.once('error', reject);
    req.on('information', ({ statusCode }) => informational.push(statusCode));
    if (delivery === 'continue' || delivery === 'disconnect') {
      req.once('continue', () => {
        if (delivery === 'disconnect') {
          resolve({ status: undefined, headers: {}, body: '', informational: [100] });
          req.destroy();
        } else req.end(body);
      });
      req.flushHeaders();
    } else if (delivery === 'hold') req.flushHeaders();
    else if (delivery === 'chunked' && body !== undefined) {
      req.write(body.slice(0, -1));
      req.end(body.slice(-1));
    } else req.end(body);
  });
}

export function discover(port: number, token: string | undefined, options: Partial<HttpExchange> = {}) {
  return exchange(port, {
    ...options,
    path: '/mcp',
    method: 'POST',
    headers: {
      ...(token !== undefined && { authorization: `Bearer ${token}` }),
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'mcp-method': 'server/discover',
      'mcp-protocol-version': '2026-07-28',
      ...options.headers,
    },
    body: options.body ?? JSON.stringify(discoverRequest),
  });
}

/** Fail without printing response text if a protocol response is not JSON. */
export function readJsonRpc(body: string): unknown {
  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new Error('Expected a JSON-RPC response');
  }
}
