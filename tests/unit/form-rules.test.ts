import { expect, it } from 'vitest';
import { defineForm, field } from '#src/forms/form';
import {
  customRule,
  fullMatch,
  maxCodePoints,
  maxUtf8Bytes,
  stringOptional,
  stringRequired,
  trim,
} from '#src/forms/rules';

import type { FormRule } from '#src/forms/form';

interface Input {
  readonly value: string;
}

function textForm<Context>(
  validators: readonly FormRule<string, Context>[],
  filter?: (value: string) => string,
) {
  return defineForm<Input, Context, Input, string>({
    keys: ['value'],
    fields: {
      value: {
        required: 'missing-value',
        nullCode: 'null-value',
        node: field<string, Context>({ filters: filter ? [filter] : [], validators }),
      },
    },
    clean: { issues: [], run: ({ value = 'not present' }) => ({ kind: 'accept', value }) },
  });
}

it('trims surrounding whitespace without changing internal spacing', () => {
  const form = textForm([], trim);

  expect(form.run({ value: '\t  two  words\u00A0\n' }, undefined, new AbortController().signal)).toEqual({
    kind: 'valid',
    value: 'two  words',
  });
});

it('allows a custom rule to normalize with the typed per-run context and report its declared code', () => {
  const rule = customRule<string, { readonly shelf: string }, 'missing-shelf'>(
    ['missing-shelf'],
    (value, { context, signal }) => {
      signal.throwIfAborted();
      if (context.shelf === '') return { kind: 'reject', issues: [{ code: 'missing-shelf' }] };
      return { kind: 'accept', value: `${context.shelf}:${value}` };
    },
  );
  const form = textForm([rule], trim);
  const { signal } = new AbortController();

  expect(form.run({ value: ' blue ' }, { shelf: 'top' }, signal)).toEqual({
    kind: 'valid',
    value: 'top:blue',
  });
  expect(form.run({ value: 'blue' }, { shelf: '' }, signal)).toMatchObject({
    kind: 'invalid',
    issues: [{ code: 'missing-shelf', path: ['value'] }],
  });
});

it('stops with an issue for whitespace-only strings without normalizing accepted strings', () => {
  const checked: string[] = [];
  const next = customRule<string, unknown, never>([], (value) => {
    checked.push(value);
    return { kind: 'accept', value };
  });
  const form = textForm([stringRequired('blank'), next]);
  const { signal } = new AbortController();

  expect(form.run({ value: '\u00A0\t\n' }, undefined, signal)).toMatchObject({
    kind: 'invalid',
    issues: [{ code: 'blank', path: ['value'] }],
  });
  expect(form.run({ value: '  blue\t' }, undefined, signal)).toEqual({ kind: 'valid', value: '  blue\t' });
  expect(checked).toEqual(['  blue\t']);
});

it('silently stops later validators only for a present exact empty string', () => {
  const form = textForm([stringOptional(), stringRequired('blank')]);
  const { signal } = new AbortController();

  expect(form.run({ value: '' }, undefined, signal)).toEqual({ kind: 'valid', value: '' });
  expect(form.run({ value: ' ' }, undefined, signal)).toMatchObject({
    kind: 'invalid',
    issues: [{ code: 'blank', path: ['value'] }],
  });
  expect(form.run({ value: 'blue' }, undefined, signal)).toEqual({ kind: 'valid', value: 'blue' });
});

it('counts UTF-8 bytes and accepts a string at the inclusive limit', () => {
  const form = textForm([maxUtf8Bytes(4, 'byte-limit')]);
  const { signal } = new AbortController();

  expect(form.run({ value: 'blue' }, undefined, signal)).toEqual({ kind: 'valid', value: 'blue' });
  expect(form.run({ value: '🎈' }, undefined, signal)).toEqual({ kind: 'valid', value: '🎈' });
  expect(form.run({ value: 'a🎈' }, undefined, signal)).toMatchObject({
    kind: 'invalid',
    issues: [{ code: 'byte-limit', path: ['value'] }],
  });
});

