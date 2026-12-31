import type { Rule } from 'eslint';

interface SyntaxNode {
  readonly type: string;
  readonly [key: string]: unknown;
}

interface Finding {
  readonly node: SyntaxNode;
  readonly messageId: 'chainedLookup' | 'nestedCall';
}

const callTypes = new Set(['CallExpression', 'NewExpression']);
const deferredTypes = new Set(['ArrowFunctionExpression', 'ClassExpression', 'FunctionExpression']);
const wrapperTypes = new Set([
  'ChainExpression',
  'TSAsExpression',
  'TSNonNullExpression',
  'TSSatisfiesExpression',
]);

function isSyntaxNode(value: unknown): value is SyntaxNode {
  return typeof value === 'object' && value !== null && 'type' in value;
}

function isComputedReceiver(value: unknown): boolean {
  let receiver = value;
  while (isSyntaxNode(receiver) && wrapperTypes.has(receiver.type)) receiver = receiver.expression;
  if (!isSyntaxNode(receiver)) return false;
  const isSubscript = receiver.type === 'MemberExpression' && receiver.computed === true;
  return isSubscript || callTypes.has(receiver.type);
}

function findComplexOperand(root: SyntaxNode, visitorKeys: Record<string, readonly string[]>) {
  const pending = [{ node: root, insideCall: false }];
  for (let current = pending.pop(); current; current = pending.pop()) {
    const { node, insideCall } = current;
    // A callback runs later, so its body is not part of this condition.
    if (deferredTypes.has(node.type)) continue;

    const isCall = callTypes.has(node.type);
    if (isCall && insideCall) return { node, messageId: 'nestedCall' } satisfies Finding;
    const isChained = node.type === 'MemberExpression' && isComputedReceiver(node.object);
    if (isChained) return { node, messageId: 'chainedLookup' } satisfies Finding;

    const keys = visitorKeys[node.type] ?? [];
    const children = keys.flatMap((key) => node[key]).filter(isSyntaxNode);
    pending.push(...children.reverse().map((child) => ({ node: child, insideCall: insideCall || isCall })));
  }
  return undefined;
}

/** Require named results instead of nested calls or chained lookups inside `&&` and `||`. */
export const compoundConditions: Rule.RuleModule = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      nestedCall: 'Separate the nested call from the compound condition.',
      chainedLookup: 'Separate the chained lookup from the compound condition.',
    },
  },
  create(context) {
    const reported = new Set<SyntaxNode>();
    return {
      LogicalExpression(logical) {
        if (logical.operator === '??') return;
        const root = logical as unknown as SyntaxNode;
        const finding = findComplexOperand(root, context.sourceCode.visitorKeys);
        if (!finding || reported.has(finding.node)) return;
        reported.add(finding.node);
        context.report({ node: finding.node as unknown as Rule.Node, messageId: finding.messageId });
      },
    };
  },
};
