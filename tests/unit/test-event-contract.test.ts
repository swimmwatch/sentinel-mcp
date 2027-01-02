import { expect, test } from 'vitest';
import { validTestEventEnvelope } from '@/events/test-event.js';

const occurredAt = 1_800_000_000_000;
const envelope = {
  eventId: 'abcd'.repeat(16),
  name: 'server.test',
  timestamp: '2027-01-15T08:00:00.000Z',
  data: { summary: 'Test Event recorded.' },
  cursor: null,
};

test('accepts the exact generated Event shape for its UTC occurrence', () => {
  expect(validTestEventEnvelope(envelope, occurredAt)).toBe(true);
});

test.each([
  ['empty identity', { ...envelope, eventId: '' }],
  ['malformed identity', { ...envelope, eventId: 'x'.repeat(64) }],
  ['different Event type', { ...envelope, name: 'other.event' }],
  ['replay cursor', { ...envelope, cursor: 'synthetic-replay' }],
  [
    'absent cursor',
    { eventId: envelope.eventId, name: envelope.name, timestamp: envelope.timestamp, data: envelope.data },
  ],
  ['extra envelope field', { ...envelope, watcher: 'synthetic-watcher' }],
  ['missing summary', { ...envelope, data: {} }],
  ['non-string summary', { ...envelope, data: { summary: 1 } }],
  ['extra payload field', { ...envelope, data: { ...envelope.data, source: 'synthetic-source' } }],
] as const)('rejects a generated Event with %s', (_case, candidate) => {
  expect(validTestEventEnvelope(candidate, occurredAt)).toBe(false);
});
