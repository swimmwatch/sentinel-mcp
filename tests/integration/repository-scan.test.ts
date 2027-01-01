import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { expect, test } from 'vitest';
import { temporaryWorkspace } from '@tests/helpers/workspace.js';
import manifest from '../../package.json' with { type: 'json' };

const safeReport = { SchemaVersion: 2, Trivy: { Version: '0.77.0' }, ArtifactType: 'filesystem' };
const skipUpdate = 'TRIVY_SKIP_CHECK_UPDATE';
const fixtureProgram = `
    import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
    import { join } from 'node:path';
    const args = process.argv.slice(2);
    const cache = args[args.indexOf('--cache-dir') + 1];
    const target = args.at(-1);
    if (args[0] !== 'fs' || !args.includes('secret,misconfig,license') || !args.includes('HIGH,CRITICAL')) process.exit(9);
    if (process.env[${JSON.stringify(skipUpdate)}] || !args.includes('--config=') || !args.includes('--ignorefile=')) process.exit(6);
    if (readFileSync(join(target, 'ordinary.txt'), 'utf8') !== 'staged text') process.exit(8);
    if (existsSync(join(target, 'untracked.txt')) || existsSync(join(target, 'ignored.txt'))) process.exit(7);
    function checks(withPolicy = true) {
      mkdirSync(join(cache, 'policy', 'content'), { recursive: true });
      writeFileSync(join(cache, 'policy', 'metadata.json'), JSON.stringify({ MajorVersion: 2, Digest: 'sha256:' + 'a'.repeat(64) }));
      if (withPolicy) writeFileSync(join(cache, 'policy', 'content', 'fixture.rego'), 'package fixture');
    }
`;

function fixture(scanner: string) {
  const root = temporaryWorkspace();
  const tmp = join(root, 'tmp');
  mkdirSync(tmp);
  const gitEnv = {
    ...process.env,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    NODE_DISABLE_COMPILE_CACHE: '1',
    TMPDIR: tmp,
    [skipUpdate]: 'true',
  };
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, env: gitEnv, stdio: 'pipe' });
  git('init', '--quiet', '--template=');
  writeFileSync(join(root, 'ordinary.txt'), 'staged text');
  writeFileSync(join(root, '.gitignore'), 'ignored.txt\n');
  git('add', '--', 'ordinary.txt', '.gitignore');
  writeFileSync(join(root, 'ordinary.txt'), 'unstaged edit');
  writeFileSync(join(root, 'untracked.txt'), 'untracked');
  writeFileSync(join(root, 'ignored.txt'), 'ignored');

  // Substitute only the external executable; never add a production bypass for the archive pin.
  cpSync(new URL('../../scripts/ci', import.meta.url), join(root, 'scripts', 'ci'), { recursive: true });
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({
      type: 'module',
      scripts: manifest.scripts,
      imports: { ...manifest.imports, '#scripts/ci/pinned-tool': './pinned-tool-double.mjs' },
    }),
  );
  writeFileSync(
    join(root, 'pinned-tool-double.mjs'),
    "export function withPinnedTool(_tool, use) { return use(new URL('./fixture-trivy.mjs', import.meta.url).pathname); }\n",
  );
  writeFileSync(join(root, 'fixture-trivy.mjs'), `#!${process.execPath}\n${fixtureProgram}\n${scanner}`, {
    mode: 0o700,
  });
  const run = () =>
    spawnSync('npm', ['run', 'scan:repository'], {
      cwd: root,
      env: gitEnv,
      encoding: 'utf8',
      timeout: 10_000,
    });
  return { git, root, run, tmp };
}

function emit(report: unknown): string {
  return `console.log(${JSON.stringify(JSON.stringify(report))});`;
}

const clean = `checks(); ${emit(safeReport)}`;

test.skipIf(process.platform === 'win32')(
  'accepts a clean staged snapshot, not unstaged, untracked or ignored data',
  () => {
    const { run } = fixture(clean);

    const result = run();

    expect(result.status).toBe(0);
    expect(result.stdout).toContain(
      'Repository scan: secrets=0 misconfigurations=0 licenses=0 (HIGH/CRITICAL)',
    );
    expect(result.stderr).toBe('');
  },
);

