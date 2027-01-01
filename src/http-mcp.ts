import type { IncomingMessage, ServerResponse } from 'node:http';
import { toNodeHandler } from '@modelcontextprotocol/node';
import {
  type AuthInfo,
  createMcpHandler,
  INTERNAL_ERROR,
  isJSONRPCErrorResponse,
  McpServer,
  ProtocolErrorCode,
  requireBearerAuth,
  SUPPORTED_PROTOCOL_VERSIONS,
} from '@modelcontextprotocol/server';
import { createRemoteJWKSet, customFetch, jwtVerify } from 'jose';
import type { HttpConfiguration } from '#src/configuration';
import type { Log } from '#src/logger';
import { metadata } from '#src/metadata';

const maxRequestBodySize = 1024 * 1024;
const protocolVersion = '2026-07-28';
const publicRevisions = new Set([protocolVersion, ...SUPPORTED_PROTOCOL_VERSIONS]);
const oversizedRequest = JSON.stringify({
  jsonrpc: '2.0',
  id: null,
  error: {
    code: -32_000,
    message: `Payload Too Large: Request body must not exceed ${String(maxRequestBodySize)} bytes`,
  },
});

export type HttpMcpDispatch = (
  request: IncomingMessage,
  response: ServerResponse,
  challenge: string,
) => Promise<void>;

function publicRequestedRevision(data: unknown): string {
  if (typeof data !== 'object' || data === null || !('requested' in data)) return 'unknown';
  const { requested } = data;
  if (typeof requested === 'string' && publicRevisions.has(requested)) return requested;
  return 'unknown';
}

function reportMcpError(log: Log, internal: boolean): void {
  log(internal ? 'error' : 'warn', 'http', 'server.connection.error', {
    type: internal ? 'mcp_request_failed' : 'mcp_request_rejected',
  });
}

async function redactMcpError(response: Response, log: Log): Promise<Response> {
  if (response.headers.get('content-type') !== 'application/json') return response;
  const body: unknown = await response.clone().json();
  if (!isJSONRPCErrorResponse(body)) return response;
  await response.body?.cancel();

  // The SDK's errors can include the supplied headers and fields. Keep protocol correlation and codes.
  const { code } = body.error;
  const error =
    code === Number(ProtocolErrorCode.UnsupportedProtocolVersion)
      ? {
          code,
          message: 'Unsupported protocol version',
          data: { supported: [protocolVersion], requested: publicRequestedRevision(body.error.data) },
        }
      : { code, message: 'MCP request rejected' };
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  const sanitized = Response.json(
    { jsonrpc: body.jsonrpc, id: body.id, error },
    { status: response.status, headers },
  );
  reportMcpError(log, response.status >= 500 || code === INTERNAL_ERROR);
  return sanitized;
}

function refuseBearer(
  response: ServerResponse,
  challenge: string,
  refused: Response,
  hasCredential: boolean,
) {
  const status = refused.status === 403 ? 403 : 401;
  const error = status === 403 ? 'insufficient_scope' : 'invalid_token';
  const challengeValue = hasCredential ? `${challenge}, error="${error}"` : challenge;
  response.writeHead(status, { 'www-authenticate': challengeValue, connection: 'close' }).end();
}

function prepareBody(request: IncomingMessage, response: ServerResponse): boolean {
  const declaredSize = Number(request.headers['content-length'] ?? 0);
  if (declaredSize > maxRequestBodySize) {
    response
      .writeHead(413, { 'content-type': 'application/json', connection: 'close' })
      .end(oversizedRequest);
    return false;
  }
  if (request.headers.expect?.toLowerCase() === '100-continue') response.writeContinue();
  return true;
}

async function authorizeWhileConnected(
  response: ServerResponse,
  check: (disconnected: Promise<undefined>) => Promise<AuthInfo | Response>,
) {
  if (response.destroyed) return undefined;
  const disconnected = Promise.withResolvers<undefined>();
  const onClose = () => disconnected.resolve(undefined);
  response.once('close', onClose);
  try {
    return await Promise.race([check(disconnected.promise), disconnected.promise]);
  } finally {
    response.off('close', onClose);
  }
}

/** Prepare the protected, stateless MCP dispatcher and its scoped close operation. */
export function createHttpMcp(
  { issuer, jwksUrl, ownerSubject, resource, scope }: HttpConfiguration,
  log: Log,
) {
  const lifetime = new AbortController();
  const keys = createRemoteJWKSet(new URL(jwksUrl), {
    [customFetch]: (url, options) =>
      fetch(url, { ...options, signal: AbortSignal.any([options.signal, lifetime.signal]) }),
  });
  const authorize = (request: Request, disconnected: Promise<undefined>) =>
    requireBearerAuth({
      requiredScopes: [scope],
      verifier: {
        async verifyAccessToken(token) {
          const { payload } = await jwtVerify(
            token,
            async (header, jws) => {
              // Stop this verifier's wait, leaving the shared key fetch under the handler's lifetime.
              const key = await Promise.race([keys(header, jws), disconnected]);
              if (!key) throw new Error('HTTP client disconnected');
              return key;
            },
            { issuer, audience: resource, subject: ownerSubject, requiredClaims: ['exp'] },
          );
          const { exp, scope: granted } = payload;
          return {
            token,
            clientId: 'owner',
            scopes: typeof granted === 'string' ? granted.split(' ') : [],
            ...(exp !== undefined && { expiresAt: exp }),
          };
        },
      },
    })(request);
  const reportFailure = () => reportMcpError(log, true);
  const logger = {};
  const identity = { name: metadata.name, title: 'Sentinel MCP', version: metadata.version };
  const handler = createMcpHandler(
    () => new McpServer(identity, { logger, supportedProtocolVersions: [protocolVersion] }),
    { legacy: 'reject', maxRequestBodySize, logger },
  );
  const handle = toNodeHandler(
    { fetch: async (request, options) => redactMcpError(await handler.fetch(request, options), log) },
    { maxRequestBodySize, onerror: reportFailure },
  );

  const dispatch: HttpMcpDispatch = async (request, response, challenge) => {
    try {
      const { authorization } = request.headersDistinct;
      const value =
        authorization?.length === 1 ? authorization[0]?.replace(/^Bearer +/iu, 'Bearer ') : undefined;
      const headers = value === undefined ? {} : { authorization: value };
      const auth = await authorizeWhileConnected(response, (disconnected) =>
        authorize(new Request(resource, { headers }), disconnected),
      );
      if (auth === undefined || response.destroyed) return;
      if (auth instanceof Response) {
        refuseBearer(response, challenge, auth, authorization !== undefined);
        return;
      }
      if (!prepareBody(request, response)) return;
      await handle(
        {
          auth,
          method: request.method ?? '',
          url: request.url ?? '/',
          headers: request.headers,
          // On excess the adapter stops iterating. Leave the socket open for its final 413.
          [Symbol.asyncIterator]: () => request.iterator({ destroyOnReturn: false }),
        },
        response,
      );
    } catch {
      if (response.destroyed) return;
      reportFailure();
      if (response.headersSent) response.destroy();
      else response.writeHead(500, { connection: 'close' }).end();
    }
  };

  return {
    dispatch,
    close: async () => {
      lifetime.abort();
      await handler.close();
    },
  };
}
