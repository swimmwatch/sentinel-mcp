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
