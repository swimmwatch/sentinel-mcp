import type { IncomingMessage, ServerResponse } from 'node:http';
import { toNodeHandler } from '@modelcontextprotocol/node';
import {
  type AuthInfo,
  createMcpHandler,
  fromJsonSchema,
  INTERNAL_ERROR,
  INVALID_PARAMS,
  isJSONRPCErrorResponse,
  McpServer,
  ProtocolError,
  ProtocolErrorCode,
  requireBearerAuth,
  SUPPORTED_PROTOCOL_VERSIONS,
} from '@modelcontextprotocol/server';
import type { WebhookSubscriptionStore } from '@modelcontextprotocol/server/ext/events';
import { createRemoteJWKSet, customFetch, jwtVerify } from 'jose';
import type { Log } from '#src/diagnostics/logger';
import type { RecordTestEventResult, TestEventRecorder } from '#src/events/record-test-event';
import type { Release } from '#src/lifecycle/resources';
import type { HttpMcpDispatch } from '#src/mcp/http/admission';
import { createHttpEvents, publicEventsError } from '#src/mcp/http/events';
import type { HttpConfiguration } from '#src/mcp/http/settings';
import { mcpIdentity } from '#src/metadata';

const maxRequestBodySize = 1024 * 1024;
const millisecondsPerSecond = 1000;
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
      : (publicEventsError(body.error) ?? { code, message: 'MCP request rejected' });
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

function readBearer(values: readonly string[] | undefined): string | undefined {
  if (values?.length !== 1) return undefined;

  const [value] = values;
  if (value === undefined) return undefined;

  const [field, scheme, token] = /^([A-Za-z]+) +([\w.~+/-]+=*)$/u.exec(value) ?? [];

  return field === value && scheme?.toLowerCase() === 'bearer' ? token : undefined;
}

function refuseOversizedBody(response: ServerResponse): void {
  response.writeHead(413, { 'content-type': 'application/json', connection: 'close' }).end(oversizedRequest);
}

async function exceedsBodyLimit(request: IncomingMessage): Promise<boolean> {
  let bytes = 0;
  // IncomingMessage yields Buffers when no text encoding is set.
  const chunks = request.iterator({ destroyOnReturn: false }) as AsyncIterable<Buffer>;
  for await (const chunk of chunks) {
    bytes += chunk.byteLength;
    if (bytes > maxRequestBodySize) return true;
  }

  return false;
}

