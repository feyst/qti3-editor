import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  attributesOf,
  checkAttributeValue,
  parseItem,
  serializeItem,
  type AttributeDescription,
} from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import { EditorState } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import {
  attributeSection,
  editAttribute,
  elementNameOf,
  groupedRows,
  readAttribute,
  type AttributeHolder,
} from '../src/page/sharedAttributes';
import { initialDoc, writeItem } from '../src/view/itemBridge';
import { repoRoot } from '../../qti-model/test/helpers/examples';
import { validateXsd } from './helpers';

/** impl: info§5.2#Data_ARIABase (shared attributes), vocab§1.1.1.4 (keyshortcuts), ADR 0011, ADR 0016. */
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"
 xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
 xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd"
 identifier="i" title="t" adaptive="false" time-dependent="false" xml:lang="en">
 <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
  <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
 </qti-response-declaration>
 <qti-item-body>
  <p>Text <strong>bold</strong> <img src="a.png" alt="a"/></p>
  <ul><li>one</li></ul>
  <table><tbody><tr><th>h</th><td>c</td></tr></tbody></table>
  <video controls="controls"><source src="v.mp4" type="video/mp4"/></video>
  <audio controls="controls"><source src="a.mp3" type="audio/mpeg"/></audio>
  <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
   <qti-simple-choice identifier="A">x</qti-simple-choice>
   <qti-simple-choice identifier="B">y</qti-simple-choice>
  </qti-choice-interaction>
 </qti-item-body>
 <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/>
