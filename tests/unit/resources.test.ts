import { afterEach, expect, test, vi } from 'vitest';
import { CleanupError, type Release, withResources } from '@/lifecycle/resources.js';

const timeoutMs = 1000;

afterEach(() => {
  vi.useRealTimers();
});

function recorder() {
  const events: string[] = [];
  const open = (name: string) => (): Release => {
    events.push(`open ${name}`);
    return () => {
      events.push(`close ${name}`);
    };
  };
  return { events, open };
}

test('releases resources once in reverse order after success', async () => {
  const { events, open } = recorder();
  await withResources(new AbortController().signal, timeoutMs, async ({ acquire }) => {
    await acquire(open('a'));
    await acquire(open('b'));
    events.push('run');
  });
  expect(events).toEqual(['open a', 'open b', 'run', 'close b', 'close a']);
});

test('rolls back earlier resources when a later start stage fails', async () => {
  const { events, open } = recorder();
  const failure = new Error('synthetic start failure');
  const result = withResources(new AbortController().signal, timeoutMs, async ({ acquire }) => {
    await acquire(open('a'));
    await acquire(() => Promise.reject(failure));
    events.push('unreachable');
  });
  await expect(result).rejects.toBe(failure);
  expect(events).toEqual(['open a', 'close a']);
});

test('refuses new resources after a stop and releases one that was still opening', async () => {
  const { events, open } = recorder();
  const stop = new AbortController();
  const gate = Promise.withResolvers<Release>();
  const result = withResources(stop.signal, timeoutMs, async ({ acquire }) => {
    await acquire(() => gate.promise);
    await acquire(open('late'));
  });

  stop.abort();
  gate.resolve(() => {
    events.push('close opening');
  });

  await expect(result).rejects.toBe(stop.signal.reason);
  expect(events).toEqual(['close opening']);
});

test('keeps the original error when cleanup fails and still releases the rest', async () => {
  const { events, open } = recorder();
  const failure = new Error('synthetic run failure');
  const cleanupFailure = new Error('synthetic cleanup failure');
  const result = withResources(new AbortController().signal, timeoutMs, async ({ acquire }) => {
    await acquire(open('a'));
    await acquire(() => () => Promise.reject(cleanupFailure));
    throw failure;
  });

  await expect(result).rejects.toBeInstanceOf(CleanupError);
  await expect(result).rejects.toMatchObject({ errors: [failure, cleanupFailure] });
  expect(events).toEqual(['open a', 'close a']);
});

test('reports a release that exceeds the shared limit and does not wait for it', async () => {
  vi.useFakeTimers();
  const { events, open } = recorder();
  let deadline: AbortSignal | undefined;
  const result = withResources(new AbortController().signal, timeoutMs, async ({ acquire }) => {
    await acquire(open('a'));
    await acquire(() => (signal) => {
      deadline = signal;
      return new Promise(() => undefined);
    });
  });
  const failure = result.catch((error: unknown) => error);

  await vi.advanceTimersByTimeAsync(timeoutMs);

  expect(await failure).toMatchObject({
    code: 'cleanup_failed',
    errors: [{ message: 'Cleanup exceeded 1000 ms' }],
  });
  expect(deadline?.aborted).toBe(true);
  expect(events).toEqual(['open a', 'close a']);
});
