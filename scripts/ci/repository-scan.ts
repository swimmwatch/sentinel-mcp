import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { withPinnedTool } from '#scripts/ci/pinned-tool';
import { writeTrackedSnapshot } from '#scripts/ci/tracked-snapshot';

const version = '0.77.0';
// Published in trivy_0.77.0_checksums.txt on the official release.
const tool = {
  name: 'trivy',
  releaseUrl: `https://github.com/aquasecurity/trivy/releases/download/v${version}`,
  archives: {
    'linux-x64': {
      asset: `trivy_${version}_Linux-64bit.tar.gz`,
      sha256: 'c9504e6ff8184b91e8e7266c84ad8538f76347f1e5488e07cb083855883cd9a6',
    },
    'linux-arm64': {
      asset: `trivy_${version}_Linux-ARM64.tar.gz`,
      sha256: 'fd74c0251b136a68532f1cdbe38c3a52c2da1b4f11b0b81f643babfbc36ca595',
    },
    'darwin-x64': {
      asset: `trivy_${version}_macOS-64bit.tar.gz`,
      sha256: '80418b41b3371b2013a28d438f6051e0d430ba6619a71efb4bcb423b367fdfd7',
    },
    'darwin-arm64': {
      asset: `trivy_${version}_macOS-ARM64.tar.gz`,
      sha256: '83a0ed9b360e31c07b9bdfed3dadea01136f83fbe3b7f6f57112b2aa033783c5',
    },
  },
};

const trivyArgs = [
  'fs',
  '--config=',
  '--ignorefile=',
  '--secret-config=',
  '--disable-telemetry',
  '--skip-version-check',
  '--no-progress',
  '--offline-scan',
  '--checks-bundle-repository',
  'ghcr.io/aquasecurity/trivy-checks:2',
  '--scanners',
  'secret,misconfig,license',
  '--misconfig-scanners',
  'dockerfile,kubernetes',
  '--pkg-types',
  'library',
  '--include-dev-deps',
  '--license-full',
  '--severity',
  'HIGH,CRITICAL',
  '--format',
  'json',
  '--exit-code',
  '3',
  '--timeout',
  '2m',
];

const scannerTimeoutMs = 130_000;
const scannerOutputLimit = 16 * 1024 * 1024;
const findingExit = 3;
const failures = {
  BUNDLE_UNAVAILABLE: 'required Trivy checks bundle unavailable',
  SNAPSHOT_FAILED: 'unsafe or unreadable Git index',
} as const;
// These exact dev-only lint packages are not shipped. Revisit on any version or usage change.
const licenseExceptions = new Map([
  ['eslint-plugin-sonarjs', '4.2.3'],
  ['@sonarsource/analyzer-commons-configurations', '2.31.0-5284'],
]);
const lockfile = 'package-lock.json';
const acceptedLicense = 'LGPL-3.0-only';

interface ScanResult {
  readonly status: 0 | 1 | 2;
  readonly stdout: string;
  readonly stderr: string;
}

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('INVALID_REPORT');
  return Object.fromEntries(Object.entries(value));
}

function records(value: unknown): Record<string, unknown>[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error('INVALID_REPORT');
  return value.map(record);
}

function referencesRuntimePackage(metadata: Record<string, unknown>, name: string): boolean {
  if (metadata.dev === true) return false;
  for (const field of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
    const dependencies = metadata[field];
    if (dependencies === undefined) continue;
    for (const [dependency, reference] of Object.entries(record(dependencies))) {
      if (dependency === name || reference === `npm:${name}`) return true;
      if (typeof reference === 'string' && reference.startsWith(`npm:${name}@`)) return true;
    }
  }
  return false;
}

function verifiedDevExceptions(target: string): Set<string> {
  const allowed = new Set<string>();
  try {
    const parsed: unknown = JSON.parse(readFileSync(join(target, lockfile), 'utf8'));
    const lock = record(parsed);
    if (lock.lockfileVersion !== 3) return allowed;
    const packages = Object.entries(record(lock.packages)).map(([path, value]) => ({
      path,
      metadata: record(value),
    }));
    // Trivy's license finding has a package name but no version. Decline ambiguous aliases, links and duplicates.
    if (packages.some(({ metadata }) => metadata.link === true)) return allowed;
    for (const [name, version] of licenseExceptions) {
      const path = `node_modules/${name}`;
      const matches = packages.filter(
        (pkg) => pkg.path === path || pkg.path.endsWith(`/${path}`) || pkg.metadata.name === name,
      );
      const [match] = matches;
      if (matches.length !== 1 || match?.path !== path) continue;
      const meta = match.metadata;
      if (meta.dev !== true || meta.version !== version || meta.license !== acceptedLicense) continue;
      if (meta.name !== undefined && meta.name !== name) continue;
      if (packages.some(({ metadata }) => referencesRuntimePackage(metadata, name))) continue;
      allowed.add(name);
    }
  } catch {
    // Missing or malformed lockfile metadata never authorizes an exception.
  }
  return allowed;
}

function countLicenseExceptions(result: Record<string, unknown>, allowed: Set<string>): number {
  if (result.Target !== lockfile || result.Class !== 'license') return 0;
  let excluded = 0;
  for (const finding of records(result.Licenses)) {
    if (finding.FilePath !== lockfile || finding.Name !== acceptedLicense || finding.Severity !== 'HIGH')
      continue;
    if (finding.Category !== 'restricted' || typeof finding.PkgName !== 'string') continue;
    if (allowed.delete(finding.PkgName)) excluded++;
  }
  return excluded;
}

