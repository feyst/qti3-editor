/**
 * Template values in the content the player rendered (info§2.3.3, info§7.29.2; ADR 0054 §1).
 *
 * Citolab qti-components 10.0.0-next.106 has code for `math-variable` (`mi` to `mn`) but the list of
 * variables it keeps carries no `mathVariable` flag, so in `native.test.ts` it expands nothing: not
 * `mi`, not `ci` (content MathML), and it does nothing with `param-variable` either. The player draws
 * the template values itself while it loads, so the values are only known afterwards: this runs
 * after the render and finishes what the player did not do, with the rules of the engine
 * (`rp.substituteTemplateValues` in qti-model is the same rule over the XML tree, for Draws):
 *
 * - `mi` and `ci` whose trimmed text is the name of a variable with `mathVariable` become `mn` and
 *   `cn` with the value as their content (what the player already replaced is left alone);
 * - a `param` whose `value` is the name of a variable with `paramVariable` gets the value of the
 *   variable. The value is the text the player holds for it (single values only); an object that
 *   already loaded with the old value is created again so that it starts with the new one.
 *
 * A variable without a value, or one with several, changes nothing.
 */
export interface TemplateVariable {
  readonly identifier: string;
  readonly type: string;
  readonly value: string | readonly string[] | null;
  /** The flags, when the player gives them; else the `qti-template-declaration` in the content decides. */
  readonly mathVariable?: boolean;
  readonly paramVariable?: boolean;
}

export interface TemplateExpansion {
  readonly kind: 'math' | 'param';
  readonly identifier: string;
  readonly text: string;
}

const singleText = (v: TemplateVariable['value']): string | null => {
  if (v === null) return null;
  if (typeof v === 'string') return v;
  return v.length === 1 ? (v[0] ?? null) : null;
};

export function expandTemplateValues(
  root: ParentNode,
  variables: readonly TemplateVariable[],
): TemplateExpansion[] {
  // The player's list of variables carries the value but not the two flags; they are on the
  // declarations in the rendered item.
  const flagged = (attribute: string): Set<string> =>
    new Set(
      Array.from(root.querySelectorAll(`[${attribute}]`))
        .filter(
          (d) =>
            d.localName === 'qti-template-declaration' &&
            /^(true|1)$/.test(d.getAttribute(attribute) ?? ''),
        )
        .map((d) => d.getAttribute('identifier') ?? ''),
    );
  const mathNames = flagged('math-variable');
  const paramNames = flagged('param-variable');
  const math = new Map<string, string>();
  const param = new Map<string, string>();
  for (const v of variables) {
    if (v.type !== 'template') continue;
    const text = singleText(v.value);
    if (text === null || text === '') continue;
    if (v.mathVariable === true || mathNames.has(v.identifier)) math.set(v.identifier, text);
    if (v.paramVariable === true || paramNames.has(v.identifier)) param.set(v.identifier, text);
  }
  const done: TemplateExpansion[] = [];
  if (math.size === 0 && param.size === 0) return done;

  if (math.size > 0) {
    for (const el of Array.from(root.querySelectorAll('mi, ci'))) {
      if (el.children.length > 0) continue;
      const id = el.textContent.trim();
      const text = math.get(id);
      if (text === undefined) continue;
      const doc = el.ownerDocument;
      const replacement = doc.createElementNS(el.namespaceURI, el.localName === 'mi' ? 'mn' : 'cn');
      for (const a of Array.from(el.attributes)) replacement.setAttribute(a.name, a.value);
      replacement.textContent = text;
      el.replaceWith(replacement);
      done.push({ kind: 'math', identifier: id, text });
    }
  }
  if (param.size > 0) {
    const reload = new Set<Element>();
    for (const el of Array.from(root.querySelectorAll('[value]')).filter(
      (e) => e.localName === 'param',
    )) {
      const id = (el.getAttribute('value') ?? '').trim();
      const text = param.get(id);
      if (text === undefined) continue;
      el.setAttribute('value', text);
      done.push({ kind: 'param', identifier: id, text });
      const object = el.parentElement;
      if (object?.localName === 'object') reload.add(object);
    }
    for (const object of reload) object.replaceWith(object.cloneNode(true));
  }
  return done;
}
