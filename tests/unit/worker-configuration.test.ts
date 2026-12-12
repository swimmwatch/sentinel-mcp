import { expect, test } from 'vitest';
import { workerConfiguration } from '#scripts/testing/worker-configuration';

test.each([
  { cpus: 2, ci: undefined, expected: 2 },
  { cpus: 12, ci: 'false', expected: 4 },
  { cpus: 12, ci: 'true', expected: 12 },
  { cpus: 8, ci: '1', expected: 8 },
])('uses $expected isolated workers for $cpus CPUs and CI=$ci', ({ cpus, ci, expected }) => {
  expect(workerConfiguration(cpus, ci)).toEqual({
    pool: 'forks',
    isolate: true,
    fileParallelism: true,
    maxWorkers: expected,
  });
});
