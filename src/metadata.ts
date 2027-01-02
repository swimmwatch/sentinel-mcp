import { readFileSync } from 'node:fs';

interface PackageManifest {
  readonly name: string;
  readonly version: string;
}

const manifestFile = new URL('../package.json', import.meta.url);

export const metadata = JSON.parse(readFileSync(manifestFile, 'utf8')) as PackageManifest;

export const mcpIdentity = { name: metadata.name, title: 'Sentinel MCP', version: metadata.version } as const;
