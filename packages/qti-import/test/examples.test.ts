import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseXml, rp, type XmlElement } from '@qti3-editor/qti-model';
import { convertQti2 } from '../src';
import { loadItems2, loadItems21, repoRoot, validateXsd } from './helpers';

/**
 * The official QTI 2.2 examples of 1EdTech (spec/examples-qti2, fetched by node spec/tools/fetch-qti2.mjs) as
 * input, and the official QTI 3.0 versions of the same items (spec/examples) as golden output
 * (ADR 0063 section 6, layer 1).
 */
const items = loadItems2();

describe('the official QTI 2.2 examples', () => {
  const converted = items.map((i) => ({ ...i, result: convertQti2(i.xml) }));

  it('has the corpus', () => {
    expect(items.length).toBeGreaterThanOrEqual(75);
  });

  it('[info§4.1] converts every item without an error in the report', () => {
    for (const c of converted) {
      expect({
        name: c.name,
        errors: c.result.report.messages.filter((m) => m.level === 'error'),
      }).toEqual({ name: c.name, errors: [] });
      expect(c.result.output, c.name).not.toBeNull();
      expect(c.result.report.draft, c.name).toBe(false);
    }
  });

  it('[info§4.1] writes valid QTI 3.0.1 (ASI 3.0.1 schema) for every item', async () => {
    const docs = Object.fromEntries(converted.map((c) => [c.name, c.result.output ?? '']));
    const results = await validateXsd(docs, 'asi-3.0.1');
    for (const [name, r] of Object.entries(results))
      expect({ name, errors: r.errors }).toEqual({ name, errors: [] });
  });

  it('reports only what the mapping says: info for the form changes, nothing else for these items', () => {
    const seen = new Set(
      converted.flatMap((c) => c.result.report.messages.map((m) => `${m.level} ${m.code}`)),
    );
    expect([...seen].sort()).toEqual(
      [
        'info import.base-type-changed',
        'info import.content-wrapped',
        'info import.picture-object',
        'info import.template-uri',
        'warning import.required-attribute-written',
        'warning import.source-error',
        // A picture whose object has no fallback text: the teacher describes it.
        'warning import.picture-object',
      ].sort(),
    );
  });
});

// ---- golden: the official 3.0 version of the same item ---------------------------------------

/**
 * The official 3.0 files keep the deprecated `object` for the picture of a graphic interaction; the
 * converter writes `img` (info§5.68.5). Read theirs the same way before comparing.
 */