function requireChecksBundle(cache: string, stderr: string): void {
  // Trivy 0.77 may exit successfully after replacing a failed OCI pull with embedded checks.
  if (stderr.includes('Falling back to embedded checks')) throw new Error('BUNDLE_UNAVAILABLE');
  try {
    const policy = join(cache, 'policy');
    const metadata: unknown = JSON.parse(readFileSync(join(policy, 'metadata.json'), 'utf8'));
    const { MajorVersion, Digest } = record(metadata);
    if (MajorVersion !== 2 || typeof Digest !== 'string') throw new Error('Invalid checks metadata');
    if (!/^sha256:[a-f\d]{64}$/u.test(Digest)) throw new Error('Invalid checks digest');
    const contents = readdirSync(join(policy, 'content'), { recursive: true, withFileTypes: true });
    const checksPresent = contents.some((entry) => entry.isFile() && entry.name.endsWith('.rego'));
    if (!checksPresent) throw new Error('Missing checks policies');
  } catch (cause) {
    throw new Error('BUNDLE_UNAVAILABLE', { cause });
  }
}

function count(value: unknown, misconfiguration = false): number {
  const findings = records(value);
  for (const { Severity, Status } of findings) {
    if (Severity !== 'HIGH' && Severity !== 'CRITICAL') throw new Error('INVALID_REPORT');
    if (misconfiguration && Status !== 'FAIL') throw new Error('INVALID_REPORT');
  }
  return findings.length;
}

function reportScan(output: string, status: number, target: string): ScanResult {
  const parsed: unknown = JSON.parse(output);
  const { SchemaVersion, ArtifactType, Trivy, Results } = record(parsed);
  if (SchemaVersion !== 2 || ArtifactType !== 'filesystem') throw new Error('INVALID_REPORT');
  if (record(Trivy).Version !== version) throw new Error('INVALID_REPORT');
  let secrets = 0;
  let misconfigurations = 0;
  let licenses = 0;
  let excludedLicenses = 0;
  const allowed = verifiedDevExceptions(target);
  for (const result of records(Results)) {
    if (typeof result.Target !== 'string' || result.Vulnerabilities !== undefined)
      throw new Error('INVALID_REPORT');
    secrets += count(result.Secrets);
    misconfigurations += count(result.Misconfigurations, true);
    licenses += count(result.Licenses);
    excludedLicenses += countLicenseExceptions(result, allowed);
  }
  const findings = secrets + misconfigurations + licenses > 0;
  if (findings !== (status === findingExit)) throw new Error('INCONSISTENT_REPORT');
  const remainingLicenses = licenses - excludedLicenses;
  return {
    status: secrets + misconfigurations + remainingLicenses > 0 ? 1 : 0,
    stdout: `Repository scan: secrets=${secrets} misconfigurations=${misconfigurations} licenses=${remainingLicenses} (HIGH/CRITICAL); license exceptions=${excludedLicenses}\n`,
    stderr: '',
  };
}

function runTrivy(binary: string, workspace: string, cache: string, target: string, signal: AbortSignal) {
  return new Promise<{ stdout: string; stderr: string; status: number }>((resolve, reject) => {
    let output: { stdout: string; stderr: string } | undefined;
    let failure: Error | undefined;
    const child = execFile(
      binary,
      [...trivyArgs, '--cache-dir', cache, target],
      {
        cwd: workspace,
        env: { HOME: workspace, TMPDIR: workspace, XDG_CONFIG_HOME: workspace },
        encoding: 'utf8',
        signal,
        killSignal: 'SIGKILL',
        timeout: scannerTimeoutMs,
        maxBuffer: scannerOutputLimit,
      },
      (error, stdout, stderr) => {
        if (error && error.code !== findingExit) failure = error;
        else output = { stdout, stderr };
      },
    );
    // On abort or overflow execFile reports an error before the child closes.
    child.once('close', (status) => {
      if (!output || (status !== 0 && status !== findingExit)) {
        reject(new Error('SCANNER_FAILED', { cause: failure }));
      } else {
        resolve({ ...output, status });
      }
    });
  });
}

async function runScan(root: string, signal: AbortSignal): Promise<ScanResult> {
  const workspace = mkdtempSync(resolve(tmpdir(), 'sentinel-scan-'));
  try {
    const target = join(workspace, 'snapshot');
    mkdirSync(target, { mode: 0o700 });
    try {
      await writeTrackedSnapshot(root, target, signal);
    } catch (cause) {
      throw new Error('SNAPSHOT_FAILED', { cause });
    }

    const cache = join(workspace, 'trivy-cache');
    const scan = await withPinnedTool(
      tool,
      (binary) => runTrivy(binary, workspace, cache, target, signal),
      join(root, '.cache', 'tools'),
      signal,
    );
    signal.throwIfAborted();
    requireChecksBundle(cache, scan.stderr);
    if (/^\S+\t(?:ERROR|FATAL)\t/mu.test(scan.stderr)) throw new Error('SCANNER_FAILED');
    return reportScan(scan.stdout, scan.status, target);
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
}

/** Run the repository gate and return only public diagnostics and its exit status. */
export async function scanRepository(root: string, signal: AbortSignal): Promise<ScanResult> {
  try {
    return await runScan(root, signal);
  } catch (error) {
    const code = error instanceof Error ? error.message : '';
    let reason = 'Trivy execution failed';
    if (signal.aborted) reason = 'cancelled';
    else if (code === 'SNAPSHOT_FAILED' || code === 'BUNDLE_UNAVAILABLE') reason = failures[code];
    return { status: 2, stdout: '', stderr: `Repository scan failed: ${reason}.\n` };
  }
}
