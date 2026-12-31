import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import process from 'node:process';

interface ReleaseArchive {
  readonly asset: string;
  readonly sha256: string;
}

export interface PinnedTool {
  readonly name: string;
  readonly releaseUrl: string;
  readonly args: readonly string[];
  readonly archives: Readonly<Record<string, ReleaseArchive>>;
}

const cacheDirectory = '.cache/tools';
const downloadTimeoutMs = 120_000;

function digest(content: Uint8Array): string {
  return createHash('sha256').update(content).digest('hex');
}

/** Return a cached or downloaded archive whose content matches the pinned checksum. */
export async function fetchVerified(
  url: string,
  sha256: string,
  directory: string,
  download: (url: string, init: RequestInit) => Promise<Response> = fetch,
): Promise<string> {
  const archive = join(directory, basename(url));
  if (existsSync(archive)) {
    const cached = readFileSync(archive);
    if (digest(cached) === sha256) return archive;
  }

  const response = await download(url, { signal: AbortSignal.timeout(downloadTimeoutMs) });
  if (!response.ok) throw new Error(`Download failed with HTTP ${String(response.status)}: ${url}`);
  const content = new Uint8Array(await response.arrayBuffer());
  if (digest(content) !== sha256) throw new Error(`Checksum mismatch: ${url}`);

  mkdirSync(directory, { recursive: true });
  const partial = `${archive}.${String(process.pid)}.partial`;
  writeFileSync(partial, content);
  renameSync(partial, archive);
  return archive;
}

/** Run one pinned release from its verified archive and report whether it passed. */
export async function runTool(tool: PinnedTool, cache = cacheDirectory): Promise<boolean> {
  const platform = `${process.platform}-${process.arch}`;
  const release = tool.archives[platform];
  if (!release) throw new Error(`No pinned ${tool.name} release for ${platform}`);

  const archive = await fetchVerified(`${tool.releaseUrl}/${release.asset}`, release.sha256, cache);
  // Extract from the verified archive on every run instead of trusting an old binary.
  const directory = mkdtempSync(join(cache, `${tool.name}-`));
  try {
    execFileSync('tar', ['-xzf', archive, '-C', directory, tool.name]);
    const { error, status } = spawnSync(join(directory, tool.name), tool.args, { stdio: 'inherit' });
    if (error) throw error;
    process.stdout.write(`${tool.name}: exit ${String(status)}\n`);
    return status === 0;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