</qti-assessment-item>`;

const item = parseItem(ITEM);

type Finder = string | ((node: PMNode) => boolean);
const matches = (node: PMNode, f: Finder): boolean =>
  typeof f === 'string' ? node.type.name === f : f(node);

function find(doc: PMNode, f: Finder): { node: PMNode; pos: number } {
  let found: { node: PMNode; pos: number } | undefined;
  doc.descendants((node, pos) => {
    if (!found && matches(node, f)) found = { node, pos };
    return !found;
  });
  if (!found) throw new Error('no such node');
  return found;
}

const media = (name: string) => (n: PMNode) => n.type.name === 'media' && elementNameOf(n) === name;

/** Sets an attribute on the first match, as Properties does: the patch goes to `setNodeMarkup`. */
function setOn(doc: PMNode, f: Finder, name: string, value: string): PMNode {
  const { node, pos } = find(doc, f);
  const edit = editAttribute(node, name, value);
  if (!edit.ok) throw new Error(`${name}: ${edit.error}`);
  const state = EditorState.create({ doc });
  return state.apply(state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...edit.patch })).doc;
}

describe('elementNameOf', () => {
  const doc = initialDoc(item);
  it.each<[Finder, string]>([
    ['paragraph', 'p'],
    ['list_item', 'li'],
    ['table_cell', 'td'],
    ['table_header', 'th'],
    ['image', 'img'],
    ['interaction', 'qti-choice-interaction'],
    [media('video'), 'video'],
    [media('audio'), 'audio'],
  ])('maps %s to %s', (f, element) => {
    expect(elementNameOf(find(doc, f).node)).toBe(element);
  });
});

describe('attributeSection reads what the XSD says, with no table of its own (asi-3.0.1)', () => {
  const doc = initialDoc(item);
  it.each<[Finder, string]>([
    ['paragraph', 'p'],
    ['list_item', 'li'],
    ['table_cell', 'td'],
    ['table_header', 'th'],
    ['interaction', 'qti-choice-interaction'],
    [media('video'), 'video'],
    [media('audio'), 'audio'],
    ['image', 'img'],
  ])('%s: rows are the shared attributes of %s', (f, element) => {
    const section = attributeSection(find(doc, f).node);
    expect(section?.element).toBe(element);
    const offered = (attributesOf(element)?.shared ?? [])
      .filter((a) => a.offered && a.name !== 'xml:lang')
      .map((a) => a.name);
    const rows = section?.rows.map((r) => r.name) ?? [];
    for (const name of offered) expect(rows).toContain(name);
    expect(rows).toContain('id');
    expect(rows).toContain('class');
    expect(rows).toContain('aria-live');
    expect(rows).not.toContain('aria-keyshorts');
    expect(rows).not.toContain('xml:lang');
    expect(groupedRows(section?.rows ?? []).map((g) => g.group)).toEqual([
      ...new Set(section?.rows.map((r) => r.group)),
    ]);
  });

  it('puts aria-keyshortcuts of an empty element in data-qti-aria-keyshortcuts (ADR 0011)', () => {
    const img = find(doc, 'image').node;
    expect(attributeSection(img)?.rows.find((r) => r.name === 'aria-keyshortcuts')?.storedAs).toBe(
      'data-qti-aria-keyshortcuts',
    );
    const p = find(doc, 'paragraph').node;
    expect(attributeSection(p)?.rows.find((r) => r.name === 'aria-keyshortcuts')?.storedAs).toBe(
      'aria-keyshortcuts',
    );
    const next = setOn(doc, 'image', 'aria-keyshortcuts', 'Alt+K');
    const written = find(next, 'image').node;
    expect(written.attrs['data']).toEqual({ 'data-qti-aria-keyshortcuts': 'Alt+K' });
    expect(written.attrs['aria']).toEqual({});
    expect(readAttribute(written, 'aria-keyshortcuts')).toBe('Alt+K');
    // an `aria-keyshorts` that was read stays and is listed, but is never offered
    const typo: AttributeHolder = {
      type: { name: 'image' },
      attrs: { ...written.attrs, aria: { 'aria-keyshorts': 'x' } },
    };
    expect(attributeSection(typo)?.rows.find((r) => r.name === 'aria-keyshorts')).toMatchObject({
      offered: false,
      value: 'x',
    });
  });

  it('lists free data-* attributes and takes new ones only with a valid name', () => {
    const doc2 = setOn(doc, 'paragraph', 'data-extra', 'v');
    const p = find(doc2, 'paragraph').node;
    expect(attributeSection(p)?.data).toEqual([{ name: 'data-extra', value: 'v' }]);
    expect(editAttribute(p, 'data-Bad', 'v')).toEqual({ ok: false, error: 'invalid-data-name' });
    expect(editAttribute(p, 'nonsense', 'v')).toEqual({ ok: false, error: 'unknown-attribute' });
    expect(editAttribute(p, 'data-ssml', 'x')).toMatchObject({ ok: true });
  });

  it('checks the value with checkAttributeValue and removes with an empty value', () => {
    const p = find(doc, 'paragraph').node;
    expect(editAttribute(p, 'aria-live', 'loud')).toEqual({
      ok: false,
      error: 'invalid-enum-value',
    });
    expect(editAttribute(p, 'aria-hidden', 'maybe')).toEqual({
      ok: false,
      error: 'invalid-boolean',
    });
    expect(editAttribute(p, 'dir', 'up')).toEqual({ ok: false, error: 'invalid-enum-value' });
    expect(editAttribute(p, 'id', '1bad')).toEqual({ ok: false, error: 'invalid-identifier' });
    const set = setOn(doc, 'paragraph', 'aria-live', 'polite');
    expect(readAttribute(find(set, 'paragraph').node, 'aria-live')).toBe('polite');
    const cleared = setOn(set, 'paragraph', 'aria-live', '');
    expect(find(cleared, 'paragraph').node.attrs['aria']).toEqual({});
  });
});

describe('a shared attribute on each group is written and the XML is XSD-valid (asi-3.0.1)', () => {
  const GROUPS: Array<[string, Finder, string, string]> = [
    ['interaction', 'interaction', 'class', 'qti-orientation-vertical'],
    ['interaction', 'interaction', 'aria-label', 'Pick one'],
    ['inline', 'image', 'data-ssml', '{"x":1}'],
    ['inline', 'image', 'aria-keyshortcuts', 'Alt+K'],
    ['li', 'list_item', 'aria-live', 'polite'],
    ['td', 'table_cell', 'dir', 'rtl'],
    ['th', 'table_header', 'id', 'head1'],
    ['video', media('video'), 'aria-label', 'Intro video'],
    ['audio', media('audio'), 'class', 'qti-hide'],
  ];
  it.each(GROUPS)('%s: %s %s', async (_group, f, name, value) => {
    const next = setOn(initialDoc(item), f, name, value);
    const xml = serializeItem(writeItem(item, next), { asiVersion: 'preserve' });
    const { node } = find(next, f);
    expect(readAttribute(node, name)).toBe(value);
    const result = (await validateXsd({ item: xml }))['item'];
    expect({ errors: result?.errors }).toEqual({ errors: [] });
    // reading it back gives the same value
    const again = find(initialDoc(parseItem(xml)), f).node;
    expect(readAttribute(again, name)).toBe(value);
  });
});

describe('the other storage forms', () => {
  it('a gap match part keeps its attributes in a record (xmlAttrs)', () => {
    const gap: AttributeHolder = {
      type: { name: 'gap' },
      attrs: { xmlAttrs: { identifier: 'G1' } },
    };
    expect(elementNameOf(gap)).toBe('qti-gap');
    const edit = editAttribute(gap, 'class', 'qti-x');
    expect(edit).toEqual({ ok: true, patch: { xmlAttrs: { identifier: 'G1', class: 'qti-x' } } });
    expect(readAttribute({ ...gap, attrs: { xmlAttrs: { class: 'qti-x' } } }, 'class')).toBe(
      'qti-x',
    );
  });

  it('a mark is an element of its own, with the common attributes', () => {
    const strong: AttributeHolder = {
      type: { name: 'strong' },
      isMark: true,
      attrs: { id: null, classes: [], aria: {}, data: {}, extra: {} },
    };
    expect(elementNameOf(strong)).toBe('strong');
    expect(editAttribute(strong, 'lang', 'nl')).toEqual({ ok: true, patch: { lang: 'nl' } });
    expect(editAttribute(strong, 'class', 'a b')).toEqual({
      ok: true,
      patch: { classes: ['a', 'b'] },
    });
    expect(attributeSection(strong)?.rows.map((r) => r.name)).toContain('dir');
  });

  it('[asi-3.0.1] gives no section for text or for an element the XSD does not know', () => {
    expect(attributeSection({ type: { name: 'text' }, attrs: {} })).toBeUndefined();
    expect(editAttribute({ type: { name: 'text' }, attrs: {} }, 'id', 'a')).toEqual({
      ok: false,
      error: 'unknown-attribute',
    });
  });
});

/**
 * Every shared coverage (ADR 0008: `spec/coverage/index.json`, section `shared`) is proved by one
 * representative element per base type (`declaredIn`): the attribute is set through the functions of
 * Properties (`attributeSection` for the type, `editAttribute` for the value check), the item is
 * serialised, XSD-valid (ASI 3.0.1) and reads back. A static check shows that one representative is
 * enough: every element the matrix ties to that coverage has the attribute in the XSD, of the same type.
 *
 * impl: info§5.2#Data_ARIABase, info§7.1 (ARIABaseEmptyDType, BaseSequence*DType), vocab§1.1.1.4, ADR 0008.
 */
interface SharedCoverage {
  declaredIn: string;
  attribute: string;
  tests: string[];
}
interface MatrixRow {
  kind: string;
  element: string;
  attribute: string;
  declaredIn?: string;
}

const coverageDir = join(repoRoot, 'spec/coverage');
const readJson = (file: string): unknown =>
  JSON.parse(readFileSync(join(coverageDir, file), 'utf8'));
const index = readJson('index.json') as {
  shared: SharedCoverage[];
  files: Array<{ file: string }>;
};
const matrixRows: MatrixRow[] = index.files.flatMap(
  (f) => (readJson(f.file) as { entries: MatrixRow[] }).entries,
);
const bareName = (element: string): string => element.replace(/\[.*\]$/, '');

const SHARED_ITEM = ITEM.replace(
  '</qti-item-body>',
  `<p>Pick <qti-inline-choice-interaction response-identifier="R2">
     <qti-inline-choice identifier="X">x</qti-inline-choice>
     <qti-inline-choice identifier="Y">y</qti-inline-choice>
    </qti-inline-choice-interaction></p>
 </qti-item-body>`,
).replace(
  '<qti-item-body>',
  `<qti-response-declaration identifier="R2" cardinality="single" base-type="identifier"/>
 <qti-item-body>`,
);
const sharedItem = parseItem(SHARED_ITEM);

const inlineChoice = (n: PMNode) =>
  n.type.name === 'interaction_inline' && elementNameOf(n) === 'qti-inline-choice-interaction';

/** The element that stands for each base type of the shared coverage. */
const REPRESENTATIVE: Record<string, { element: string; finder: Finder }> = {
  ARIABaseDType: { element: 'p', finder: 'paragraph' },
  ARIABaseEmptyDType: { element: 'img', finder: 'image' },
  BasePromptInteractionDType: { element: 'qti-choice-interaction', finder: 'interaction' },
  BaseSequenceDType: { element: 'li', finder: 'list_item' },
  BaseSequenceFullDType: { element: 'qti-inline-choice-interaction', finder: inlineChoice },
  BaseSequenceXBaseDType: { element: 'p', finder: 'paragraph' },
  BaseSequenceXBaseEmptyDType: { element: 'img', finder: 'image' },
};

/** A valid value for an attribute, chosen by its type in the XSD (never a table per attribute). */
function valueFor(info: AttributeDescription): string {
  switch (info.kind) {
    case 'enum':
      return info.values?.[info.values.length - 1] ?? '';
    case 'boolean':
      return 'true';
    case 'integer':
    case 'number': {
      const n = Math.max(2, info.min ?? 2);
      return String(info.max !== undefined ? Math.min(n, info.max) : n);
    }
    case 'list':
      return info.itemValues?.[0]?.split(/\s+/)[0] ?? 'qti-one qti-two';
    case 'identifier':
      return 'rep-id';
    case 'uri':
      return 'https://example.org/base/';
    case 'union':
      return 'en';
    default:
      return 'text';
  }
}

describe('every shared coverage (info§5.2#Data_ARIABase, ADR 0008): one representative per base type, set, written, XSD-valid, read back (ASI 3.0.1)', () => {
  const byGroup = new Map<string, SharedCoverage[]>();
  for (const s of index.shared)
    byGroup.set(s.declaredIn, [...(byGroup.get(s.declaredIn) ?? []), s]);

  it('has a representative for every base type of the shared coverage', () => {
    expect([...byGroup.keys()].filter((g) => REPRESENTATIVE[g] === undefined)).toEqual([]);
  });

  const written: Record<string, string> = {};
  const plan = new Map<string, Array<{ name: string; value: string }>>();

  it.each([...byGroup.keys()])(
    '%s: sets every shared attribute through Properties',
    (declaredIn) => {
      const rep = REPRESENTATIVE[declaredIn];
      if (!rep) throw new Error(`no representative for ${declaredIn}`);
      let doc = initialDoc(sharedItem);
      const done: Array<{ name: string; value: string }> = [];
      for (const { attribute } of byGroup.get(declaredIn) ?? []) {
        const { node } = find(doc, rep.finder);
        const section = attributeSection(node);
        expect(section?.element, declaredIn).toBe(rep.element);
        const free = attribute === 'data-*';
        const row = section?.rows.find((r) => r.name === attribute);
        const name = free ? 'data-extra' : attribute;
        if (!free && !row) throw new Error(`${rep.element} has no row ${attribute} in Properties`);
        const value = free ? 'free' : valueFor(row as AttributeDescription);
        // the value is valid by the same check the Properties field uses
        if (row) expect(checkAttributeValue(row, value), `${attribute}=${value}`).toBeUndefined();
        doc = setOn(doc, rep.finder, name, value);
        done.push({ name, value });
      }
      plan.set(declaredIn, done);
      written[declaredIn] = serializeItem(writeItem(sharedItem, doc), { asiVersion: 'preserve' });
    },
  );

  it('is XSD-valid with all attributes set, and reads back the same (one batch)', async () => {
    const results = await validateXsd(written);
    for (const declaredIn of byGroup.keys()) {
      expect({ declaredIn, errors: results[declaredIn]?.errors }).toEqual({
        declaredIn,
        errors: [],
      });
      const rep = REPRESENTATIVE[declaredIn];
      const again = find(
        initialDoc(parseItem(written[declaredIn] ?? '')),
        rep?.finder ?? 'paragraph',
      ).node;
      for (const { name, value } of plan.get(declaredIn) ?? [])
        expect(readAttribute(again, name), `${declaredIn} ${name}`).toBe(value);
    }
  });

  const tied = matrixRows.filter(
    (r) =>
      r.kind === 'attribute' &&
      r.declaredIn !== undefined &&
      index.shared.some((s) => s.declaredIn === r.declaredIn && s.attribute === r.attribute),
  );

  it('ties at least the rows the matrix has to the shared coverage', () => {
    expect(tied.length).toBeGreaterThan(4000);
  });

  it('every element tied to a coverage has the attribute in the XSD, of the same type as the representative', () => {
    const problems: string[] = [];
    const seen = new Set<string>();
    for (const r of tied) {
      const element = bareName(r.element);
      const key = `${r.declaredIn ?? ''}|${element}|${r.attribute}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const rep = REPRESENTATIVE[r.declaredIn ?? ''];
      const info = attributesOf(element);
      if (!info) {
        problems.push(`${key}: unknown element`);
        continue;
      }
      const free = r.attribute === 'data-*';
      const own = info.shared.find((a) => a.name === r.attribute);
      if (free) {
        if (!info.dataAttributes) problems.push(`${key}: no anyAttribute`);
        continue;
      }
      if (!own) {
        problems.push(`${key}: not a shared attribute of ${element}`);
        continue;
      }
      const repOwn = attributesOf(rep?.element ?? '')?.shared.find((a) => a.name === r.attribute);
      const same = (a: AttributeDescription, b?: AttributeDescription) =>
        b !== undefined &&
        a.kind === b.kind &&
        JSON.stringify(a.values ?? null) === JSON.stringify(b.values ?? null) &&
        a.min === b.min &&
        a.max === b.max;
      if (!same(own, repOwn)) problems.push(`${key}: differs from ${rep?.element ?? ''}`);
    }
    expect(problems).toEqual([]);
  });
});
