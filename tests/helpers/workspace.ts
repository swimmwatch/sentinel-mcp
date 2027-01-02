import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { onTestFinished } from 'vitest';

/** Create a temporary directory for a suite. The caller removes it. */
export function createWorkspace() {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'sentinel-mcp-'));
  const remove = () => {
    rmSync(root, { recursive: true, force: true, maxRetries: 3 });
  };
  return { root, remove };
}

/** Create a temporary directory that is removed when the current test finishes. */
export function temporaryWorkspace(): string {
  const { root, remove } = createWorkspace();
  onTestFinished(remove);
  return root;
}
