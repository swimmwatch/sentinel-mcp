import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { expect, test } from 'vitest';
import manifest from '../../package.json' with { type: 'json' };

const guides = ['README.md', 'AGENTS.md', 'CONTRIBUTING.md', 'SECURITY.md', 'tests/README.md'];

test.each(guides)('%s points to existing local files and npm scripts', (file) => {
  const text = readFileSync(file, 'utf8');
  const links = Array.from(
    text.matchAll(/\]\([^)\s]+\)/gu),
    ([link]) => link.slice(2, -1).split('#')[0] ?? '',
  );
  const localLinks = links.filter((link) => link.length > 0 && !link.includes('://'));
  expect(localLinks.length).toBeGreaterThan(0);
  expect(localLinks.filter((link) => !existsSync(resolve(dirname(file), link)))).toEqual([]);
  for (const [, script] of text.matchAll(/\bnpm run ([\w:-]+)/gu)) {
    expect(Object.keys(manifest.scripts)).toContain(script);
  }
});
