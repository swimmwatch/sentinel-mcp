import { EventsExtension } from '@modelcontextprotocol/server/ext/events';
import type { Log } from '#src/diagnostics/logger';

/** Create the empty Events registry for the stdio adapter. */
export function createEvents(log: Log): EventsExtension {
  return new EventsExtension({
    // Messages can quote event payloads, so only the error type is logged.
    onerror: (error) => {
      log('warn', 'events', 'events.error', { type: error.name });
    },
  });
}
