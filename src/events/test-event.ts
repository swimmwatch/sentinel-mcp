import { createHash } from 'node:crypto';

export const testEventName = 'server.test';
const summary = 'Test Event recorded.';
const maxBodyBytes = 262_144;
const lastDateTimeMs = 253_402_300_799_999;

export function validTestEventTime(at: number): boolean {
  return Number.isSafeInteger(at) && at >= 0 && at <= lastDateTimeMs;
}

export interface TestEventRecord {
  readonly eventId: string;
  readonly name: typeof testEventName;
  readonly occurredAt: number;
  readonly body: string;
}

function validPayload(data: unknown): data is { readonly summary: typeof summary } {
  if (typeof data !== 'object' || data === null || !('summary' in data)) return false;

  const keys = Object.keys(data);

  return keys.length === 1 && data.summary === summary;
}

export function createTestEvent(
  installationId: string,
  sequence: number,
  occurredAt: number,
): TestEventRecord | undefined {
  if (!/^[\da-f]{32}$/u.test(installationId)) return undefined;

  if (!Number.isSafeInteger(sequence) || sequence < 1 || !validTestEventTime(occurredAt)) return undefined;

  const eventId = createHash('sha256')
    .update(`sentinel:event:${testEventName}:${installationId}:${String(sequence)}`)
    .digest('hex');
  const timestamp = new Date(occurredAt).toISOString();
  const data: unknown = { summary };
  if (!validPayload(data)) return undefined;

  const body = JSON.stringify({ eventId, name: testEventName, timestamp, data, cursor: null });
  if (new TextEncoder().encode(body).byteLength > maxBodyBytes) return undefined;

  return { eventId, name: testEventName, occurredAt, body };
}
