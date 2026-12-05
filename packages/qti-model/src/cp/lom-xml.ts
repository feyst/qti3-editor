import type { XmlElement, XmlNode } from '../xml/nodes';
import { LOM_NAMESPACE } from './namespaces';

/**
 * The small tools to read and write `lom:*` elements, shared by the fields of `metadata.ts` and the
 * rest of the profile in `lom-extra.ts`.
 */

/** A text per language. The key `''` is a text without a language. */
export type Localised = Readonly<Record<string, string>>;

export const LOM_VOCABULARY_SOURCE = 'LOMv1.0';

export const kids = (el: XmlElement, name?: string): XmlElement[] =>
  el.children.filter(
    (c): c is XmlElement => c.kind === 'element' && (name === undefined || c.name === name),
  );
export const textOf = (el: XmlElement): string =>
  el.children
    .map((c) => (c.kind === 'text' ? c.value : ''))
    .join('')
    .trim();
export const lomEl = (
  name: string,
  children: XmlNode[] = [],
  attributes: Record<string, string> = {},
): XmlElement => ({
  kind: 'element',
  name,
  prefix: 'lom',
  ns: LOM_NAMESPACE,
  namespaces: {},
  attributes,
  children,
});
export const lomText = (name: string, value: string): XmlElement =>
  lomEl(name, [{ kind: 'text', value }]);
export const lomVocab = (name: string, value: string): XmlElement =>
  lomEl(name, [lomText('source', LOM_VOCABULARY_SOURCE), lomText('value', value)]);
export const path = (el: XmlElement | undefined, ...names: string[]): XmlElement | undefined => {
  let at = el;
  for (const n of names) at = at ? kids(at, n)[0] : undefined;
  return at;
};

/** The `string` children of a LangString element, as a text per language. */
export function readStrings(el: XmlElement, into: Record<string, string>): void {
  for (const s of kids(el, 'string')) {
    const lang = s.attributes['language'] ?? '';
    // Two strings with one language: the first wins on read, both stay in the tree until written.
    if (!(lang in into)) into[lang] = textOf(s);
  }
}

export function stringElements(value: Localised): XmlElement[] {
  return Object.entries(value)
    .filter(([, v]) => v !== '')
    .map(([lang, v]) =>
      lomEl('string', [{ kind: 'text', value: v }], lang === '' ? {} : { language: lang }),
    );
}

/**
 * Makes the `string` children of a LangString element say `value`: a string whose language is still
 * there keeps its element (and its other attributes) and gets the new text; strings of languages
 * that are gone are removed; new languages get new strings. Other children stay.
 */
export function applyStrings(langString: XmlElement, value: Localised): void {
  const wanted = Object.entries(value).filter(([, v]) => v !== '');
  const existing = kids(langString, 'string');
  const used = new Set<XmlElement>();
  const made = wanted.map(([lang, text]) => {
    const hit = existing.find((s) => !used.has(s) && (s.attributes['language'] ?? '') === lang);
    if (!hit) return stringElements({ [lang]: text })[0] as XmlElement;
    used.add(hit);
    hit.children = [{ kind: 'text', value: text }];
    return hit;
  });
  const first = existing[0];
  const at = first ? langString.children.indexOf(first) : langString.children.length;
  langString.children = langString.children.filter((c) => !existing.includes(c as XmlElement));
  langString.children.splice(Math.min(at, langString.children.length), 0, ...made);
}

/** The category element `name` of the record (created at the end when `create`). */
export function category(lom: XmlElement, name: string, create: boolean): XmlElement | undefined {
  const found = kids(lom, name)[0];
  if (found || !create) return found;
  const made = lomEl(name);
  lom.children.push(made);
  return made;
}

/** Removes empty categories that this code emptied. */
export function tidy(lom: XmlElement): void {
  lom.children = lom.children.filter(
    (c) => !(c.kind === 'element' && c.ns === LOM_NAMESPACE && c.children.length === 0),
  );
}

export const vcard = (name: string): string => `BEGIN:VCARD\nVERSION:2.1\nFN:${name}\nEND:VCARD`;
export function vcardName(text: string): string {
  const m = /^FN[^:\n]*:(.*)$/m.exec(text);
  return (m?.[1] ?? text).trim();
}
