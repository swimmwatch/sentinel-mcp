interface RevocationStore {
  readonly revokeAccess: (cutoffSeconds: number) => void;
}

const millisecondsPerSecond = 1000;

/** End local access using the owner clock and a single durable repository operation. */
export function revokeAccess(store: RevocationStore, signal: AbortSignal): void {
  signal.throwIfAborted();
  store.revokeAccess(Math.floor(Date.now() / millisecondsPerSecond));
}