const marker = 'synthetic-private-value';

test.skipIf(process.platform === 'win32').each([
  [
    'Secrets',
    { Severity: 'CRITICAL', RuleID: 'fixture-secret', Match: marker },
    'secrets=1 misconfigurations=0 licenses=0',
  ],
  [
    'Misconfigurations',
    { Severity: 'HIGH', Status: 'FAIL', CauseMetadata: { Code: marker } },
    'secrets=0 misconfigurations=1 licenses=0',
  ],
  [
    'Licenses',
    { Severity: 'HIGH', Category: 'restricted', Name: marker },
    'secrets=0 misconfigurations=0 licenses=1',
  ],
])('blocks %s findings and prints only counts on the public streams', (kind, finding, counts) => {
  const report = { ...safeReport, Results: [{ Target: marker, [kind]: [finding] }] };
  const { run } = fixture(
    `checks(); ${emit(report)} console.error(${JSON.stringify(marker)}); process.exitCode = 3;`,
  );

  const result = run();

  expect(result.status).toBe(1);
  expect(result.stdout).toContain(`Repository scan: ${counts} (HIGH/CRITICAL)`);
  expect(`${result.stdout}${result.stderr}`).not.toContain(marker);
});

test.skipIf(process.platform === 'win32').each([
  ['missing bundle', ''],
  ['empty bundle directory with metadata', 'checks(false);'],
  [
    'embedded fallback even with partial cache data',
    `checks(); console.error('Falling back to embedded checks', ${JSON.stringify(marker)});`,
  ],
])('fails closed with %s even if Trivy reports a clean scan', (_case, setup) => {
  const { run } = fixture(`${setup} ${emit(safeReport)}`);

  const result = run();

  expect(result.status).toBe(2);
  expect(result.stderr).toBe('Repository scan failed: required Trivy checks bundle unavailable.\n');
  expect(result.stdout).not.toContain('secrets=0');
});

test.skipIf(process.platform === 'win32').each([
  ['damaged JSON', `console.log(${JSON.stringify(marker)});`],
  ['mismatched exit and report', `${emit(safeReport)} process.exitCode = 3;`],
  [
    'scan engine error with a clean report',
    `${emit(safeReport)} console.error('2027-01-01T00:00:00Z\tERROR\t' + ${JSON.stringify(marker)});`,
  ],
])('fails without exposing details for %s', (_case, scanner) => {
  const { run } = fixture(`checks(); ${scanner}`);

  const result = run();

  expect(result.status).toBe(2);
  expect(result.stderr).toBe('Repository scan failed: Trivy execution failed.\n');
  expect(result.stdout).not.toContain(marker);
  expect(result.stdout).not.toContain('secrets=0');
});

test.skipIf(process.platform === 'win32')('refuses staged symlinks before running the scanner', () => {
  const { git, root, run } = fixture(clean);
  symlinkSync('untracked.txt', join(root, 'staged-link'));
  git('add', '--', 'staged-link');

  const result = run();

  expect(result.status).toBe(2);
  expect(result.stderr).toBe('Repository scan failed: unsafe or unreadable Git index.\n');
  expect(result.stdout).not.toContain('staged-link');
});

test.skipIf(process.platform === 'win32')('cleans the scan workspace and fails on cancellation', () => {
  const { run, tmp } = fixture(`${clean} process.kill(process.ppid, 'SIGTERM');`);

  const result = run();

  expect(result.status).toBe(2);
  expect(result.stderr).toBe('Repository scan failed: cancelled.\n');
  expect(readdirSync(tmp)).toEqual([]);
});

test.skipIf(process.platform === 'win32')(
  'refuses a staged credential path without opening a working file',
  () => {
    const { git, run } = fixture(clean);
    const object = git('rev-parse', ':ordinary.txt').toString('utf8').trim();
    git('update-index', '--add', '--cacheinfo', `100644,${object},private/.env`);

    const result = run();

    expect(result.status).toBe(2);
    expect(result.stderr).toBe('Repository scan failed: unsafe or unreadable Git index.\n');
    expect(result.stdout).not.toContain('private/.env');
  },
);

