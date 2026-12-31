import { EventsExtension } from '@modelcontextprotocol/server/ext/events';
import type { Log } from '#src/logger';

/**
 * Create the registry of event types. One instance serves every connection and transport,
 * so a watcher publishes an event once and each matching subscription receives it.
 */
export function createEvents(log: Log): EventsExtension {
  return new EventsExtension({
    // Messages can quote event payloads, so only the error type is logged.
    onerror: (error) => {
      log('warn', 'events', 'events.error', { type: error.name });
    },
  });
}
