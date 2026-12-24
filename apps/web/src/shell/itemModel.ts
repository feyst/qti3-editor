import {
  createItem,
  parseItem,
  serializeItem,
  type ItemDocument,
  type XmlElement,
  type XmlNode,
  parseXsBoolean,
} from '@qti3-editor/qti-model';
import type { ChoiceQuestion, ItemAttributes } from './store';

/**
 * The shell side of the item: attributes of `qti-assessment-item` that the Item tab sets, the
 * (de)serialisation of a whole item, and the little the preview needs from a multiple choice
 * question. The page itself (the item body) is `@qti3-editor/editor`.
 */

export const ITEM_FILE = 'qe-item.xml';

const flag = (v: string | undefined): boolean => parseXsBoolean(v) === true;

/** Attributes of the item element, as the Item tab shows them. */
export function attrsFromItem(item: ItemDocument): Partial<ItemAttributes> {
  const a = item.root.attributes;
  return {
    title: a['title'] ?? '',
    label: a['label'] ?? '',
    // Never filled in: an item without a language stays without one, and AUTH-16 says so (ADR 0038).
    'xml:lang': a['xml:lang'] ?? '',
    adaptive: flag(a['adaptive']),
    'time-dependent': flag(a['time-dependent']),
    'tool-name': a['tool-name'] ?? '',
    'tool-version': a['tool-version'] ?? '',
  };
}

/** The item with the Item tab attributes written onto its root; the input is not changed. */
export function applyAttrs(item: ItemDocument, attrs: ItemAttributes): ItemDocument {
  const next: Record<string, string> = Object.fromEntries(
    Object.entries(item.root.attributes).filter(
      (entry): entry is [string, string] => entry[1] !== undefined,
    ),
  );
  const put = (name: string, value: string) => {
    next[name] = value;
  };
  const optional = new Set(['label', 'xml:lang', 'tool-name', 'tool-version']);
  next['title'] = attrs.title;
  put('label', attrs.label);
  put('xml:lang', attrs['xml:lang']);
  next['adaptive'] = attrs.adaptive ? 'true' : 'false';
  next['time-dependent'] = attrs['time-dependent'] ? 'true' : 'false';
  put('tool-name', attrs['tool-name']);
  put('tool-version', attrs['tool-version']);
  const attributes = Object.fromEntries(
    Object.entries(next).filter(([name, value]) => !(optional.has(name) && value === '')),
  );
  return { ...item, root: { ...item.root, attributes } };
}

/** A new, empty item (an empty body is added by the page). */
export function newItemDocument(identifier: string, attrs: ItemAttributes): ItemDocument {
  return applyAttrs(createItem({ identifier, title: attrs.title, timeDependent: false }), attrs);
}

export const itemToXml = (item: ItemDocument): string => serializeItem(item);

/** `null` when the text is not a QTI item. */
export function tryParseItem(xml: string): ItemDocument | null {
  try {
    return parseItem(xml);
  } catch {
    return null;
  }
}

// ---- multiple choice, for the preview -----------------------------------------------------------

const children = (el: XmlElement, name: string): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element' && c.name === name);

const textOf = (node: XmlNode): string =>
  node.kind === 'text'
    ? node.value
    : node.kind === 'element'
      ? node.children.map(textOf).join('')
      : '';

function findFirst(el: XmlElement, name: string): XmlElement | null {
  for (const c of el.children) {
    if (c.kind !== 'element') continue;
    if (c.name === name) return c;
    const deeper = findFirst(c, name);
    if (deeper) return deeper;
  }
  return null;
}

/** The first multiple choice question of the item, with its correct answer when one is declared. */
export function deriveChoice(item: ItemDocument): ChoiceQuestion | null {
  const interaction = findFirst(item.root, 'qti-choice-interaction');
  if (!interaction) return null;
  const responseId = interaction.attributes['response-identifier'];
  const prompt = findFirst(interaction, 'qti-prompt');
  const declaration = children(item.root, 'qti-response-declaration').find(
    (d) => d.attributes['identifier'] === responseId,
  );
  const correct = declaration
    ? children(declaration, 'qti-correct-response')
        .flatMap((c) => children(c, 'qti-value'))
        .map((v) => textOf(v).trim())[0]
    : undefined;
  return {
    responseId: responseId ?? '',
    prompt: prompt ? textOf(prompt).trim() : '',
    answers: children(interaction, 'qti-simple-choice').map((c) => ({
      id: c.attributes['identifier'] ?? '',
      text: textOf(c).trim(),
    })),
    correctId: correct ?? null,
  };
}
