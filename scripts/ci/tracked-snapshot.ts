import { execFile } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { promisify } from 'node:util';

const gitTimeoutMs = 10_000;
const gitOutputLimit = 16 * 1024 * 1024;
const indexEntry = /^(?<mode>\d{6}) (?<object>[\da-f]{40}(?:[\da-f]{24})?) (?<stage>[0-3])\t(?<path>.+)$/su;
const unsafeSubtree =
  /^(?:\.git|\.local|\.cache|\.codegraph|\.ssh|\.aws|\.gnupg|\.kube|\.docker|node_modules)$/iu;
const unsafeFilename =
  /^(?:\.env(?:$|[._-])|\.envrc$|\.(?:git-credentials|htpasswd|netrc|npmrc|pypirc)$|id_(?:dsa|ecdsa|ed25519|rsa)(?:\.|$)|credentials(?:\.|$))|\.(?:env|key|pem|p12|pfx|ppk|jks|keystore|kdbx|tfstate)(?:$|\.)/iu;

function safePath(path: string): boolean {
  if (/[\\\p{Cc}\p{Cf}]/u.test(path)) return false;
  const parts = path.split('/');
  const folded = parts.map((part) => part.toLowerCase());
  if (folded.includes('.scratch')) {
    const [directory, task = ''] = parts;
    if (directory !== '.scratch' || parts.length < 3 || !/^snt-[1-9]\d*$/u.test(task)) return false;
    if (folded.includes('.scratch', 1)) return false;
  }
  if (folded[0] === '.agents' && folded[1] === 'worktrees') return false;
  return parts.every(
    (part) =>
      part !== '' && part !== '.' && part !== '..' && !unsafeSubtree.test(part) && !unsafeFilename.test(part),
  );
}

const exec = promisify(execFile);

async function git(root: string, args: string[], signal: AbortSignal): Promise<Buffer> {
  const { stdout } = await exec('git', ['-c', 'core.fsmonitor=false', ...args], {
    cwd: root,
    env: {
      PATH: process.env.PATH,
      GIT_CONFIG_GLOBAL: '/dev/null',
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_NO_LAZY_FETCH: '1',
      GIT_NO_REPLACE_OBJECTS: '1',
      GIT_TERMINAL_PROMPT: '0',
    },
    encoding: 'buffer',
    signal,
    killSignal: 'SIGKILL',
    timeout: gitTimeoutMs,
    maxBuffer: gitOutputLimit,
  });
  return stdout;
}

/** Copy only stage-zero Git blobs, without checkout filters or working tree reads. */
export async function writeTrackedSnapshot(
  root: string,
  destination: string,
  signal: AbortSignal,
): Promise<void> {
  const prefix = await git(root, ['rev-parse', '--show-prefix'], signal);
  if (prefix.toString('utf8') !== '\n') throw new Error('Expected the Git worktree root');
  const index = await git(root, ['ls-files', '--full-name', '--stage', '-z'], signal);
  const listing = new TextDecoder('utf-8', { fatal: true }).decode(index);
  if (!listing.endsWith('\0')) throw new Error('Empty or invalid Git index');

  const entries = listing
    .slice(0, -1)
    .split('\0')
    .map((entry) => {
      const fields = indexEntry.exec(entry)?.groups;
      if (!fields) throw new Error('Invalid Git index entry');
      const { mode, object, stage, path } = fields;
      if (mode !== '100644' && mode !== '100755') throw new Error('Unsupported tracked file type');
      if (stage !== '0' || !object || !path) throw new Error('Unmerged or invalid Git index entry');
      if (!safePath(path)) throw new Error('Protected or invalid tracked path');
      return { object, path };
    });

  for (const { object, path } of entries) {
    const blob = await git(root, ['cat-file', 'blob', object], signal);
    const file = join(destination, path);
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    writeFileSync(file, blob, { flag: 'wx', mode: 0o600 });
  }
}
