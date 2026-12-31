import { expect, test } from 'vitest';
import { markdownLinks } from '@tests/helpers/markdown.js';

test('finds inline, bracketed and reference links but skips fenced code', () => {
  const text = [
    'See [a](one.md) and [b](<two words.md#part>).',
    '```md',
    '[ignored](missing.md)',
    '~~~',
    '```',
    '[c]: three.md',
  ].join('\n');

  expect(markdownLinks(text)).toEqual([
    { line: 1, destination: 'one.md' },
    { line: 1, destination: 'two words.md#part' },
    { line: 6, destination: 'three.md' },
  ]);
});