const acceptedPackage = 'eslint-plugin-sonarjs';
const acceptedLicense = 'LGPL-3.0-only';
const acceptedVersion = '4.2.3';
const licenseFinding = {
  Severity: 'HIGH',
  Category: 'restricted',
  PkgName: acceptedPackage,
  Name: acceptedLicense,
  FilePath: 'package-lock.json',
};

test.skipIf(process.platform === 'win32').each([
  {
    name: 'the documented development package',
    dev: true,
    version: acceptedVersion,
    license: acceptedLicense,
    pkgName: acceptedPackage,
    status: 0,
  },
  {
    name: 'a production occurrence',
    dev: false,
    version: acceptedVersion,
    license: acceptedLicense,
    pkgName: acceptedPackage,
    status: 1,
  },
  {
    name: 'a dev-marked entry referenced by production',
    dev: true,
    version: acceptedVersion,
    license: acceptedLicense,
    pkgName: acceptedPackage,
    runtime: { [acceptedPackage]: acceptedVersion },
    status: 1,
  },
  {
    name: 'a new version',
    dev: true,
    version: '4.2.4',
    license: acceptedLicense,
    pkgName: acceptedPackage,
    status: 1,
  },
  {
    name: 'an unknown package',
    dev: true,
    version: acceptedVersion,
    license: acceptedLicense,
    pkgName: 'some-other-package',
    status: 1,
  },
  {
    name: 'a different license',
    dev: true,
    version: acceptedVersion,
    license: 'GPL-3.0-only',
    pkgName: acceptedPackage,
    status: 1,
  },
])(
  'uses only the exact development exception for $name',
  ({ dev, version, license, pkgName, runtime, status }) => {
    const report = {
      ...safeReport,
      Results: [
        {
          Target: 'package-lock.json',
          Class: 'license',
          Licenses: [{ ...licenseFinding, PkgName: pkgName, Name: license }],
        },
      ],
    };
    const { git, root, run } = fixture(`checks(); ${emit(report)} process.exitCode = 3;`);
    writeFileSync(
      join(root, 'package-lock.json'),
      JSON.stringify({
        lockfileVersion: 3,
        packages: { '': { dependencies: runtime }, [`node_modules/${pkgName}`]: { version, license, dev } },
      }),
    );
    git('add', '--', 'package-lock.json');

    const result = run();

    expect(result.status).toBe(status);
    expect(result.stdout).toContain(
      status === 0
        ? 'licenses=0 (HIGH/CRITICAL); license exceptions=1'
        : 'licenses=1 (HIGH/CRITICAL); license exceptions=0',
    );
  },
);

test.skipIf(process.platform === 'win32')(
  'never applies a license exception to a secret or misconfiguration',
  () => {
    const report = {
      ...safeReport,
      Results: [
        { Target: 'package-lock.json', Class: 'license', Licenses: [licenseFinding] },
        { Target: 'package-lock.json', Secrets: [{ ...licenseFinding, RuleID: 'fixture-secret' }] },
        { Target: 'package-lock.json', Misconfigurations: [{ ...licenseFinding, Status: 'FAIL' }] },
      ],
    };
    const { git, root, run } = fixture(`checks(); ${emit(report)} process.exitCode = 3;`);
    writeFileSync(
      join(root, 'package-lock.json'),
      JSON.stringify({
        lockfileVersion: 3,
        packages: {
          '': {},
          [`node_modules/${acceptedPackage}`]: {
            version: acceptedVersion,
            license: acceptedLicense,
            dev: true,
          },
        },
      }),
    );
    git('add', '--', 'package-lock.json');

    const result = run();

    expect(result.status).toBe(1);
    expect(result.stdout).toContain(
      'secrets=1 misconfigurations=1 licenses=0 (HIGH/CRITICAL); license exceptions=1',
    );
  },
);
