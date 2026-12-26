// Round trip of the converted QTI 2.x corpus through the editor model (ADR 0063, 06-teststrategie layer 2):
// every 2.1 and 2.2 example item that qti-import converts is opened as the page opens it, saved without a change
// (the Save path of the page) and saved again after one small edit in its first question. The output must be
// XSD-valid and, without the edit, canonically equal to what was opened; with the edit it must differ by exactly
// the typed character.
import {
  parseItem,
  parseXml,
  serializeXml,
  serializeItem,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { convertQti2 } from '@qti3-editor/qti-import';
import { EditorState } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { initialDoc, writeItem } from '../src/view/itemBridge';
import {
  examples2Dir,
  loadItems2,
  loadItems21,
  requireCorpus,
} from '../../qti-import/test/helpers';
import { asShown, validateXsd } from './helpers';
import { canonicalXml } from '../../conformance/src/canonical';

requireCorpus(examples2Dir);
const MARK = '\u00a7';
const sources = [
  ...loadItems2().map((i) => ({ ...i, name: `2.2/${i.name}` })),
  ...loadItems21().map((i) => ({ ...i, name: `2.1/${i.name}` })),
];
const converted = sources
  .map((s) => ({ name: s.name, output: convertQti2(s.xml).output }))
  .filter((c): c is { name: string; output: string } => c.output !== null);

const ws = { ignoreInterElementWhitespace: true } as const;

const shownXml = (xml: string): string => {
  const doc = parseXml(xml);
  return serializeXml({ ...doc, root: asShown(doc.root) });
};

/** Saves like the page: opens the item, optionally types MARK into its first question, writes it back. */
function save(
  output: string,
  edit: boolean,
): { xml: string; kind: string | null; edited: boolean } {
  const original = parseItem(output);
  let pm = initialDoc(original);
  let kind: string | null = null;
  let edited = false;
  if (edit) {
    // What a kind's edit(change) does: the object gets new XML in one transaction. The change: MARK typed at the
    // start of the first text of the first question (its prompt, an answer, a gap label, ...).
    let target: { pos: number; xml: XmlElement } | null = null;
    pm.descendants((n, pos) => {
      if (target) return false;
      if (n.type.name !== 'interaction' && n.type.name !== 'interaction_inline') return true;
      const xml = n.attrs['xml'] as XmlElement | null;
      if (xml) {
        kind ??= xml.name;
        target = { pos, xml };
      }
      return false;
    });
    const t = target as { pos: number; xml: XmlElement } | null;
    if (t) {
      const state = { done: false };
      const typed = (el: XmlElement): XmlElement => ({
        ...el,
        children: el.children.map((c) => {
          if (state.done) return c;
          if (c.kind === 'text' && c.value.trim() !== '') {
            state.done = true;
            return { ...c, value: MARK + c.value };
          }
          return c.kind === 'element' ? typed(c) : c;
        }),
      });
      const xml = typed(t.xml);
      if (state.done) {
        const node = pm.nodeAt(t.pos);
        if (node) {
          pm = EditorState.create({ doc: pm }).tr.setNodeMarkup(t.pos, undefined, {
            ...node.attrs,
            xml,
          }).doc;
          edited = true;
        }
      }
    }
  }
  const written = writeItem(original, pm);
  return { xml: serializeItem(written, { asiVersion: 'preserve' }), kind, edited };
}

const DECLARATION =
  /<qti-(response|outcome|template)-declaration\b[^>]*?(?:\/>|>[\s\S]*?<\/qti-\1-declaration>)/g;
/** The document with its declarations taken out and sorted (the order in which they are written is not meaning). */
const groupedDeclarations = (xml: string): string =>
  xml.replace(DECLARATION, '') + [...(xml.match(DECLARATION) ?? [])].sort().join('');

/** Why a save without a change is not canonically equal to what was opened, as a sorted list of statements. */
function explain(savedXml: string, openedXml: string): string {
  const stripped = (x: string): string => x.replace(/<!--[\s\S]*?-->/g, '');
  const why = [...declarationChanges(openedXml, savedXml)];
  if ((openedXml.match(/<!--/g) ?? []).length > (savedXml.match(/<!--/g) ?? []).length)
    why.push('comments dropped');
  const flat = (x: string): string => stripped(bodyOf(x)).replace(/>\s+</g, '><').trim();
  if (flat(savedXml) !== flat(openedXml)) {
    let i = 0;
    const [x, y] = [flat(savedXml), flat(openedXml)];
    while (i < x.length && x[i] === y[i]) i += 1;
    why.push(
      `BODY CHANGED ${x.slice(Math.max(0, i - 30), i + 60)} <> ${y.slice(Math.max(0, i - 30), i + 60)}`,
    );
  }
  if (why.length === 0 || (why.length === 1 && why[0] === 'comments dropped'))
    if (groupedDeclarations(savedXml) !== groupedDeclarations(stripped(openedXml)))
      why.push('UNEXPLAINED');
    else if (why.length === 0) why.push('declarations regrouped');
  return why.sort().join(', ');
}

/**
 * Known and accepted differences of a save without a change: none. (The page writes the declarations in the
 * order it keeps them, which is not meaning and not compared; comments and values of correct responses stay.)
 */
const KNOWN_UNCHANGED: Record<string, string> = {};

const bodyOf = (xml: string): string =>
  xml.slice(xml.indexOf('<qti-item-body'), xml.indexOf('</qti-item-body>'));

/** What differs between the declarations of two items, as short statements ("outcome +normal-maximum"). */
function declarationChanges(before: string, after: string): Set<string> {
  const decls = (xml: string): Map<string, XmlElement> => {
    const m = new Map<string, XmlElement>();
    for (const c of parseItem(xml).root.children)
      if (c.kind === 'element' && c.name.endsWith('-declaration'))
        m.set(
          `${c.name.replace('qti-', '').replace('-declaration', '')} ${c.attributes['identifier'] ?? '?'}`,
          c,
        );
    return m;
  };
  const x = decls(before);
  const y = decls(after);
  const out = new Set<string>();
  const kindOf = (k: string): string => k.split(' ')[0] ?? k;
  for (const [k, e] of y) {
    const o = x.get(k);
    if (!o) {
      out.add(`${kindOf(k)} added`);
      continue;
    }
    for (const [n, v] of Object.entries(e.attributes)) {
      if (o.attributes[n] === undefined) out.add(`${kindOf(k)} +${n}`);
      else if (o.attributes[n] !== v) out.add(`${kindOf(k)} ${n} changed`);
    }
    for (const n of Object.keys(o.attributes))
      if (e.attributes[n] === undefined) out.add(`${kindOf(k)} -${n}`);
  }
  for (const k of x.keys()) if (!y.has(k)) out.add(`${kindOf(k)} removed`);
  return out;
}

describe('converted QTI 2.x corpus through the editor model', () => {
  it('has the corpus', () => {
    expect(converted.length).toBeGreaterThanOrEqual(110);
  });

  it('[info§4.1] saves every item without a change as XSD-valid QTI 3.0.1', async () => {
    const outputs: Record<string, string> = {};
    for (const c of converted) outputs[c.name] = save(c.output, false).xml;
    const results = await validateXsd(outputs, 'asi-3.0.1');
    const invalid = Object.entries(results)
      .filter(([, r]) => !r.valid)
      .map(([name, r]) => `${name}: ${r.errors[0] ?? ''}`);
    expect(invalid).toEqual([]);
  });

  it('[info§4.1] saves every item without a change canonically equal to what was opened, apart from what is known', async () => {
    const found: Record<string, string> = {};
    for (const c of converted) {
      const saved = save(c.output, false).xml;
      // The layout of the source inside text is not kept: compared as a player shows the pages.
      const a = await canonicalXml(shownXml(saved), ws);
      const b = await canonicalXml(shownXml(c.output), ws);
      if (a === b) continue;
      found[c.name] = explain(shownXml(saved), shownXml(c.output));
    }
    expect(found).toEqual(KNOWN_UNCHANGED);
  });

  it('[info§5.35] keeps every correct response, with its values and comments, when saved without a change', () => {
    const keys = (xml: string): string[] =>
      [...xml.matchAll(/<qti-correct-response\b[\s\S]*?<\/qti-correct-response>/g)]
        .map((m) => m[0].replace(/\s+/g, ' ').replace(/> </g, '><'))
        .sort();
    const lost: string[] = [];
    for (const c of converted) {
      const saved = save(c.output, false).xml;
      if (JSON.stringify(keys(saved)) !== JSON.stringify(keys(c.output))) lost.push(c.name);
    }
    expect(lost).toEqual([]);
  });

  it('[info§4.1] one small edit per question type changes only that character and stays valid', async () => {
    const perKind = new Map<string, number>();
    const bad: string[] = [];
    const outputs: Record<string, string> = {};
    const declChanges = new Map<string, string[]>();
    for (const c of converted) {
      const plain = save(c.output, false).xml;
      const r = save(c.output, true);
      if (!r.edited) {
        continue;
      }
      perKind.set(r.kind ?? '?', (perKind.get(r.kind ?? '?') ?? 0) + 1);
      outputs[c.name] = r.xml;
      if (!r.xml.includes(MARK)) bad.push(`${c.name}: the edit is not in the output`);
      else {
        const typed = r.xml.replace(MARK, '');
        if (bodyOf(typed) !== bodyOf(plain))
          bad.push(`${c.name}: more than the typed character changed in the body`);
        for (const d of declarationChanges(plain, typed))
          declChanges.set(d, [...(declChanges.get(d) ?? []), c.name]);
      }
    }
    // Every question type with text in it was edited at least once (the rest has nothing to type into: a
    // text entry, a slider's bounds, a media or position-object stage; their XML is covered by the save above).
    expect([...perKind.keys()].sort()).toEqual([
      'qti-associate-interaction',
      'qti-choice-interaction',
      'qti-drawing-interaction',
      'qti-extended-text-interaction',
      'qti-gap-match-interaction',
      'qti-graphic-associate-interaction',
      'qti-graphic-gap-match-interaction',
      'qti-graphic-order-interaction',
      'qti-hotspot-interaction',
      'qti-inline-choice-interaction',
      'qti-match-interaction',
      'qti-order-interaction',
      'qti-select-point-interaction',
      'qti-slider-interaction',
      'qti-upload-interaction',
    ]);
    // Typing in a question changes no declaration and no scoring: what only adds (normal-maximum, MAXSCORE) would
    // be allowed, what changes the meaning (mc_calc5: cardinality multiple with max-choices 1 made single;
    // external-scored on a question that was already scored by a person) never silently. The text of a question
    // is not what decides its scoring, so the scoring is not written again for it.
    expect([...declChanges.keys()]).toEqual([]);
    const results = await validateXsd(outputs, 'asi-3.0.1');
    for (const [name, r] of Object.entries(results))
      if (!r.valid) bad.push(`${name}: ${r.errors[0] ?? ''}`);
    expect(bad).toEqual([]);
  });

  // Decided by the lead (2026-12-19): a change in a question may add normal-maximum and a MAXSCORE outcome, but must
  // not silently turn a multiple cardinality into single or mark a response as scored by a person. Open until
  // model-dev changes the declaration sync; then remove `fails` (the edit test above also stops listing them).
});
