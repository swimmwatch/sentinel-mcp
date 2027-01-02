import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { installPackedPackage } from '@tests/helpers/installed-package.js';
import { createWorkspace } from '@tests/helpers/workspace.js';
import lockfile from '../../package-lock.json' with { type: 'json' };
import manifest from '../../package.json' with { type: 'json' };

const requiredNodeRange = '>=24.15.0 <25.0.0';
const processTimeoutMs = 10_000;
const workspace = createWorkspace();
let installed: ReturnType<typeof installPackedPackage>;

beforeAll(() => {
  installed = installPackedPackage(workspace.root);
}, 60_000);

afterAll(() => {
  workspace.remove();
});

function queryNodeEngine(cwd: string, selector: string, version: string): unknown {
  const cli = process.env.npm_execpath;
  if (!cli) throw new Error('Run distribution tests through npm to provide npm_execpath');

  const query = `${selector}:semver(${version}, :attr(engines, [node]), satisfies)`;
  const options = [
    '--offline',
    '--ignore-scripts',
    '--no-audit',
    '--no-fund',
    '--cache',
    join(workspace.root, 'cache'),
  ];
  const result = spawnSync(process.execPath, [cli, 'query', query, ...options], {
    cwd,
    encoding: 'utf8',
    timeout: processTimeoutMs,
  });
  if (result.status !== 0) throw new Error('npm query failed to inspect Node.js engine metadata');
  return JSON.parse(result.stdout) as unknown;
}

test('declares the same Node.js range in the manifest, root lock entry, and packed package', () => {
  const packedManifestPath = join(installed.consumer, 'node_modules', manifest.name, 'package.json');
  const packedManifest: unknown = JSON.parse(readFileSync(packedManifestPath, 'utf8'));

  expect(manifest.engines.node).toBe(requiredNodeRange);
  expect(lockfile.packages[''].engines.node).toBe(requiredNodeRange);
  expect(packedManifest).toHaveProperty('engines.node', requiredNodeRange);
});

test.each([
  { version: '24.14.9', supported: false },
  { version: '24.15.0', supported: true },
  { version: '24.99.99', supported: true },
  { version: '25.0.0', supported: false },
])('matches synthetic Node.js $version: $supported', ({ version, supported }) => {
  const expectedMatches = supported ? 1 : 0;
  expect(queryNodeEngine('.', ':root', version), 'source manifest').toHaveLength(expectedMatches);
  expect(queryNodeEngine(installed.consumer, `#${manifest.name}`, version), 'packed manifest').toHaveLength(
    expectedMatches,
  );
});

test(`runs the offline-installed command on the real Node.js ${process.versions.node}`, () => {
  expect(queryNodeEngine(installed.consumer, `#${manifest.name}`, process.versions.node)).toHaveLength(1);

  const { status, stderr, stdout } = spawnSync(process.execPath, [installed.entry, '--version'], {
    cwd: installed.consumer,
    env: {},
    encoding: 'utf8',
    timeout: processTimeoutMs,
  });
  expect({ status, stderr, stdout }).toEqual({ status: 0, stderr: '', stdout: `${manifest.version}\n` });
});
