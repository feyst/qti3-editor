import ts from 'typescript';

/**
 * Test titles written as a template literal in a loop, such as
 * `` it(`[vocab:qti-labels-${t}] …`) `` in `for (const t of ['none', 'decimal'])``, name one row per
 * pass. The scan of coverage.ts reads source text and would see `${t}`. This expands such a title
 * into the titles the run gives, for the three forms the tests use:
 *
 * - `for (const x of [...])` and `for (const [a, b] of LIST)` with LIST a `const` array literal in
 *   the same file;
 * - `describe.each([...])('…', (a) => …)` and `it.each`/`test.each`, also with tuples.
 *
 * Only string literals are taken. A title with a placeholder that cannot be resolved this way is
 * not expanded (the caller reports it as a computed reference).
 */

/** Values bound by one loop or `each`: one row per pass, a column per bound name. */
interface Binder {
  readonly node: ts.Node;
  readonly rows: readonly (readonly (string | undefined)[])[];
}

interface Binding {
  readonly binder: Binder;
  readonly column: number;
}

const unwrap = (e: ts.Expression): ts.Expression => {
  let x = e;
  while (ts.isAsExpression(x) || ts.isParenthesizedExpression(x) || ts.isSatisfiesExpression(x))
    x = x.expression;
  return x;
};

const stringOf = (e: ts.Expression): string | undefined => {
  const x = unwrap(e);
  return ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x) ? x.text : undefined;
};

function arrayOf(expr: ts.Expression, file: ts.SourceFile): ts.ArrayLiteralExpression | undefined {
  const x = unwrap(expr);
  if (ts.isArrayLiteralExpression(x)) return x;
  if (!ts.isIdentifier(x)) return undefined;
  let found: ts.ArrayLiteralExpression | undefined;
  const visit = (n: ts.Node): void => {
    if (found) return;
    if (
      ts.isVariableDeclaration(n) &&
      ts.isIdentifier(n.name) &&
      n.name.text === x.text &&
      n.initializer &&
      ts.isArrayLiteralExpression(unwrap(n.initializer))
    )
      found = unwrap(n.initializer) as ts.ArrayLiteralExpression;
    else ts.forEachChild(n, visit);
  };
  visit(file);
  return found;
}

/** Each element of the array as a row: a string is a row of one, an array literal a tuple. */
function rowsOf(arr: ts.ArrayLiteralExpression): (string | undefined)[][] {
  return arr.elements.map((el) => {
    const x = unwrap(el);
    return ts.isArrayLiteralExpression(x) ? x.elements.map(stringOf) : [stringOf(x)];
  });
}

function bindingIn(name: ts.BindingName, id: string): number | undefined {
  if (ts.isIdentifier(name)) return name.text === id ? -1 : undefined;
  if (ts.isArrayBindingPattern(name))
    for (const [i, el] of name.elements.entries())
      if (ts.isBindingElement(el) && ts.isIdentifier(el.name) && el.name.text === id) return i;
  return undefined;
}

function resolve(id: string, from: ts.Node, file: ts.SourceFile): Binding | undefined {
  // The parent of a SourceFile is undefined at run time, though its type says Node.
  for (
    let n = from.parent as ts.Node | undefined;
    n !== undefined;
    n = n.parent as ts.Node | undefined
  ) {
    if (ts.isForOfStatement(n) && ts.isVariableDeclarationList(n.initializer)) {
      const decl = n.initializer.declarations[0];
      const at = decl ? bindingIn(decl.name, id) : undefined;
      if (at === undefined) continue;
      const arr = arrayOf(n.expression, file);
      if (!arr) return undefined;
      const rows = rowsOf(arr);
      // `for (const x of ['a'])`: the row is the string itself; a tuple row binds by position.
      return { binder: { node: n, rows }, column: at === -1 ? 0 : at };
    }
    if ((ts.isArrowFunction(n) || ts.isFunctionExpression(n)) && ts.isCallExpression(n.parent)) {
      const at = n.parameters.findIndex((p) => bindingIn(p.name, id) === -1);
      if (at === -1) continue;
      const callee = n.parent.expression;
      if (
        ts.isCallExpression(callee) &&
        ts.isPropertyAccessExpression(callee.expression) &&
        callee.expression.name.text === 'each' &&
        callee.arguments[0]
      ) {
        const arr = arrayOf(callee.arguments[0], file);
        if (!arr) return undefined;
        return { binder: { node: callee, rows: rowsOf(arr) }, column: at };
      }
      return undefined;
    }
  }
  return undefined;
}

/** The titles of one template literal, or undefined when a placeholder is not resolvable. */
function expand(t: ts.TemplateExpression, file: ts.SourceFile): string[] | undefined {
  const bindings: Binding[] = [];
  for (const span of t.templateSpans) {
    if (!ts.isIdentifier(span.expression)) return undefined;
    const b = resolve(span.expression.text, t, file);
    if (!b) return undefined;
    bindings.push(b);
  }
  // Names bound by the same loop take their values from the same pass: group by the loop node.
  const binders = new Map<ts.Node, Binder>();
  for (const b of bindings) if (!binders.has(b.binder.node)) binders.set(b.binder.node, b.binder);
  let choices: Map<ts.Node, number>[] = [new Map<ts.Node, number>()];
  for (const binder of binders.values())
    choices = choices.flatMap((c) => binder.rows.map((_, i) => new Map(c).set(binder.node, i)));
  const titles: string[] = [];
  for (const choice of choices) {
    let title = t.head.text;
    for (const [i, span] of t.templateSpans.entries()) {
      const b = bindings[i];
      const value = b ? b.binder.rows[choice.get(b.binder.node) ?? 0]?.[b.column] : undefined;
      if (value === undefined) return undefined;
      title += value + span.literal.text;
    }
    titles.push(title);
  }
  return titles;
}

/**
 * For each `it(`…`)` / `test(`…`)` whose title is a template literal starting with `[`: the
 * offset of the call in the text and the titles it expands to. Calls that do not expand are
 * left out.
 */
export function expandTemplateTitles(text: string, fileName: string): Map<number, string[]> {
  const out = new Map<number, string[]>();
  const file = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true);
  const visit = (n: ts.Node): void => {
    if (ts.isCallExpression(n)) {
      const first = n.arguments[0];
      const callee = n.expression;
      const name = ts.isIdentifier(callee)
        ? callee.text
        : ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression)
          ? callee.expression.text
          : '';
      if (
        (name === 'it' || name === 'test') &&
        first &&
        ts.isTemplateExpression(first) &&
        first.head.text.startsWith('[')
      ) {
        const titles = expand(first, file);
        if (titles) out.set(n.getStart(file), titles);
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(file);
  return out;
}
