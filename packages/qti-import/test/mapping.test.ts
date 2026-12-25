import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { allowsChild, attributesOf, parseXml, type XmlElement } from '@qti3-editor/qti-model';
import { convertQti2 } from '../src';
import {
  ATTRIBUTE_RENAME,
  ELEMENT_MAP,
  NO_ELEMENT,
  RESOURCE_TYPES,
  REQUIRED_IN_3,
  WRAP_IN_CONTENT_BODY,
  WRITE_DEFAULTS,
} from '../src/generated/mapping';
import { repoRoot } from './helpers';

/**
 * Every row of the generated mapping (spec/mapping/qti2-to-qti3.json, ADR 0063 section 4) is
 * exercised: a small 2.x item with the construct, converted, and the result checked against what the
 * row says. Rows outside an item (tests, sections, manifests) belong to step 3.
 */
const read = (p: string): unknown => JSON.parse(readFileSync(join(repoRoot, p), 'utf8'));

interface Attr {
  name: string;
  type?: { base: string; enum?: string[]; of?: unknown };
  use: string;
}
interface Inv {
  elements: Record<string, { ns?: string; attributes: Attr[]; parents: string[] }>;
}
interface Row {
  id: string;
  versions: string[];
  class: 'A' | 'B' | 'C';
  rule: string;
  from: string & { element: string; attribute: string };
  to: string | null | { element: string; attribute: string };
  valuesNotConvertible?: string[];
  valueMap?: Record<string, string>;
  writeDefault?: { value: string };
  valueRule?: string;
}
interface Mapping {
  elements: Row[];
  attributes: Row[];
  resourceTypes: Row[];
}

const mapping = read('spec/mapping/qti2-to-qti3.json') as Mapping;
const inv: Record<string, Inv> = {
  '2.1': read('spec/mapping/qti2-inventory-2.1.json') as Inv,
  '2.2': read('spec/mapping/qti2-inventory-2.2.json') as Inv,
};
const NS: Record<string, string> = {
  '2.1': 'http://www.imsglobal.org/xsd/imsqti_v2p1',
  '2.2': 'http://www.imsglobal.org/xsd/imsqti_v2p2',
};
const HTML5 = 'http://www.imsglobal.org/xsd/imsqtiv2p2_html5_v1p0';

/** The names from the item root down to an element, through the parents of the 2.x inventory. */
function chainTo(v: string, name: string): string[] | undefined {
  const els = inv[v]?.elements ?? {};
  const next = new Map<string, string>(); // the child on the way down, per element
  const queue = [name];
  const seen = new Set(queue);
  while (queue.length) {
    const cur = queue.shift() as string;
    if (cur === 'assessmentItem') {
      const chain = [cur];
      for (let n = next.get(cur); n !== undefined; n = next.get(n)) chain.push(n);
      return chain;
    }
    for (const p of els[cur]?.parents ?? []) {
      if (seen.has(p)) continue;
      seen.add(p);
      next.set(p, cur);
      queue.push(p);
    }
  }
  return undefined;
}

let idCounter = 0;
function sampleValue(a: Attr, gone: readonly string[] = []): string {
  const t = a.type;
  // A row with values 3.0 does not know is tested with such a value: it must be reported.
  if (gone.length > 0) return gone[0] ?? 'x';
  if (t?.enum) return t.enum[0] ?? 'x';
  switch (t?.base) {
    case 'xs:int':
    case 'xs:integer':
    case 'xs:nonNegativeInteger':
    case 'xs:positiveInteger':
      return '1';
    case 'xs:double':
    case 'xs:float':
      return '1.5';
    case 'xs:boolean':
      return 'true';
    case 'xs:ID':
      return `id${String(++idCounter)}`;
    case 'list': {
      const of = t.of as { enum?: string[] } | undefined;
      return of?.enum?.[0] ?? 'x';
    }
    default:
      return 'x';
  }
}

/** A 2.x item that holds `name` (with attributes) in the place the inventory says it can stand. */
function buildItem(v: string, name: string, attrs: Record<string, string>): string | undefined {
  const chain = chainTo(v, name);
  if (!chain) return undefined;
  const ns = inv[v]?.elements[name]?.ns === HTML5 ? ` xmlns="${HTML5}"` : '';
  const attributes = Object.entries(attrs)
    .map(([k, x]) => ` ${k}="${x}"`)
    .join('');
  let inner = `<${name}${ns}${attributes}/>`;
  for (const p of chain.slice(1, -1).reverse()) inner = `<${p}>${inner}</${p}>`;
  return `<assessmentItem xmlns="${NS[v] ?? ''}" identifier="i" title="t" adaptive="false" timeDependent="false">${inner}</assessmentItem>`;
}

const find = (el: XmlElement, name: string): XmlElement | undefined => {
  if (el.name === name) return el;
  for (const c of el.children)
    if (c.kind === 'element') {
      const r = find(c, name);
      if (r) return r;
    }
  return undefined;
};

