/**
 * QTI 2.x lets an identifier be any string (`000000004`, a URL, the choices `1` and `2`); in 3.0.1 it
 * is an NCName (info§7.16, XSD `IdentifierDType`). This renames the ones that are not, in the converted
 * tree: every attribute the XSD types as an identifier and every value of base type identifier, pair or
 * directedPair, so a reference keeps naming what it named. The new name depends on the old one only
 * (unless that name is taken), so two documents that name the same thing stay in step.
 */
import { attributesOf, checkAttributeValue, type XmlElement } from '@qti3-editor/qti-model';

const valid = (value: string) =>
  checkAttributeValue({ name: 'identifier', kind: 'identifier' }, value) === undefined;

const VALUE_TYPES = new Set(['identifier', 'pair', 'directedPair']);

/** Renames in place; returns the old and new names. */
export function fixIdentifiers(root: XmlElement): ReadonlyMap<string, string> {
  const renamed = new Map<string, string>();
  const taken = new Set<string>();
  const slots: { value: string; set: (v: string) => void }[] = [];

  const word = (value: string, set: (v: string) => void) => {
    if (value === '') return;
    if (valid(value)) taken.add(value);
    else slots.push({ value, set });
  };
  /** Space-separated identifiers: a list attribute or a pair. */
  const words = (value: string, set: (v: string) => void) => {
    const parts = value.trim().split(/\s+/);
    parts.forEach((part, i) => {
      word(part, (v) => {
        parts[i] = v;
        set(parts.join(' '));
      });
    });
  };
  const typed = (baseType: string, value: string, set: (v: string) => void) => {
    if (baseType === 'identifier') word(value, set);
    else words(value, set);
  };

  // A test names a variable of an item `item.variable` (info§2.2): the two are renamed separately.
  const itemRefs = new Set<string>();
  const dotted: XmlElement[] = [];

  const walk = (el: XmlElement, baseType: string | undefined) => {
    const id = el.attributes['identifier'];
    if (el.name === 'qti-assessment-item-ref' && id !== undefined) itemRefs.add(id);
    const own = el.attributes['base-type'] ?? baseType;
    const known = attributesOf(el.name)?.all ?? [];
    for (const [name, value] of Object.entries(el.attributes)) {
      if (value === undefined) continue;
      const info = known.find((a) => a.name === name);
      const set = (v: string) => {
        el.attributes[name] = v;
      };
      if (el.name === 'qti-variable' && name === 'identifier' && value.includes('.'))
        dotted.push(el);
      else if (info?.kind === 'list' && info.itemKind === 'identifier') words(value, set);
      else if (info?.kind === 'identifier' || (info && name === 'identifier')) word(value, set);
      else if ((name === 'map-key' || name === 'target-value') && VALUE_TYPES.has(own ?? ''))
        typed(own ?? '', value, set);
    }
    if ((el.name === 'qti-value' || el.name === 'qti-base-value') && VALUE_TYPES.has(own ?? '')) {
      const text = el.children.find((c) => c.kind === 'text');
      if (text?.kind === 'text')
        typed(own ?? '', text.value.trim(), (v) => {
          el.children = [{ ...text, value: v }];
        });
    }
    for (const child of el.children) if (child.kind === 'element') walk(child, own);
  };
  walk(root, undefined);

  for (const el of dotted) {
    const value = el.attributes['identifier'] ?? '';
    const set = (v: string) => {
      el.attributes['identifier'] = v;
    };
    const item = value.slice(0, value.indexOf('.'));
    if (!itemRefs.has(item)) {
      word(value, set);
      continue;
    }
    const parts = [item, value.slice(item.length + 1)];
    parts.forEach((part, i) => {
      word(part, (v) => {
        parts[i] = v;
        set(parts.join('.'));
      });
    });
  }

  const nameFor = (old: string): string => {
    const earlier = renamed.get(old);
    if (earlier !== undefined) return earlier;
    let base = old.replace(/[^\p{L}\p{M}\p{N}._\u00B7-]/gu, '_');
    if (!valid(base)) base = `id_${base}`;
    let name = base;
    for (let n = 2; taken.has(name); n += 1) name = `${base}_${String(n)}`;
    taken.add(name);
    renamed.set(old, name);
    return name;
  };
  for (const slot of slots) slot.set(nameFor(slot.value));
  return renamed;
}
