import { createHmac } from 'node:crypto';
import type { TestEventRecord } from '#src/events/test-event';

const millisecondsPerSecond = 1_000;
const secretPrefix = 'whsec_';

export interface SignedTestEvent {
  readonly body: string;
  readonly headers: Readonly<Record<string, string>>;
}

function versionedSignature(secret: string, prefix: string, body: string): string {
  const key = Buffer.from(secret.slice(secretPrefix.length), 'base64');
  const signature = createHmac('sha256', key).update(prefix).update(body, 'utf8').digest('base64');

  return `v1,${signature}`;
}

/** Sign one saved UTF-8 envelope with the keys allowed by the subscription owner. */
export function signTestEvent(
  { eventId, body }: TestEventRecord,
  subscriptionId: string,
  {
    secret,
    previousSecret,
    observedAt,
  }: { readonly secret: string; readonly previousSecret: string | undefined; readonly observedAt: number },
): SignedTestEvent {
  const timestamp = String(Math.floor(observedAt / millisecondsPerSecond));
  const prefix = `${eventId}.${timestamp}.`;
  const signatures = [versionedSignature(secret, prefix, body)];
  if (previousSecret !== undefined) signatures.push(versionedSignature(previousSecret, prefix, body));

  return {
    body,
    headers: {
      'content-type': 'application/json',
      'x-mcp-subscription-id': subscriptionId,
      'webhook-id': eventId,
      'webhook-timestamp': timestamp,
      'webhook-signature': signatures.join(' '),
    },
  };
}