describe('the generated tables agree with the QTI 3.0 model', () => {
  it('every target element and attribute exists in QTI 3.0.1', () => {
    for (const [from, to] of Object.entries(ELEMENT_MAP))
      expect(attributesOf(to), `${from} -> ${to}`).toBeDefined();
    for (const [el, attrs] of Object.entries(WRITE_DEFAULTS))
      for (const a of Object.keys(attrs))
        expect(
          attributesOf(ELEMENT_MAP[el] ?? '')?.all.some((x) => x.name === a),
          `${el}@${a}`,
        ).toBe(true);
    for (const [el, attrs] of Object.entries(ATTRIBUTE_RENAME))
      for (const a of Object.values(attrs))
        expect(
          attributesOf(ELEMENT_MAP[el] ?? '')?.all.some((x) => x.name === a),
          `${el}@${a}`,
        ).toBe(true);
    for (const [el, attrs] of Object.entries(REQUIRED_IN_3))
      for (const a of Object.keys(attrs))
        expect(
          attributesOf(ELEMENT_MAP[el] ?? '')?.all.some((x) => x.name === a),
          `${el}@${a}`,
        ).toBe(true);
  });

  it('[asi-3.0.1] the blocks that wrap their content allow a qti-content-body, and that is what 3.0 wants', () => {
    for (const w of WRAP_IN_CONTENT_BODY) expect(allowsChild(w, 'qti-content-body'), w).toBe(true);
  });

  it('no 2.x element is both mapped and listed as without counterpart', () => {
    for (const n of Object.keys(NO_ELEMENT)) expect(ELEMENT_MAP[n]).toBeUndefined();
  });

  it('every manifest resource type of 2.x maps to a 3.0 one with the same kind; usagedata to qtiusagedata/xml', () => {
    for (const [from, to] of Object.entries(RESOURCE_TYPES))
      if (!from.includes('usagedata'))
        expect(to.replace('xmlv3p0', ''), from).toBe(from.replace(/xmlv2p\d/, ''));
    expect(RESOURCE_TYPES['imsqti_usagedata_xmlv2p2']).toBe('qtiusagedata/xml');
  });
});

describe('every element row', () => {
  const rows = mapping.elements.filter((r) => r.class === 'A' || r.class === 'C');
  it('converts, or is reported where QTI 3.0 does not allow it', () => {
    let tried = 0;
    const failures: string[] = [];
    for (const row of rows) {
      const name = row.from as string;
      for (const v of row.versions) {
        const xml = name === 'assessmentItem' ? undefined : buildItem(v, name, {});
        if (!xml) continue;
        tried++;
        // A sample of one element has incomplete rules by construction.
        const r = convertQti2(xml, { keepBrokenRules: true });
        const converted =
          typeof row.to === 'string' &&
          r.output !== null &&
          find(parseXml(r.output).root, row.to) !== undefined;
        const reported = r.report.messages.some((m) => m.level !== 'info' && m.element === name);
        if (row.class === 'A' ? !(converted || reported) : !reported)
          failures.push(`${row.id} (${v})`);
      }
    }
    expect(failures).toEqual([]);
    expect(tried).toBeGreaterThan(180);
  });
});

describe('every attribute row', () => {
  it('is converted as the row says, or reported', () => {
    const rows = mapping.attributes;
    let tried = 0;
    const failures: string[] = [];
    for (const row of rows) {
      const f = row.from as unknown as { element: string; attribute: string };
      if (f.attribute.startsWith('xml:') || f.attribute === 'xmlns') continue;
      for (const v of row.versions) {
        const a = inv[v]?.elements[f.element]?.attributes.find((x) => x.name === f.attribute);
        if (!a) continue;
        const value =
          row.rule === 'value-not-valid'
            ? '-1'
            : sampleValue(a, row.valuesNotConvertible ?? Object.keys(row.valueMap ?? {}));
        const xml = buildItem(v, f.element, { [f.attribute]: value });
        if (!xml) continue;
        tried++;
        // A sample of one element has incomplete rules by construction.
        const r = convertQti2(xml, { keepBrokenRules: true });
        const notAllowedHere = r.report.messages.some(
          (m) => m.code === 'import.child-not-allowed' || m.code === 'import.element-not-converted',
        );
        if (notAllowedHere) continue;
        const to = typeof row.to === 'object' && row.to ? row.to : undefined;
        const out =
          r.output === null ? undefined : find(parseXml(r.output).root, to?.element ?? '');
        if (!to && row.class === 'A') continue; // no effect, dropped without a report
        if (row.class === 'C' || !to) {
          const said = r.report.messages.some(
            (m) => m.attribute === f.attribute && m.level !== 'info',
          );
          if (!said) failures.push(`${row.id} (${v}): not reported`);
        } else if (
          out?.attributes[to.attribute] !==
          (row.rule === 'use-extension' ? `ext:${value}` : (row.valueMap?.[value] ?? value))
        ) {
          const said = r.report.messages.some(
            (m) => m.attribute === f.attribute && m.level !== 'info',
          );
          if (!said)
            failures.push(
              `${row.id} (${v}): ${String(out?.attributes[to.attribute])} instead of ${value}`,
            );
        }
      }
    }
    expect(failures).toEqual([]);
    expect(tried).toBeGreaterThan(1500);
  });
});
