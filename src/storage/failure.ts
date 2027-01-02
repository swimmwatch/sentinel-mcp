type StorageCode = 'storage_busy' | 'storage_unusable' | 'storage_write_failed';

/** Fixed storage categories; the original failure is private and is never logged. */
export class StorageError extends Error {
  readonly code: StorageCode;

  constructor(code: StorageCode, cause?: unknown) {
    super(code, { cause });
    this.name = 'StorageError';
    this.code = code;
  }
}

/** Durable failure at the owned transaction boundary; neither failure acknowledges a write. */
export class StorageWriteError extends StorageError {
  readonly outcome: 'not_committed' | 'unknown';

  constructor(outcome: StorageWriteError['outcome'], cause: unknown) {
    super('storage_write_failed', cause);
    this.outcome = outcome;
  }
}
