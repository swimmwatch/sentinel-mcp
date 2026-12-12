import { spawnSync } from 'node:child_process';
import { cpSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execPath } from 'node:process';
import { expect, test } from 'vitest';
import { temporaryWorkspace } from '@tests/helpers/workspace.js';
import manifest from '../../package.json' with { type: 'json' };

test('the compiled entry loads offline without the source tree or protocol noise', () => {
  const root = temporaryWorkspace();
  const dist = join(root, 'dist');
  cpSync('dist', dist, { recursive: true, verbatimSymlinks: true });
  const { type, imports } = manifest;
  writeFileSync(join(root, 'package.json'), JSON.stringify({ type, imports }));
  const files = readdirSync(dist, { recursive: true, encoding: 'utf8' });
  expect(files).toEqual(expect.arrayContaining(['index.js', 'index.d.ts', 'index.js.map', 'index.d.ts.map']));
  expect(files).not.toContain('tests');
  expect(files).not.toContain('scripts');

  const result = spawnSync(execPath, ['--input-type=module', '--eval', "import '#src/index'"], {
    cwd: root,
    env: {},
    encoding: 'utf8',
    timeout: 5000,
    maxBuffer: 65536,
  });
  expect(result.error).toBeUndefined();
  expect(result.status).toBe(0);
  expect(result.stdout).toBe('');
  expect(result.stderr).toBe('');
  expect(readdirSync(root).sort()).toEqual(['dist', 'package.json']);
});
