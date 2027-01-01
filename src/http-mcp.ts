import type { IncomingMessage, ServerResponse } from 'node:http';
import { toNodeHandler } from '@modelcontextprotocol/node';
import {
  createMcpHandler,
  isJSONRPCErrorResponse,
  McpServer,
  ProtocolErrorCode,
  requireBearerAuth,
} from '@modelcontextprotocol/server';
import { createRemoteJWKSet, customFetch, jwtVerify } from 'jose';
import type { HttpConfiguration } from '#src/configuration';
import type { Log } from '#src/logger';
import { metadata } from '#src/metadata';

const maxRequestBodySize = 1024 * 1024;
const protocolVersion = '2026-07-28';

export type HttpMcpDispatch = (
  request: IncomingMessage,
  response: ServerResponse,
  challenge: string,
) => Promise<void>;

async function redactMcpError(response: Response): Promise<Response> {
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
          data: { supported: [protocolVersion], requested: 'unknown' },
        }
      : { code, message: 'MCP request rejected' };
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  return Response.json({ jsonrpc: body.jsonrpc, id: body.id, error }, { status: response.status, headers });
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
  const authorize = requireBearerAuth({
    requiredScopes: [scope],
    verifier: {
      async verifyAccessToken(token) {
        const { payload } = await jwtVerify(token, keys, {
          issuer,
          audience: resource,
          subject: ownerSubject,
          requiredClaims: ['exp'],
        });
        const { exp, scope: granted } = payload;
        return {
          token,
          clientId: 'owner',
          scopes: typeof granted === 'string' ? granted.split(' ') : [],
          ...(exp !== undefined && { expiresAt: exp }),
        };
      },
    },
  });
  const onerror = () => log('warn', 'http', 'server.connection.error', { type: 'mcp_request_failed' });
  const logger = {};
  const identity = { name: metadata.name, title: 'Sentinel MCP', version: metadata.version };
  const handler = createMcpHandler(
    () => new McpServer(identity, { logger, supportedProtocolVersions: [protocolVersion] }),
    { legacy: 'reject', maxRequestBodySize, logger, onerror },
  );
  const handle = toNodeHandler(
    { fetch: async (request, options) => redactMcpError(await handler.fetch(request, options)) },
    { maxRequestBodySize, onerror },
  );

  const dispatch: HttpMcpDispatch = async (request, response, challenge) => {
    try {
      const { authorization } = request.headersDistinct;
      const value = authorization?.length === 1 ? authorization[0] : undefined;
      const headers = value === undefined ? {} : { authorization: value };
      const auth = await authorize(new Request(resource, { headers }));
      if (response.destroyed) return;
      if (auth instanceof Response) {
        refuseBearer(response, challenge, auth, authorization !== undefined);
        return;
      }

      const declaredSize = Number(request.headers['content-length'] ?? 0);
      if (request.headers.expect?.toLowerCase() === '100-continue' && declaredSize <= maxRequestBodySize) {
        response.writeContinue();
      }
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
      onerror();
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
