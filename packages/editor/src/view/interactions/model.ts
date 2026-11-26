import { type XmlElement, type XmlNode } from '@qti3-editor/qti-model';

/** Small immutable helpers on the XML of an interaction. */

export const elementsOf = (el: XmlElement, name?: string): XmlElement[] =>
  el.children.filter(
    (c): c is XmlElement => c.kind === 'element' && (name === undefined || c.name === name),
  );

export const textOf = (n: XmlNode): string =>
  n.kind === 'text' ? n.value : n.kind === 'element' ? n.children.map(textOf).join('') : '';

/** True when an element holds only text (the row editor can change it without losing anything). */
export const isPlainText = (el: XmlElement): boolean => el.children.every((c) => c.kind === 'text');

export function withAttr(el: XmlElement, name: string, value: string | null): XmlElement {
  const attributes = { ...el.attributes };
  if (value === null) Reflect.deleteProperty(attributes, name);
  else attributes[name] = value;
  return { ...el, attributes };
}

export const withChildren = (el: XmlElement, children: XmlNode[]): XmlElement => ({
  ...el,
  children,
});

/** `el` with its text content replaced (only for elements that hold only text). */
export function withText(el: XmlElement, value: string): XmlElement {
  return withChildren(el, value === '' ? [] : [{ kind: 'text', value }]);
}

/** Replaces the child element at `index` (counted among elements named `name`) or removes it. */
export function mapChildren(
  el: XmlElement,
  fn: (child: XmlElement, index: number) => XmlElement | null,
  name?: string,
): XmlElement {
  let n = 0;
  const children: XmlNode[] = [];
  for (const c of el.children) {
    if (c.kind === 'element' && (name === undefined || c.name === name)) {
      const out = fn(c, n);
      n += 1;
      if (out) children.push(out);
    } else children.push(c);
  }
  return withChildren(el, children);
}

/** `Choice{letter}`-style identifier not in `taken`: ChoiceA, ChoiceB, ..., ChoiceA2. */
export function freeIdentifier(prefix: string, taken: ReadonlySet<string>): string {
  for (let i = 0; i < 26; i += 1) {
    const id = `${prefix}${String.fromCharCode(65 + i)}`;
    if (!taken.has(id)) return id;
  }
  for (let n = 2; ; n += 1) {
    const id = `${prefix}${String(n)}`;
    if (!taken.has(id)) return id;
  }
}

export const sameList = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((v, i) => v === b[i]);

/** Letter label of a row: A, B, ..., Z, AA ... */
export function letter(index: number): string {
  let n = index;
  let out = '';
  do {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}
