import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { expect, test } from 'vitest';
import { markdownLinks } from '@tests/helpers/markdown.js';
import manifest from '../../package.json' with { type: 'json' };

const root = resolve('.');
const guidePatterns = ['*.md', '.github/**/*.md', 'docs/**/*.md', 'tests/**/*.md'];
const guides = globSync(guidePatterns).map((path) => path.replaceAll(sep, '/'));
const externalLink = /^[a-z][a-z\d+.-]*:/iu;

function isBroken(guide: string, destination: string): boolean {
  const [path = ''] = destination.split('#');
  if (path === '' || externalLink.test(path)) return false;
  const target = resolve(dirname(guide), decodeURIComponent(path));
  const leavesRepository = relative(root, target).startsWith('..');
  return leavesRepository || !existsSync(target);
}

test('discovers the project guides', () => {
  expect(guides).toEqual(expect.arrayContaining(['AGENTS.md', 'README.md', 'tests/README.md']));
});

test.each(guides)('%s links to existing repository files', (guide) => {
  const links = markdownLinks(readFileSync(guide, 'utf8'));
  expect(links.filter(({ destination }) => isBroken(guide, destination))).toEqual([]);
});

test.each(guides)('%s names existing npm scripts', (guide) => {
  const mentioned = readFileSync(guide, 'utf8').matchAll(/\bnpm run ([\w:-]+)/gu);
  const scripts = Array.from(mentioned, ([, script]) => script);
  expect(scripts.filter((script) => script && !(script in manifest.scripts))).toEqual([]);
});
