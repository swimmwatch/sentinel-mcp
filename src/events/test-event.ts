import { createHash } from 'node:crypto';

export const testEventName = 'server.test';
export const testEventPayloadSchema = {
  type: 'object',
  properties: { summary: { type: 'string' } },
  required: ['summary'],
  additionalProperties: false,
} as const;
const summary = 'Test Event recorded.';
const maxBodyBytes = 262_144;
const lastDateTimeMs = 253_402_300_799_999;
const envelopeFields = ['eventId', 'name', 'timestamp', 'data', 'cursor'] as const;

export function validTestEventTime(at: number): boolean {
  return Number.isSafeInteger(at) && at >= 0 && at <= lastDateTimeMs;
}

export interface TestEventRecord {
  readonly eventId: string;
  readonly name: typeof testEventName;
  readonly occurredAt: number;
  readonly body: string;
}

function recordObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false;

  const prototype: unknown = Object.getPrototypeOf(value);

  return prototype === Object.prototype || prototype === null;
}

function hasExactKeys(value: Record<string, unknown>, expected: readonly string[]): boolean {
  const keys = Object.keys(value);

  return keys.length === expected.length && expected.every((key) => keys.includes(key));
}

/** Validate the technical Event for this occurrence using the registered name and payload contract. */
export function validTestEventEnvelope(value: unknown, occurredAt: number): boolean {
  if (!recordObject(value) || !hasExactKeys(value, envelopeFields)) return false;

  const { eventId, name, timestamp, data, cursor } = value;
  if (name !== testEventName || cursor !== null || typeof eventId !== 'string') return false;

  if (!/^[\da-f]{64}$/u.test(eventId) || !validTestEventTime(occurredAt)) return false;

  const occurrence = new Date(occurredAt).toISOString();
  if (timestamp !== occurrence || !recordObject(data)) return false;

  return (
    hasExactKeys(data, testEventPayloadSchema.required) &&
    typeof data.summary === testEventPayloadSchema.properties.summary.type
  );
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
  const envelope = { eventId, name: testEventName, timestamp, data: { summary }, cursor: null };
  if (!validTestEventEnvelope(envelope, occurredAt)) return undefined;

  const body = JSON.stringify(envelope);
  if (new TextEncoder().encode(body).byteLength > maxBodyBytes) return undefined;

  return { eventId, name: testEventName, occurredAt, body };
}