async function prepareBody(request: IncomingMessage, response: ServerResponse): Promise<boolean> {
  const declaredSize = Number(request.headers['content-length'] ?? 0);
  if (declaredSize > maxRequestBodySize) {
    refuseOversizedBody(response);

    return false;
  }

  if (request.headers.expect?.toLowerCase() === '100-continue') response.writeContinue();

  // The adapter ignores GET and HEAD bodies. Bound them without passing them to MCP.
  if (request.method === 'GET' || request.method === 'HEAD') {
    const oversized = await exceedsBodyLimit(request);
    if (response.destroyed) return false;

    if (oversized) {
      refuseOversizedBody(response);

      return false;
    }
  }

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

function issuedAfterCutoff(issuedAt: number | undefined, cutoff: number): boolean {
  if (issuedAt === undefined) return false;

  const issuedSecond = Math.floor(issuedAt);
  const nowSecond = Math.floor(Date.now() / millisecondsPerSecond);

  return Number.isSafeInteger(issuedSecond) && issuedSecond > cutoff && issuedSecond <= nowSecond;
}

const testToolName = 'server_test';
const recordingRefusals = {
  'rate-limited': 'Test Event rate limit reached.',
  cancelled: 'Test Event recording was cancelled.',
  not_committed: 'Test Event was not recorded.',
  unknown: 'Test Event recording could not be confirmed.',
  unavailable: 'Test Event storage is unavailable.',
  'operational-failure': 'Test Event recording failed.',
} satisfies Record<Exclude<RecordTestEventResult['kind'], 'ok'>, string>;

/** Prepare registration for the admitted HTTP MCP server. This does not create a request handler. */
export function prepareTestEventTool(recorder: TestEventRecorder, log: Log) {
  const emptyArguments = { type: 'object', additionalProperties: false, properties: {} } as const;
  const inputSchema = fromJsonSchema(emptyArguments);
  const callSchema = fromJsonSchema({
    type: 'object',
    additionalProperties: false,
    properties: { name: { const: testToolName }, arguments: emptyArguments, _meta: { type: 'object' } },
    required: ['name'],
  });
  const outputSchema = fromJsonSchema({
    type: 'object',
    additionalProperties: false,
    properties: { eventId: { type: 'string' } },
    required: ['eventId'],
  });

  return (server: McpServer): void => {
    server.server.use('tools/call', async (request, context, next) => {
      if (request.params?.name !== testToolName) return next(request, context);

      const { inputResponses, droppedInputResponseKeys, requestState } = context.mcpReq;
      if (
        inputResponses !== undefined ||
        droppedInputResponseKeys !== undefined ||
        requestState() !== undefined
      ) {
        throw new ProtocolError(INVALID_PARAMS, 'Unexpected test Event request state');
      }

      // Check the DTO before SDK tool validation can normalize arguments or return detailed diagnostics.
      const decoded = await callSchema['~standard'].validate(request.params);
      if (decoded.issues) throw new ProtocolError(INVALID_PARAMS, 'Invalid test Event parameters');

      return next(request, context);
    });
    server.registerTool(
      testToolName,
      { description: 'Record a test Event.', inputSchema, outputSchema },
      (_args, { mcpReq }) => {
        let recorded: RecordTestEventResult;
        try {
          recorded = recorder.record(mcpReq.signal);
        } catch {
          // The SDK exposes thrown tool messages in a result, outside JSON-RPC error redaction.
          recorded = { kind: 'operational-failure' };
        }
        if (recorded.kind === 'ok') return { content: [], structuredContent: { eventId: recorded.eventId } };

        if (recorded.kind !== 'cancelled' && recorded.kind !== 'rate-limited') reportMcpError(log, true);

        return { isError: true, content: [{ type: 'text', text: recordingRefusals[recorded.kind] }] };
      },
    );
  };
}

/** Prepare the protected, stateless MCP dispatcher and its scoped close operation. */
export function createHttpMcp(
  { issuer, jwksUrl, ownerSubject, resource, scope }: HttpConfiguration,
  log: Log,
  readAccessCutoff: () => number | null,
  webhookStore: WebhookSubscriptionStore,
  recorder: TestEventRecorder,
) {
  const lifetime = new AbortController();
  const keys = createRemoteJWKSet(new URL(jwksUrl), {
    [customFetch]: (url, options) =>
      fetch(url, { ...options, signal: AbortSignal.any([options.signal, lifetime.signal]) }),
  });
  const authorize = async (request: Request, disconnected: Promise<undefined>) => {
    let issuedAt: number | undefined;
    const auth = await requireBearerAuth({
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
          issuedAt = payload.iat;

          return {
            token,
            clientId: 'owner',
            scopes: typeof granted === 'string' ? granted.split(' ') : [],
            ...(exp !== undefined && { expiresAt: exp }),
          };
        },
      },
    })(request);
    if (auth instanceof Response) return auth;

    const cutoff = readAccessCutoff();
    const admitted = cutoff === null || issuedAfterCutoff(issuedAt, cutoff);

    return admitted ? auth : new Response(null, { status: 401 });
  };
  const reportFailure = () => reportMcpError(log, true);
  const logger = {};
  const identity = { ...mcpIdentity };
  const events = createHttpEvents(webhookStore, ownerSubject);
  const registerTestEventTool = prepareTestEventTool(recorder, log);
  const handler = createMcpHandler(
    () => {
      const server = new McpServer(identity, {
        ...events,
        logger,
        supportedProtocolVersions: [protocolVersion],
      });
      registerTestEventTool(server);

      return server;
    },
    { legacy: 'reject', maxRequestBodySize, logger },
  );
  const handle = toNodeHandler(
    { fetch: async (request, options) => redactMcpError(await handler.fetch(request, options), log) },
    { maxRequestBodySize, onerror: reportFailure },
  );

  const dispatch: HttpMcpDispatch = async (request, response, challenge) => {
    try {
      const { authorization } = request.headersDistinct;
      const token = readBearer(authorization);
      const headers = token === undefined ? {} : { authorization: `Bearer ${token}` };
      const auth = await authorizeWhileConnected(response, (disconnected) =>
        authorize(new Request(resource, { headers }), disconnected),
      );
      if (auth === undefined || response.destroyed) return;

      if (auth instanceof Response) {
        refuseBearer(response, challenge, auth, authorization !== undefined);

        return;
      }

      const prepared = await prepareBody(request, response);
      if (!prepared || response.destroyed) return;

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

  const closeBeforeDeadline = async (deadline: AbortSignal) => {
    const expired = Promise.withResolvers<never>();
    const onDeadline = () => {
      const reason: unknown = deadline.reason;
      expired.reject(reason instanceof Error ? reason : new Error('HTTP handler cleanup deadline expired'));
    };
    if (deadline.aborted) onDeadline();
    else deadline.addEventListener('abort', onDeadline, { once: true });

    try {
      lifetime.abort();
      await Promise.race([expired.promise, handler.close()]);
    } finally {
      deadline.removeEventListener('abort', onDeadline);
    }
  };

  let closing: Promise<void> | undefined;
  const close: Release = (deadline) => {
    closing ??= Promise.resolve().then(() => closeBeforeDeadline(deadline));

    return closing;
  };

  return { dispatch, close };
}
