import { createHmac } from 'node:crypto';
import type { TestEventRecord } from '#src/events/test-event';

const millisecondsPerSecond = 1_000;
const secretPrefix = 'whsec_';

export interface SignedTestEvent {
  readonly body: string;
  readonly headers: Readonly<Record<string, string>>;
}

/** Sign one saved UTF-8 envelope with the current validated Standard Webhooks secret. */
export function signTestEvent(
  { eventId, body }: TestEventRecord,
  subscriptionId: string,
  { secret, observedAt }: { readonly secret: string; readonly observedAt: number },
): SignedTestEvent {
  const timestamp = String(Math.floor(observedAt / millisecondsPerSecond));
  const key = Buffer.from(secret.slice(secretPrefix.length), 'base64');
  const signature = createHmac('sha256', key)
    .update(`${eventId}.${timestamp}.`)
    .update(body, 'utf8')
    .digest('base64');

  return {
    body,
    headers: {
      'content-type': 'application/json',
      'x-mcp-subscription-id': subscriptionId,
      'webhook-id': eventId,
      'webhook-timestamp': timestamp,
      'webhook-signature': `v1,${signature}`,
    },
  };
}
