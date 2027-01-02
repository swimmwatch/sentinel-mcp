import { globSync, readFileSync } from 'node:fs';
import { sep } from 'node:path';
import { expect, test } from 'vitest';

test('the stdio image allowlist names every runtime source file explicitly', () => {
  const allowlist = readFileSync('.dockerignore', 'utf8')
    .split(/\r?\n/u)
    .filter((line) => line.startsWith('!src/'))
    .map((line) => line.slice(1));
  const sources = globSync('src/**/*.ts').map((file) => file.replaceAll(sep, '/'));

  expect(sources).toContain('src/cli.ts');
  expect(allowlist.toSorted()).toEqual(sources.toSorted());
});
