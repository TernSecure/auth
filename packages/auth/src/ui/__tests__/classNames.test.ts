import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { cn } from '../../lib/utils';

const UI_DIR = fileURLToPath(new URL('..', import.meta.url));

/** `tern` marks the root element. Every other class is `tern:` followed by variants and the utility. */
const isValidClass = (name: string) =>
  name === 'tern' || (name.startsWith('tern:') && !name.slice('tern:'.length).includes('tern:'));

/** Collects the class strings an expression can produce, skipping conditions and `defaultVariants`. */
function collectStrings(node: ts.Node, found: ts.StringLiteralLike[]): void {
  if (ts.isStringLiteralLike(node)) {
    found.push(node);
  } else if (ts.isConditionalExpression(node)) {
    collectStrings(node.whenTrue, found);
    collectStrings(node.whenFalse, found);
  } else if (ts.isBinaryExpression(node)) {
    if (node.operatorToken.kind !== ts.SyntaxKind.AmpersandAmpersandToken) {
      collectStrings(node.left, found);
    }
    collectStrings(node.right, found);
  } else if (ts.isPropertyAssignment(node)) {
    if (node.name.getText() !== 'defaultVariants') {
      collectStrings(node.initializer, found);
    }
  } else if (!ts.isCallExpression(node)) {
    ts.forEachChild(node, child => collectStrings(child, found));
  }
}

function findInvalidClasses(fileName: string, code: string): string[] {
  const source = ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const strings: ts.StringLiteralLike[] = [];

  const visit = (node: ts.Node) => {
    if (ts.isJsxAttribute(node) && /className$/i.test(node.name.getText()) && node.initializer) {
      collectStrings(node.initializer, strings);
    }
    if (ts.isCallExpression(node) && ['cn', 'cva'].includes(node.expression.getText())) {
      node.arguments.forEach(argument => collectStrings(argument, strings));
    }
    ts.forEachChild(node, visit);
  };
  visit(source);

  return strings.flatMap(literal =>
    literal.text
      .split(/\s+/)
      .filter(name => name && !isValidClass(name))
      .map(name => {
        const { line } = source.getLineAndCharacterOfPosition(literal.getStart());
        return `${fileName}:${line + 1} ${name}`;
      }),
  );
}

describe('UI class names', () => {
  it('finds missing and misplaced prefixes', () => {
    const code = `
      const a = cva('flex', { variants: { size: { sm: ['hover:tern:p-2'] } }, defaultVariants: { size: 'sm' } });
      const b = <p className={cn('tern:flex', kind === 'error' && 'mt-1', open ? 'tern:p-1' : 'p-2')} />;
      const c = <p className='tern tern:hover:p-2' />;
    `;
    expect(findInvalidClasses('a.tsx', code)).toEqual([
      'a.tsx:2 flex',
      'a.tsx:2 hover:tern:p-2',
      'a.tsx:3 mt-1',
      'a.tsx:3 p-2',
    ]);
  });

  // The stylesheet only contains `tern:` classes, so any other class has no effect in an app.
  it('start with the tern: prefix in every component', () => {
    const invalid = readdirSync(UI_DIR, { recursive: true, encoding: 'utf8' })
      .filter(file => file.endsWith('.tsx'))
      .flatMap(file => findInvalidClasses(file, readFileSync(path.join(UI_DIR, file), 'utf8')));

    expect(invalid).toEqual([]);
  });
});

describe('cn', () => {
  it('lets a later prefixed class replace an earlier one', () => {
    expect(cn('tern:px-6 tern:text-sm', 'tern:px-2')).toBe('tern:text-sm tern:px-2');
    expect(cn('tern:hover:bg-accent', 'tern:hover:bg-primary')).toBe('tern:hover:bg-primary');
    expect(cn('tern:h-9 tern:hover:h-10', 'tern:h-8')).toBe('tern:hover:h-10 tern:h-8');
  });
});
