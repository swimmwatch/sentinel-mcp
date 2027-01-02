/** Must stop waiting when the deadline aborts. */
export type Release = (deadline: AbortSignal) => Promise<void> | void;

/** Valid only while the `run` callback is active. Await every acquisition. */
export interface ResourceScope {
  /** Register the release of an acquired resource. A failed acquisition cleans up after itself. */
  readonly acquire: (open: (signal: AbortSignal) => Promise<Release> | Release) => Promise<void>;
}

/** Holds every cleanup failure, preceded by the original error when the run failed too. */
export class CleanupError extends AggregateError {
  readonly code = 'cleanup_failed';

  constructor(errors: readonly unknown[]) {
    super(errors, 'Resource cleanup failed');
    this.name = 'CleanupError';
  }
}

async function releaseAll(releases: readonly Release[], timeoutMs: number): Promise<unknown[]> {
  const errors: unknown[] = [];
  const deadline = new AbortController();
  const expired = Promise.withResolvers<never>();
  // Expiry is reported through the race below, or not at all when cleanup finishes in time.
  expired.promise.catch(() => undefined);
  // AbortSignal.timeout() would let the process exit before the deadline.
  const timer = setTimeout(() => {
    const reason = new Error(`Cleanup exceeded ${String(timeoutMs)} ms`);
    deadline.abort(reason);
    expired.reject(reason);
  }, timeoutMs);

  for (const release of releases.toReversed()) {
    try {
      await Promise.race([release(deadline.signal), expired.promise]);
    } catch (error) {
      errors.push(error);
    }
  }
  clearTimeout(timer);

  return errors;
}

/**
 * Run one owner and release its resources in reverse order after success, failure or cancellation.
 * All releases share one time limit. A release that exceeds it is reported and the rest still run.
 */
export async function withResources(
  signal: AbortSignal,
  cleanupTimeoutMs: number,
  run: (scope: ResourceScope) => Promise<void>,
): Promise<void> {
  const releases: Release[] = [];
  const failures: unknown[] = [];
  try {
    await run({
      async acquire(open) {
        signal.throwIfAborted();
        releases.push(await open(signal));
      },
    });
  } catch (error) {
    failures.push(error);
  }

  const cleanupErrors = await releaseAll(releases, cleanupTimeoutMs);
  if (cleanupErrors.length > 0) throw new CleanupError([...failures, ...cleanupErrors]);

  if (failures.length > 0) throw failures[0];
}
