import {
  BAGGAGE_META_KEY,
  fromJsonSchema,
  INVALID_PARAMS,
  METHOD_NOT_FOUND,
  ProtocolError,
  type ServerCapabilities,
  type ServerExtension,
  type ServerExtensionContext,
  TRACEPARENT_META_KEY,
  TRACESTATE_META_KEY,
} from '@modelcontextprotocol/server';
import {
  EVENTS_LIST_METHOD,
  EVENTS_POLL_METHOD,
  EVENTS_STREAM_METHOD,
  EVENTS_SUBSCRIBE_METHOD,
  EVENTS_UNSUBSCRIBE_METHOD,
  EventsError,
  EventsExtension,
  type WebhookSubscriptionStore,
} from '@modelcontextprotocol/server/ext/events';

const webhookTtlMs = 24 * 60 * 60 * 1000;
const verificationFailed = -32_015;
const verificationReasons = new Set([
  'challenge_failed',
  'connection_refused',
  'http_4xx',
  'http_5xx',
  'timeout',
  'tls_error',
]);
const emptyArguments = { type: 'object', additionalProperties: false, properties: {} } as const;
const text = { type: 'string' } as const;
const metadata = {
  ...emptyArguments,
  properties: {
    progressToken: { anyOf: [text, { type: 'integer' }] },
    [TRACEPARENT_META_KEY]: text,
    [TRACESTATE_META_KEY]: text,
    [BAGGAGE_META_KEY]: text,
  },
} as const;
const subscription = { _meta: metadata, name: text, arguments: emptyArguments } as const;
const eventParams = {
  [EVENTS_LIST_METHOD]: { ...emptyArguments, properties: { _meta: metadata } },
  [EVENTS_SUBSCRIBE_METHOD]: {
    ...emptyArguments,
    required: ['name', 'delivery'],
    properties: {
      ...subscription,
      cursor: { type: 'null' },
      ttlMs: { anyOf: [{ type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER }, { type: 'null' }] },
      delivery: {
        ...emptyArguments,
        properties: { mode: { const: 'webhook' }, url: text, secret: text },
        required: ['mode', 'url', 'secret'],
      },
    },
  },
  [EVENTS_UNSUBSCRIBE_METHOD]: {
    ...emptyArguments,
    required: ['name', 'delivery'],
    properties: {
      ...subscription,
      delivery: { ...emptyArguments, properties: { url: text }, required: ['url'] },
    },
  },
} as const;

function verificationError(data: unknown) {
  const reason = typeof data === 'object' && data !== null && 'reason' in data ? data.reason : undefined;
  const safeReason =
    typeof reason === 'string' && verificationReasons.has(reason) ? reason : 'verification_failed';

  return {
    code: verificationFailed,
    message: 'Webhook endpoint verification failed',
    data: { reason: safeReason },
  };
}

/** Preserve only the fixed compatibility category when redacting the HTTP response. */
export function publicEventsError({ code, data }: { code: number; data?: unknown }) {
  return code === verificationFailed ? verificationError(data) : undefined;
}

function alreadyUnsubscribed({ kind, data }: EventsError): boolean {
  return (
    kind === 'notFound' &&
    typeof data === 'object' &&
    data !== null &&
    'kind' in data &&
    data.kind === 'subscription'
  );
}

/** Prepare HTTP-only validation and compatibility once, before attaching the pinned extension. */
export function createHttpEventsProtocol() {
  const methods = Object.entries(eventParams).map(
    ([method, schema]) => [method, fromJsonSchema(schema)] as const,
  );

  return (context: ServerExtensionContext): void => {
    for (const [method, schema] of methods) {
      context.use(method, async (request, requestContext, next) => {
        const { inputResponses, droppedInputResponseKeys, requestState } = requestContext.mcpReq;
        if (
          inputResponses !== undefined ||
          droppedInputResponseKeys !== undefined ||
          requestState() !== undefined
        ) {
          throw new ProtocolError(INVALID_PARAMS, 'Unexpected Events request state');
        }

        // The SDK lifts the wire envelope out of params; the operation DTO is strict, including child objects.
        const input = request.params === undefined && method === EVENTS_LIST_METHOD ? {} : request.params;
        const decoded = await schema['~standard'].validate(input);
        if (decoded.issues) throw new ProtocolError(INVALID_PARAMS, 'Invalid Events parameters');

        try {
          return await next(request, requestContext);
        } catch (error) {
          if (!(error instanceof EventsError)) throw error;

          if (method === EVENTS_UNSUBSCRIBE_METHOD && alreadyUnsubscribed(error)) return {};

          if (method === EVENTS_SUBSCRIBE_METHOD && error.kind === 'callbackEndpointError') {
            const safe = verificationError(error.data);
            throw new ProtocolError(safe.code, safe.message, safe.data);
          }

          throw error;
        }
      });
    }
    for (const method of [EVENTS_POLL_METHOD, EVENTS_STREAM_METHOD]) {
      context.use(method, () => {
        throw new ProtocolError(METHOD_NOT_FOUND, 'Events delivery mode is not supported');
      });
    }
  };
}

/** Prepare one closed registry for all admitted modern HTTP MCP requests. */
export function createHttpEvents(webhookStore: WebhookSubscriptionStore, principal: string) {
  const registry = new EventsExtension({
    getPrincipal: ({ http }) => (http?.authInfo ? principal : null),
    webhookStore,
    webhookTtlMs,
    // The pinned SDK needs a sender to advertise the webhook mode. No I/O is possible here.
    webhookSender: () => Promise.resolve({ error: 'connection_refused' }),
    onerror: () => undefined,
  });
  registry.registerEvent('server.test', {
    emitOnly: true,
    replay: false,
    delivery: { poll: false, push: false },
    inputSchema: fromJsonSchema(emptyArguments),
    payloadSchema: fromJsonSchema({
      type: 'object',
      properties: { summary: text },
      required: ['summary'],
      additionalProperties: false,
    }),
  });

  const setupProtocol = createHttpEventsProtocol();
  const extension: ServerExtension = {
    id: registry.id,
    setup(context) {
      setupProtocol(context);
      for (const method of [EVENTS_SUBSCRIBE_METHOD, EVENTS_UNSUBSCRIBE_METHOD]) {
        context.use(method, () => {
          // shortcut: callbacks stay closed until the exact HTTPS host/path policy is approved.
          throw new EventsError('forbidden', 'Callback destinations are not approved');
        });
      }
      registry.setup(context);
    },
  };
  const capabilities: ServerCapabilities & { events: object } = { events: {} };

  return { capabilities, extensions: [extension] };
}
