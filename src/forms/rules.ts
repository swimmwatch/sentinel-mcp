import type { FormRule } from '#src/forms/form';

class RuleDeclarationError extends Error {
  readonly code = 'invalid-form-rule-declaration';
}

export function trim(value: string): string {
  return value.trim();
}

export function customRule<Value, Context, Code extends string>(
  codes: readonly Code[],
  run: FormRule<Value, Context, Code>['run'],
): FormRule<Value, Context, Code> {
  return { codes, run };
}

export function stringRequired<Code extends string>(code: Code): FormRule<string, unknown, Code> {
  return customRule([code], (value) => {
    if (value.trim() === '') return { kind: 'stop', issues: [{ code }] };

    return { kind: 'accept', value };
  });
}

export function stringOptional(): FormRule<string, unknown, never> {
  return customRule([], (value) => {
    if (value === '') return { kind: 'stop' };

    return { kind: 'accept', value };
  });
}

export function maxUtf8Bytes<Code extends string>(
  limit: number,
  code: Code,
): FormRule<string, unknown, Code> {
  checkLimit(limit);
  const encoder = new TextEncoder();

  return customRule([code], (value) => {
    if (encoder.encode(value).byteLength > limit) return { kind: 'reject', issues: [{ code }] };

    return { kind: 'accept', value };
  });
}

export function maxCodePoints<Code extends string>(
  limit: number,
  code: Code,
): FormRule<string, unknown, Code> {
  checkLimit(limit);

  return customRule([code], (value) => {
    if ([...value].length > limit) return { kind: 'reject', issues: [{ code }] };

    return { kind: 'accept', value };
  });
}

function checkLimit(limit: number): void {
  const integer = Number.isSafeInteger(limit);
  if (!integer || limit < 0)
    throw new RuleDeclarationError('String limit must be a nonnegative safe integer');
}

/** Use only developer-declared ECMAScript patterns with a bounded input. */
export function fullMatch<Code extends string>(pattern: RegExp, code: Code): FormRule<string, unknown, Code> {
  if (pattern.global || pattern.sticky)
    throw new RuleDeclarationError('String matcher must not be global or sticky');

  // Absolute boundaries keep multiline local to the supplied pattern. The matcher can backtrack across alternatives.
  const matcher = new RegExp(String.raw`(?<![\s\S])(?:${pattern.source})(?![\s\S])`, pattern.flags);

  return customRule([code], (value) => {
    if (!matcher.test(value)) return { kind: 'reject', issues: [{ code }] };

    return { kind: 'accept', value };
  });
}
