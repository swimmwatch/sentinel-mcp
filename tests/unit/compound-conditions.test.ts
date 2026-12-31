import { Linter } from 'eslint';
import { expect, test } from 'vitest';
import { compoundConditions } from '#scripts/lint/compound-conditions';

const linter = new Linter();
const plugins = { sentinel: { rules: { 'compound-conditions': compoundConditions } } };

function findings(code: string): (string | undefined)[] {
  const messages = linter.verify(code, { plugins, rules: { 'sentinel/compound-conditions': 'error' } });
  return messages.map(({ messageId, message }) => messageId ?? message);
}

test.each([
  'if (isReady && isOpen(file)) run();',
  'if (!list.includes(item) || item.length > 0) run();',
  'if (check(read(file))) run();',
  'const name = read(parse(file)) ?? fallback;',
  'const ready = items.length > 0 && items.every((item) => check(read(item)));',
  'if (isReady && config.limits.size > 1) run();',
])('accepts %s', (code) => {
  expect(findings(code)).toEqual([]);
});

test.each([
  ['if (isReady && check(read(file))) run();', ['nestedCall']],
  ['if (isReady || new Set(read(file)).size) run();', ['chainedLookup']],
  ['const ok = isReady && response.headers().get(name);', ['chainedLookup']],
  ['while (isReady && headers[key].value) run();', ['chainedLookup']],
  ['if (isReady && (response?.headers()).size) run();', ['chainedLookup']],
  ['if (isReady && isOpen && check(read(file))) run();', ['nestedCall']],
  ['if (a(b(1)) && c(d(2))) run();', ['nestedCall']],
])('rejects %s', (code, expected) => {
  expect(findings(code)).toEqual(expected);
});
