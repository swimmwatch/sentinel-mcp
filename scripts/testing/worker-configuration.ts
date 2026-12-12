export function workerConfiguration(cpus: number, ci: string | undefined) {
  return {
    pool: 'forks',
    isolate: true,
    fileParallelism: true,
    maxWorkers: ci === 'true' || ci === '1' ? cpus : Math.min(4, cpus),
  } as const;
}
