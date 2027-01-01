import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import process from 'node:process';
import { expect, test, vi } from 'vitest';
import { fetchVerified, runTool, withPinnedTool } from '#scripts/ci/pinned-tool';
import { temporaryWorkspace } from '@tests/helpers/workspace.js';

const url = 'https://example.invalid/releases/tool.tar.gz';
const content = 'synthetic archive';
const sha256 = '74a06ea6113b7f98d70ba2286ddaa21a9a17e25ed2bb8736a823dbc46177eb44';

function respondWith(body: string, status = 200) {
  return vi.fn(() => Promise.resolve(new Response(body, { status })));
}

test('stores a matching download and reuses it without another request', async () => {
  const directory = join(temporaryWorkspace(), 'tools');
  const download = respondWith(content);

  const archive = await fetchVerified(url, sha256, directory, download);
  await fetchVerified(url, sha256, directory, download);

  expect(readFileSync(archive, 'utf8')).toBe(content);
  expect(readdirSync(directory)).toEqual(['tool.tar.gz']);
  expect(download).toHaveBeenCalledOnce();
});

test('replaces a cached archive that no longer matches the checksum', async () => {
  const directory = temporaryWorkspace();
  const archive = join(directory, 'tool.tar.gz');
  writeFileSync(archive, 'tampered');

  await fetchVerified(url, sha256, directory, respondWith(content));

  expect(readFileSync(archive, 'utf8')).toBe(content);
});

test.each([
  ['a wrong checksum', respondWith('tampered'), 'Checksum mismatch'],
  ['an HTTP error', respondWith('missing', 404), 'HTTP 404'],
])('rejects %s without leaving an archive', async (_case, download, message) => {
  const directory = temporaryWorkspace();

  await expect(fetchVerified(url, sha256, directory, download)).rejects.toThrow(message);

  expect(existsSync(join(directory, 'tool.tar.gz'))).toBe(false);
});

test('removes its partial download if installing the verified archive fails', async () => {
  const directory = temporaryWorkspace();
  const download = () => {
    mkdirSync(join(directory, 'tool.tar.gz'));
    return Promise.resolve(new Response(content));
  };

  await expect(fetchVerified(url, sha256, directory, download)).rejects.toThrow();

  expect(readdirSync(directory)).toEqual(['tool.tar.gz']);
});

// The pinned releases support Linux and macOS, where the fixture can be a shell script.
test.skipIf(process.platform === 'win32').each([
  ['0', true],
  ['3', false],
])('runs the archived tool and maps exit code %s to %s', async (exitCode, passed) => {
  const cache = temporaryWorkspace();
  const asset = 'fixture.tar.gz';
  writeFileSync(join(cache, 'fixture'), '#!/bin/sh\nexit "$1"\n', { mode: 0o755 });
  execFileSync('tar', ['-czf', asset, 'fixture'], { cwd: cache });
  const archive = readFileSync(join(cache, asset));
  const release = { asset, sha256: createHash('sha256').update(archive).digest('hex') };
  const archives = { [`${process.platform}-${process.arch}`]: release };
  const tool = { name: 'fixture', releaseUrl: 'https://example.invalid', args: [exitCode], archives };

  expect(await runTool(tool, cache)).toBe(passed);
  expect(readdirSync(cache).sort()).toEqual(['fixture', asset]);
});

test('rejects a platform without a pinned release', async () => {
  const tool = { name: 'fixture', releaseUrl: 'https://example.invalid', args: [], archives: {} };

  await expect(runTool(tool, temporaryWorkspace())).rejects.toThrow('No pinned fixture release');
});

test.skipIf(process.platform === 'win32')(
  'lets a caller capture a verified tool without leaking its output',
  async () => {
    const cache = temporaryWorkspace();
    const asset = 'fixture.tar.gz';
    writeFileSync(
      join(cache, 'fixture'),
      '#!/bin/sh\nprintf "synthetic output"\nprintf "synthetic diagnostic" >&2\nexit 3\n',
      {
        mode: 0o755,
      },
    );
    execFileSync('tar', ['-czf', asset, 'fixture'], { cwd: cache });
    const archive = readFileSync(join(cache, asset));
    const release = { asset, sha256: createHash('sha256').update(archive).digest('hex') };
    const archives = { [`${process.platform}-${process.arch}`]: release };
    const tool = { name: 'fixture', releaseUrl: 'https://example.invalid', archives };

    const cwd = join(cache, ...Array<string>(20).fill('sandbox'));
    mkdirSync(cwd, { recursive: true });
    vi.stubEnv('TAR_OPTIONS', '--sentinel-fixture-not-a-tar-option');
    const result = await withPinnedTool(
      tool,
      (binary) => spawnSync(binary, { cwd, encoding: 'utf8' }),
      relative(process.cwd(), cache),
    );

    expect(result).toMatchObject({ status: 3, stdout: 'synthetic output', stderr: 'synthetic diagnostic' });
    expect(readdirSync(cache).sort()).toEqual(['fixture', asset, 'sandbox']);
  },
);
