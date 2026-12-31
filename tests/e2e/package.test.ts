import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { expect, test } from 'vitest';
import { temporaryWorkspace } from '@tests/helpers/workspace.js';

interface PackedPackage {
  readonly filename: string;
  readonly files: readonly { readonly path: string }[];
}

const packagedFile = /^(?:dist\/.+|LICENSE|README\.md|package\.json)$/u;

function runNode(args: readonly string[], cwd: string, env: NodeJS.ProcessEnv) {
  return spawnSync(process.execPath, args, { cwd, env, encoding: 'utf8', timeout: 30_000 });
}

function runNpm(args: readonly string[], cwd: string, cache: string): string {
  const cli = process.env.npm_execpath;
  if (!cli) throw new Error('Run distribution tests through npm to provide npm_execpath');
  const options = ['--offline', '--ignore-scripts', '--no-audit', '--no-fund', '--cache', cache];
  const result = runNode([cli, ...args, ...options], cwd, process.env);
  if (result.status !== 0) throw new Error(`npm ${args.join(' ')} failed:\n${result.stderr}`);
  return result.stdout;
}

test('the packed module installs offline and loads without protocol noise', () => {
  const workspace = temporaryWorkspace();
  const cache = join(workspace, 'cache');
  const consumer = join(workspace, 'consumer');
  mkdirSync(consumer);
  writeFileSync(join(consumer, 'package.json'), '{"private":true,"type":"module"}\n');

  const packOutput = runNpm(['pack', '--json', '--pack-destination', workspace], '.', cache);
  const [packed] = JSON.parse(packOutput) as PackedPackage[];
  const files = packed?.files.map(({ path }) => path) ?? [];
  expect(files).toEqual(expect.arrayContaining(['dist/index.js', 'dist/index.d.ts', 'package.json']));
  expect(files.filter((file) => !packagedFile.test(file))).toEqual([]);

  runNpm(['install', join(workspace, packed?.filename ?? '')], consumer, cache);
  const entry = "import 'sentinel-mcp/dist/index.js'";
  const result = runNode(['--input-type=module', '--eval', entry], consumer, {});
  expect(result).toMatchObject({ status: 0, stdout: '', stderr: '' });
});
