import { expect, test } from 'vitest';
import { createLogger, type LogLevel, logLevels } from '@/diagnostics/logger.js';

function capture(threshold: LogLevel) {
  const lines: string[] = [];
  const log = createLogger(threshold, (line) => lines.push(line));
  return { lines, log };
}

test.each([
  ['debug', ['debug', 'info', 'warn', 'error']],
  ['info', ['info', 'warn', 'error']],
  ['error', ['error']],
] as const)('threshold %s keeps %j', (threshold, expected) => {
  const { lines, log } = capture(threshold);
  for (const level of logLevels) log(level, 'test', 'test.event');
  expect(lines.map((line) => (JSON.parse(line) as { level: string }).level)).toEqual(expected);
});

test('writes one line with standard fields that a caller cannot override', () => {
  const { lines, log } = capture('info');
  log('info', 'server', 'server.started', { event: 'forged', level: 'debug', note: 'two\nlines', count: 2 });

  expect(lines).toHaveLength(1);
  expect(lines[0]?.indexOf('\n')).toBe((lines[0]?.length ?? 0) - 1);
  expect(JSON.parse(lines[0] ?? '')).toEqual({
    time: expect.stringMatching(/^\d{4}-\d\d-\d\dT[\d:.]+Z$/u) as string,
    level: 'info',
    component: 'server',
    event: 'server.started',
    note: 'two\nlines',
    count: 2,
  });
});
