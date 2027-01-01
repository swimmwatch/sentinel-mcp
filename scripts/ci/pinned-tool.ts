import { execFile, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import process from 'node:process';
import { promisify } from 'node:util';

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
const exec = promisify(execFile);

function removeOwnedDirectory(directory: string, primary?: { cause: unknown }): void {
  try {
    rmSync(directory, { recursive: true, force: true, maxRetries: 2, retryDelay: 50 });
  } catch (cleanup) {
    if (!primary) throw cleanup;
    throw new AggregateError([primary.cause, cleanup], 'Pinned tool operation and cleanup failed', {
      cause: cleanup,
    });
  }
}

async function inTemporaryDirectory<T>(prefix: string, use: (directory: string) => T): Promise<Awaited<T>> {
  const directory = mkdtempSync(prefix);
  let primary: { cause: unknown } | undefined;
  try {
    return await use(directory);
  } catch (cause) {
    primary = { cause };
    throw cause;
  } finally {
    removeOwnedDirectory(directory, primary);
  }
}

async function extract(
  archive: string,
  directory: string,
  name: string,
  signal?: AbortSignal,
): Promise<void> {
  const operation = exec('tar', ['-xzf', resolve(archive), '-C', directory, name], {
    cwd: directory,
    env: { PATH: process.env.PATH },
    timeout: extractionTimeoutMs,
    killSignal: 'SIGKILL',
    signal,
  });
  const closed = new Promise<void>((resolve) => {
    operation.child.once('close', () => resolve());
  });
  try {
    await operation;
  } finally {
    await closed;
  }
}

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
  return inTemporaryDirectory(join(directory, 'release-'), (staging) => {
    const partial = join(staging, 'archive.partial');
    writeFileSync(partial, content, { flag: 'wx' });
    renameSync(partial, archive);
    return archive;
  });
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
  return inTemporaryDirectory(resolve(cache, `${tool.name}-`), async (directory) => {
    await extract(archive, directory, tool.name, signal);
    signal?.throwIfAborted();
    return use(join(directory, tool.name));
  });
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
