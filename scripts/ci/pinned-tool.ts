import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import process from 'node:process';

interface ReleaseArchive {
  readonly asset: string;
  readonly sha256: string;
}

interface ToolRelease {
  readonly name: string;
  readonly releaseUrl: string;
  readonly archives: Readonly<Record<string, ReleaseArchive>>;
}

export interface PinnedTool extends ToolRelease {
  readonly args: readonly string[];
}

const cacheDirectory = '.cache/tools';
const downloadTimeoutMs = 120_000;
const extractionTimeoutMs = 30_000;

function digest(content: Uint8Array): string {
  return createHash('sha256').update(content).digest('hex');
}

/** Return a cached or downloaded archive whose content matches the pinned checksum. */
export async function fetchVerified(
  url: string,
  sha256: string,
  directory: string,
  download: (url: string, init: RequestInit) => Promise<Response> = fetch,
  signal?: AbortSignal,
): Promise<string> {
  signal?.throwIfAborted();
  const archive = join(directory, basename(url));
  if (existsSync(archive)) {
    const cached = readFileSync(archive);
    if (digest(cached) === sha256) return archive;
  }

  const timeout = AbortSignal.timeout(downloadTimeoutMs);
  const response = await download(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
  if (!response.ok) throw new Error(`Download failed with HTTP ${String(response.status)}: ${url}`);
  const content = new Uint8Array(await response.arrayBuffer());
  signal?.throwIfAborted();
  if (digest(content) !== sha256) throw new Error(`Checksum mismatch: ${url}`);

  mkdirSync(directory, { recursive: true });
  const partial = `${archive}.${String(process.pid)}.partial`;
  writeFileSync(partial, content);
  renameSync(partial, archive);
  return archive;
}

/** Use a verified executable only while its extracted copy exists. */
export async function withPinnedTool<T>(
  tool: ToolRelease,
  use: (binary: string) => T,
  cache = cacheDirectory,
  signal?: AbortSignal,
): Promise<Awaited<T>> {
  const platform = `${process.platform}-${process.arch}`;
  const release = tool.archives[platform];
  if (!release) throw new Error(`No pinned ${tool.name} release for ${platform}`);

  const archive = await fetchVerified(
    `${tool.releaseUrl}/${release.asset}`,
    release.sha256,
    cache,
    fetch,
    signal,
  );
  // Extract from the verified archive on every run instead of trusting an old binary.
  const directory = mkdtempSync(resolve(cache, `${tool.name}-`));
  try {
    execFileSync('tar', ['-xzf', archive, '-C', directory, tool.name], {
      stdio: 'pipe',
      timeout: extractionTimeoutMs,
      killSignal: 'SIGKILL',
    });
    signal?.throwIfAborted();
    return await use(join(directory, tool.name));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

/** Run one pinned release from its verified archive and report whether it passed. */
export function runTool(tool: PinnedTool, cache = cacheDirectory): Promise<boolean> {
  return withPinnedTool(
    tool,
    (binary) => {
      const { error, status } = spawnSync(binary, tool.args, { stdio: 'inherit' });
      if (error) throw error;
      process.stdout.write(`${tool.name}: exit ${String(status)}\n`);
      return status === 0;
    },
    cache,
  );
}
