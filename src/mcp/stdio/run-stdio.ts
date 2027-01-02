import type { Writable } from 'node:stream';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import type { Log } from '#src/diagnostics/logger';
import { serve } from '#src/mcp/stdio/connection';
import { createEvents } from '#src/mcp/stdio/events';

export interface StdioStreams {
  readonly stdin: NodeJS.ReadStream;
  readonly stdout: Writable;
}

export function runStdio({ stdin, stdout }: StdioStreams, log: Log, signal: AbortSignal): Promise<void> {
  const transport = new StdioServerTransport(stdin, stdout);

  return serve({ events: createEvents(log), log, signal, transport });
}