function asImg(el: XmlElement): XmlElement {
  const children = el.children.map((c) => (c.kind === 'element' ? asImg(c) : c));
  if (el.name !== 'object' || !/^image\//.test(el.attributes['type'] ?? ''))
    return { ...el, children };
  const rest = { ...el.attributes };
  const data = rest['data'];
  delete rest['data'];
  delete rest['type'];
  const alt = el.children
    .map((c) => (c.kind === 'text' ? c.value : ''))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
  return { ...el, name: 'img', attributes: { ...rest, src: data ?? '', alt }, children: [] };
}

/** One line per element: its path, attributes and own text, without whitespace and comments. */
function skeleton(el: XmlElement, path: string, out: string[], isRoot: boolean): void {
  const attrs = Object.entries(el.attributes)
    .filter(([k, v]) => v !== undefined && !k.startsWith('xsi:') && !(isRoot && k === 'identifier'))
    .map(([k, v]): [string, string] => {
      const value = String(v).trim();
      // The same standard template in any of its spellings (ADR 0014).
      // A SCORE declared as an integer is declared as a float on purpose (import.base-type-changed):
      // the 3.0 standard templates set a float. The official file keeps the integer.
      if (
        k === 'base-type' &&
        el.attributes['identifier'] === 'SCORE' &&
        el.name === 'qti-outcome-declaration'
      )
        return [k, value === 'integer' ? 'float' : value];
      return [k, k === 'template' ? (rp.rpTemplateName(value) ?? value) : value];
    })
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join(' ');
  const text = el.children
    .map((c) => (c.kind === 'text' ? c.value : ''))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
  out.push(`${path}/${el.name} [${attrs}] "${text}"`);
  for (const c of el.children)
    if (c.kind === 'element') skeleton(c, `${path}/${el.name}`, out, false);
}
const skeletonOf = (xml: string): string[] => {
  const out: string[] = [];
  skeleton(asImg(parseXml(xml).root), '', out, true);
  return out;
};

/**
 * Official 3.0 files that carry the name of a 2.2 example but are another item, so there is no
 * golden output for them. The reason is part of the report of the golden comparison.
 */
const OTHER_ITEM = new Map([
  [
    'hint.xml',
    'the 3.0 file is another item: hints in a feedback block instead of inline feedback',
  ],
  ['data-attributes.xml', 'the 3.0 file is another item (a choice item with the same file name)'],
  [
    'nested_object.xml',
    'the 3.0 file shows the postcard in a figure; the 2.2 file nests objects in a div',
  ],
]);

describe('the official QTI 3.0 versions of the same items', () => {
  const where = [
    'spec/examples/qti-examples/qtiv3-examples/packaging/items',
    'spec/examples/qti-examples/QTI3_BPIG_Examples/items',
  ].map((p) => join(repoRoot, p));
  const pairs = items
    .map((i) => {
      const base = i.name.split('/').pop() ?? '';
      const gold = where.map((w) => join(w, base)).find((p) => existsSync(p));
      return gold
        ? { name: i.name, base, xml: i.xml, gold: readFileSync(gold, 'utf8') }
        : undefined;
    })
    .filter((p) => p !== undefined);

  it('finds the 3.0 versions', () => {
    expect(pairs.length).toBeGreaterThanOrEqual(50);
  });

  it('[info§4.1] gives the same elements, attributes and text as the 3.0 version (the template URI in any spelling)', () => {
    let same = 0;
    for (const p of pairs) {
      const mine = skeletonOf(convertQti2(p.xml).output ?? '');
      const theirs = skeletonOf(p.gold);
      const equal = mine.length === theirs.length && mine.every((l, i) => l === theirs[i]);
      if (OTHER_ITEM.has(p.base)) {
        expect(
          equal,
          `${p.base} is listed as another item but is equal: remove it from OTHER_ITEM`,
        ).toBe(false);
        continue;
      }
      if (!equal) {
        const i = mine.findIndex((l, k) => l !== theirs[k]);
        expect({ name: p.name, mine: mine[i], theirs: theirs[i] }).toEqual({
          name: p.name,
          mine: theirs[i],
          theirs: theirs[i],
        });
      }
      same++;
    }
    expect(same).toBeGreaterThanOrEqual(45);
  });
});

describe('the QTI 2.1 sample items', () => {
  const items21 = loadItems21();
  const converted = items21.map((i) => ({ ...i, result: convertQti2(i.xml) }));

  it('has the samples', () => {
    expect(items21.length).toBeGreaterThanOrEqual(35);
    for (const c of converted) expect(c.result.report.version, c.name).toBe('2.1');
  });

  it('converts every item and writes valid QTI 3.0.1', async () => {
    const docs = Object.fromEntries(converted.map((c) => [c.name, c.result.output ?? '']));
    const results = await validateXsd(docs, 'asi-3.0.1');
    const bad = Object.entries(results)
      .filter(([, r]) => !r.valid)
      .map(([name, r]) => ({ name, errors: r.errors.slice(0, 2) }));
    expect(bad).toEqual([]);
    const errors = converted.flatMap((c) =>
      c.result.report.messages
        .filter((m) => m.level === 'error')
        .map((m) => `${c.name}: ${m.code} ${m.path}`),
    );
    expect(errors).toEqual([]);
  });
});
