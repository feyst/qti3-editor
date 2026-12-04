/**
 * Changes to the copy of an item that goes to the player, so that the player can run it.
 *
 * Citolab qti-components 9.6.2 does not register `qti-context-declaration` as a variable, has no
 * `QTI_CONTEXT`, and throws from `processResponse()` when a `qti-variable` names something it
 * does not know (see `docs/ontwerpen/11-preview-validatie/citolab-issues.md`, issue 1). The
 * values of context variables come from outside the item and do not change during a session, so
 * the copy can carry them as outcome variables with a default value:
 *
 * - a `qti-context-declaration` becomes a `qti-outcome-declaration` whose default is the value of
 *   the scenario, or else the declaration's own default;
 * - `qti-field-value` on `QTI_CONTEXT` becomes a variable with the value of that field;
 * - a `qti-variable` that names nothing declared gets a declaration without a value (NULL).
 *
 * The author's document is never touched: this works on the parsed copy the transformer hands
 * over. Every change is reported, so the preview can say what it did.
 */

/** Values from outside the item, per context variable; a field of QTI_CONTEXT is `QTI_CONTEXT.<field>`. */
export type ContextValues = Readonly<Record<string, string | readonly string[] | null>>;

export interface PreviewAdjustment {
  kind: 'context-variable' | 'context-field' | 'undeclared-variable';
  /** The name the author used: the variable, or `QTI_CONTEXT.<field>`. */
  identifier: string;
  /** The value the player got; empty: no value (NULL). */
  value: string[];
  /** The identifier of the variable in the copy, for the adapter to hide it from the outcomes. */
  playerIdentifier: string;
}

const BUILT_IN = new Set(['completionStatus', 'numAttempts', 'duration']);
const CONTEXT_RECORD = 'QTI_CONTEXT';

const elementsNamed = (root: Element, name: string): Element[] =>
  Array.from(root.getElementsByTagName('*')).filter((el) => el.localName === name);

const childElements = (el: Element): Element[] =>
  Array.from(el.childNodes).filter((n): n is Element => n.nodeType === 1);

const asList = (v: string | readonly string[] | null): string[] =>
  v === null ? [] : typeof v === 'string' ? [v] : [...v];

/** Adapts the parsed copy in place and returns what was changed. */
export function adaptForPlayer(doc: XMLDocument, values: ContextValues = {}): PreviewAdjustment[] {
  const root = doc.documentElement;
  const ns = root.namespaceURI;
  const make = (name: string): Element => doc.createElementNS(ns, name);
  const out: PreviewAdjustment[] = [];

  const outcome = (
    identifier: string,
    cardinality: string,
    baseType: string | null,
    list: readonly string[],
  ): Element => {
    const decl = make('qti-outcome-declaration');
    decl.setAttribute('identifier', identifier);
    decl.setAttribute('cardinality', cardinality);
    if (baseType !== null) decl.setAttribute('base-type', baseType);
    if (list.length > 0) {
      const def = make('qti-default-value');
      for (const v of list) {
        const value = make('qti-value');
        value.textContent = v;
        def.appendChild(value);
      }
      decl.appendChild(def);
    }
    return decl;
  };
  /** New declarations go before the item body, where the other declarations are. */
  const declare = (decl: Element): void => {
    const body = childElements(root).find((el) => el.localName === 'qti-item-body');
    root.insertBefore(decl, body ?? null);
  };

  // 1. Context declarations become outcome declarations with the value from outside as default.
  for (const ctx of elementsNamed(root, 'qti-context-declaration')) {
    const identifier = ctx.getAttribute('identifier') ?? '';
    const cardinality = ctx.getAttribute('cardinality') ?? 'single';
    const own = elementsNamed(ctx, 'qti-value').map((v) => v.textContent);
    const given = Object.hasOwn(values, identifier) ? asList(values[identifier] ?? null) : own;
    // A record keeps its own default: its values carry field identifiers this copy must not lose.
    const keep = cardinality === 'record';
    const decl = outcome(identifier, cardinality, ctx.getAttribute('base-type'), keep ? [] : given);
    if (keep) for (const child of childElements(ctx)) decl.appendChild(child.cloneNode(true));
    ctx.replaceWith(decl);
    out.push({
      kind: 'context-variable',
      identifier,
      value: keep ? own : given,
      playerIdentifier: identifier,
    });
  }

  const declared = new Set<string>(BUILT_IN);
  for (const el of Array.from(root.getElementsByTagName('*')))
    if (el.localName.endsWith('-declaration')) declared.add(el.getAttribute('identifier') ?? '');
  const fresh = (base: string): string => {
    let id = base;
    for (let n = 2; declared.has(id); n += 1) id = `${base}_${String(n)}`;
    declared.add(id);
    return id;
  };

  // 2. A field of QTI_CONTEXT becomes a variable of its own.
  const fields = new Map<string, string>();
  for (const fv of elementsNamed(root, 'qti-field-value')) {
    const [only, ...rest] = childElements(fv);
    if (rest.length > 0 || only?.localName !== 'qti-variable') continue;
    if (only.getAttribute('identifier') !== CONTEXT_RECORD) continue;
    const field = fv.getAttribute('field-identifier') ?? '';
    const name = `${CONTEXT_RECORD}.${field}`;
    let playerIdentifier = fields.get(field);
    if (playerIdentifier === undefined) {
      playerIdentifier = fresh(`${CONTEXT_RECORD}_${field.replace(/[^A-Za-z0-9_]/g, '_')}`);
      fields.set(field, playerIdentifier);
      const value = asList(values[name] ?? null);
      declare(outcome(playerIdentifier, 'single', 'string', value.slice(0, 1)));
      out.push({
        kind: 'context-field',
        identifier: name,
        value: value.slice(0, 1),
        playerIdentifier,
      });
    }
    const variable = make('qti-variable');
    variable.setAttribute('identifier', playerIdentifier);
    fv.replaceWith(variable);
  }

  // 3. A variable that names nothing declared gets a declaration without a value.
  for (const ref of elementsNamed(root, 'qti-variable')) {
    const identifier = ref.getAttribute('identifier') ?? '';
    // `item.VARIABLE` belongs to tests, not to an item on its own.
    if (identifier === '' || identifier.includes('.') || declared.has(identifier)) continue;
    declared.add(identifier);
    declare(outcome(identifier, 'single', 'string', []));
    out.push({ kind: 'undeclared-variable', identifier, value: [], playerIdentifier: identifier });
  }
  return out;
}
