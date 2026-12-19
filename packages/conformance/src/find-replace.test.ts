import {
  TEXT_ATTRIBUTES,
  findInDocument,
  parseDocument,
  replaceMatches,
  serializeXml,
  type FindMatch,
  type FindOptions,
  type XmlDocument,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { describe, expect } from 'vitest';
import {
  readExample,
  selectExamples,
  skipWithoutSpec,
  specTest,
  validateQtiAll,
  versionFor,
  type Example,
} from './index';

// ADR 0061 step 1, on every official item, stimulus, test and section:
// - every match points at the text it found;
// - replacing a word and back gives the same document, and leaves identifiers and other
//   attributes alone;
// - after replacing, the document is still valid against the XSD it declares (conf§4.2).

const KINDS = ['item', 'stimulus', 'test', 'section'] as const;
const WORD: FindOptions = { matchCase: true, wholeWord: true };
const TOKEN = 'Qz9q';

function elements(el: XmlElement, out: XmlElement[] = []): XmlElement[] {
  out.push(el);
  for (const c of el.children) if (c.kind === 'element') elements(c, out);
  return out;
}

function elementAt(doc: XmlDocument, m: FindMatch, end: boolean): XmlElement | undefined {
  let el: XmlElement | undefined = doc.root;
  for (const s of (end ? m.end : m.start).path.steps.slice(1)) {
    let seen = 0;
    el = el?.children.find(
      (c): c is XmlElement =>
        c.kind === 'element' &&
        (c.prefix ? `${c.prefix}:${c.name}` : c.name) === s.name &&
        seen++ === s.index,
    );
  }
  return el;
}

/** The raw text from start to end of a match within one text node or attribute, else undefined. */
function rawText(doc: XmlDocument, m: FindMatch): string | undefined {
  const el = elementAt(doc, m, false);
  if (!el) return undefined;
  if (m.attribute) return el.attributes[m.attribute]?.slice(m.start.offset, m.end.offset);
  if (m.start.child !== m.end.child || elementAt(doc, m, true) !== el) return undefined;
  const t = el.children[m.start.child];
  return t?.kind === 'text' ? t.value.slice(m.start.offset, m.end.offset) : undefined;
}

/** All attributes except the text attributes, in document order. */
const otherAttributes = (doc: XmlDocument): string =>
  JSON.stringify(
    elements(doc.root).map((e) =>
      Object.entries(e.attributes).filter(([k]) => !TEXT_ATTRIBUTES.has(k)),
    ),
  );

const replaceWord = (doc: XmlDocument, from: string, to: string) =>
  replaceMatches(doc, findInDocument(doc, from, WORD).matches, to, from, WORD);

describe.skipIf(skipWithoutSpec('examples'))(
  'Find and replace on the official examples (ADR 0061)',
  () => {
    specTest(
      ['info§5.79#Data_ItemBody', 'info§5.137'],
      'every match points at the text it found',
      () => {
        let checked = 0;
        const bad: string[] = [];
        for (const e of selectExamples({ kind: [...KINDS] })) {
          const doc = parseDocument(readExample(e));
          for (const m of findInDocument(doc, 'the').matches) {
            const raw = rawText(doc, m);
            if (raw === undefined) continue; // across text nodes: covered by the unit tests
            checked++;
            if (raw.toLowerCase() !== m.text.toLowerCase())
              bad.push(`${e.id}: #${String(m.index)} "${raw}" is not "${m.text}"`);
          }
        }
        expect(bad).toEqual([]);
        expect(checked).toBeGreaterThan(1000);
      },
      600_000,
    );

    specTest(
      ['info§5.79#Data_ItemBody', 'info§5.137'],
      'replacing a word and back gives the same document, and no identifier or other attribute changes',
      () => {
        let replaced = 0;
        const bad: string[] = [];
        for (const e of selectExamples({ kind: [...KINDS] })) {
          const doc = parseDocument(readExample(e));
          const there = replaceWord(doc, 'the', TOKEN);
          replaced += there.replaced;
          if (otherAttributes(there.doc) !== otherAttributes(doc))
            bad.push(`${e.id}: an attribute outside the text attributes changed`);
          const back = replaceWord(there.doc, TOKEN, 'the');
          if (back.replaced !== there.replaced)
            bad.push(`${e.id}: ${String(there.replaced)} there, ${String(back.replaced)} back`);
          else if (serializeXml(back.doc) !== serializeXml(doc))
            bad.push(`${e.id}: differs after the round trip`);
          if (there.skipped.some((s) => s.reason !== 'not-replaceable'))
            bad.push(`${e.id}: skipped ${there.skipped.map((s) => s.reason).join(', ')}`);
        }
        expect(bad).toEqual([]);
        expect(replaced).toBeGreaterThan(1000);
      },
      600_000,
    );

    specTest(
      ['conf§4.2', 'info§4.1#Root_AssessmentItem'],
      'after replacing, the document is still valid against the XSD it declares',
      async () => {
        const list = selectExamples({ kind: [...KINDS], valid: true });
        const outputs = list.map((e) => {
          const doc = parseDocument(readExample(e));
          // Longer, with a character that needs escaping, in every text and text attribute.
          const all = findInDocument(doc, 'e').matches;
          return serializeXml(replaceMatches(doc, all, 'é & <ë>', 'e').doc);
        });
        const results = await Promise.all(
          outputs.map((xml, i) =>
            validateQtiAll([xml], { version: versionFor(list[i] as Example) }).then((v) => v[0]),
          ),
        );
        const bad = results.flatMap((v, i) =>
          v?.valid ? [] : [`${list[i]?.id ?? '?'}: ${v?.errors[0]?.message ?? 'no result'}`],
        );
        expect(bad).toEqual([]);
      },
      600_000,
    );
  },
);
