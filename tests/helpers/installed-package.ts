import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import manifest from '../../package.json' with { type: 'json' };

interface PackedPackage {
  readonly filename: string;
  readonly files: readonly { readonly path: string }[];
}

interface Lockfile {
  readonly packages: Readonly<Record<string, { readonly dev?: boolean }>>;
}

function runNpm(args: readonly string[], cwd: string, cache: string): string {
  const cli = process.env.npm_execpath;
  if (!cli) throw new Error('Run distribution tests through npm to provide npm_execpath');
  const options = ['--offline', '--ignore-scripts', '--no-audit', '--no-fund', '--cache', cache];
  const result = spawnSync(process.execPath, [cli, ...args, ...options], { cwd, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`npm ${args.join(' ')} failed:\n${result.stderr}`);
  return result.stdout;
}

/** Copy only locked runtime packages, so a missing runtime dependency fails the installation. */
function copyRuntimeDependencies(target: string): void {
  const lockfile = JSON.parse(readFileSync('package-lock.json', 'utf8')) as Lockfile;
  for (const [path, { dev }] of Object.entries(lockfile.packages)) {
    if (path !== '' && !dev) cpSync(path, join(target, path), { recursive: true });
  }
}

/** Pack the built module and install it offline in a separate project. */
export function installPackedPackage(workspace: string) {
  const cache = join(workspace, 'cache');
  const consumer = join(workspace, 'consumer');
  mkdirSync(consumer);
  writeFileSync(join(consumer, 'package.json'), '{"private":true,"type":"module"}\n');

  const packOutput = runNpm(['pack', '--json', '--pack-destination', workspace], '.', cache);
  const [packed] = JSON.parse(packOutput) as PackedPackage[];
  if (!packed) throw new Error('npm pack did not describe a package');
  copyRuntimeDependencies(consumer);
  runNpm(['install', join(workspace, packed.filename)], consumer, cache);

  const root = join(consumer, 'node_modules', manifest.name);
  const files = packed.files.map(({ path }) => path);
  return { consumer, files, entry: join(root, manifest.bin['sentinel-mcp']) };
}
