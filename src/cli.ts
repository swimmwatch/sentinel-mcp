#!/usr/bin/env node
import process from 'node:process';
import { runCommand } from '#src/command/run-command';

const forcedExitDelayMs = 1000;
const shutdown = new AbortController();
const requestStop = () => shutdown.abort();

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  // Keep the handler installed so another signal cannot bypass cleanup.
  process.on(signal, requestStop);
}
// A host that closed stderr must not interrupt cleanup.
process.stderr.on('error', () => undefined);

process.exitCode = await runCommand({
  args: process.argv.slice(2),
  env: process.env,
  signal: shutdown.signal,
  stdin: process.stdin,
  stdout: process.stdout,
  stderr: process.stderr,
});

// The process ends by itself unless a leaked resource keeps it alive.
setTimeout(() => {
  process.exit(process.exitCode === 0 ? 1 : process.exitCode);
}, forcedExitDelayMs).unref();