it('counts code points rather than UTF-16 units or graphemes', () => {
  const form = textForm([maxCodePoints(1, 'point-limit')]);
  const { signal } = new AbortController();

  expect(form.run({ value: '🎈' }, undefined, signal)).toEqual({ kind: 'valid', value: '🎈' });
  expect(form.run({ value: 'e\u0301' }, undefined, signal)).toMatchObject({
    kind: 'invalid',
    issues: [{ code: 'point-limit', path: ['value'] }],
  });
});

it.each([-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
  'rejects the unusable limit %s at declaration rather than treating it as invalid input',
  (limit) => {
    expect(() => maxUtf8Bytes(limit, 'byte-limit')).toThrow(
      expect.objectContaining({ code: 'invalid-form-rule-declaration' }),
    );
    expect(() => maxCodePoints(limit, 'point-limit')).toThrow(
      expect.objectContaining({ code: 'invalid-form-rule-declaration' }),
    );
  },
);

it('allows zero as a limit and preserves the empty result', () => {
  const form = textForm([maxUtf8Bytes(0, 'byte-limit'), maxCodePoints(0, 'point-limit')]);
  const { signal } = new AbortController();

  expect(form.run({ value: '' }, undefined, signal)).toEqual({ kind: 'valid', value: '' });
  expect(form.run({ value: 'x' }, undefined, signal)).toMatchObject({
    kind: 'invalid',
    issues: [
      { code: 'byte-limit', path: ['value'] },
      { code: 'point-limit', path: ['value'] },
    ],
  });
});

it.each([
  { source: 'a|atlas', full: 'ATLAS', short: 'a' },
  { source: '\\d|\\d{2}', full: '42', short: '4' },
])(
  'matches only the full input, tries a longer alternative, and reuses the same matcher ($source)',
  ({ source, full, short }) => {
    const form = textForm([fullMatch(new RegExp(source, 'iu'), 'format')]);
    const { signal } = new AbortController();

    expect(form.run({ value: full }, undefined, signal)).toEqual({ kind: 'valid', value: full });
    for (const value of [`${full}\n`, `x\n${full}`, `x${full}`, `${full}x`]) {
      expect(form.run({ value }, undefined, signal)).toMatchObject({
        kind: 'invalid',
        issues: [{ code: 'format', path: ['value'] }],
      });
    }
    expect(form.run({ value: short }, undefined, signal)).toEqual({ kind: 'valid', value: short });
    expect(form.run({ value: full }, undefined, signal)).toEqual({ kind: 'valid', value: full });
  },
);

it('does not let multiline anchors turn a line into a full match', () => {
  const form = textForm([fullMatch(/^atlas$/mu, 'format')]);
  const { signal } = new AbortController();

  expect(form.run({ value: 'atlas' }, undefined, signal)).toEqual({ kind: 'valid', value: 'atlas' });
  for (const value of ['atlas\n', 'x\natlas']) {
    expect(form.run({ value }, undefined, signal)).toMatchObject({
      kind: 'invalid',
      issues: [{ code: 'format', path: ['value'] }],
    });
  }
});

it('accepts a final newline only when the pattern consumes it', () => {
  const form = textForm([fullMatch(/a\n/u, 'format')]);

  expect(form.run({ value: 'a\n' }, undefined, new AbortController().signal)).toEqual({
    kind: 'valid',
    value: 'a\n',
  });
});

it('rejects global and sticky matcher declarations before a run', () => {
  expect(() => fullMatch(/a/gu, 'format')).toThrow(
    expect.objectContaining({ code: 'invalid-form-rule-declaration' }),
  );
  expect(() => fullMatch(/a/uy, 'format')).toThrow(
    expect.objectContaining({ code: 'invalid-form-rule-declaration' }),
  );
});
