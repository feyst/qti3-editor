import { describe, expect, it } from 'vitest';
import { parseXml, rp, serializeXml, unprettyXml, type XmlDocument, type XmlElement } from '../src';
import { checkSerializable, validate } from '../src/validation';
import { INTERACTION_ELEMENTS } from '../src/generated/schema';
import type { XmlNode } from '../src/xml/nodes';
import { randomItem, randomTest } from './helpers/random-qti';
import { validateXsd } from './helpers/validate';

/**
 * Round trip as a property, on random documents from the schema with a fixed seed: what is written
 * is valid against ASI 3.0.1, reads back as the same tree, and is written again byte for byte.
 */
const SEED = Number(process.env['QTI_SEED'] ?? 20261225);
const ITEM_ROUNDS = Number(process.env['QTI_ROUNDS'] ?? 4);
const TESTS = 30;

function documents(): Record<string, XmlDocument> {
  const random = rp.seededRandom(SEED);
  const out: Record<string, XmlDocument> = {};
  for (let round = 0; round < ITEM_ROUNDS; round += 1)
    INTERACTION_ELEMENTS.forEach((interaction, i) => {
      const n = round * INTERACTION_ELEMENTS.length + i;
      out[`${interaction} ${String(n)}`] = randomItem(random, interaction, n);
    });
  for (let n = 0; n < TESTS; n += 1) out[`test ${String(n)}`] = randomTest(random, n);
  return out;
}

/** The tree without what XML itself does not keep: how text is split, and empty text. */
function plain(node: XmlNode): unknown {
  if (node.kind !== 'element') return node;
  const children: XmlNode[] = [];
  for (const child of node.children) {
    // A CDATA section with a carriage return is written as escaped text.
    const c: XmlNode =
      child.kind === 'text' && child.cdata && child.value.includes('\r')
        ? { kind: 'text', value: child.value }
        : child;
    const last = children[children.length - 1];
    if (c.kind === 'text' && c.value === '') continue;
    if (c.kind === 'text' && last?.kind === 'text' && !last.cdata && !c.cdata)
      children[children.length - 1] = { kind: 'text', value: last.value + c.value };
    else children.push(c);
  }
  return { ...node, children: children.map(plain) };
}

function names(el: XmlElement, into: Set<string>): Set<string> {
  into.add(el.name);
  for (const c of el.children) if (c.kind === 'element') names(c, into);
  return into;
}

describe('round trip of random documents', () => {
  const docs = documents();
  const written = Object.fromEntries(Object.entries(docs).map(([k, d]) => [k, serializeXml(d)]));
  const pretty = Object.fromEntries(
    Object.entries(docs).map(([k, d]) => [k, serializeXml(d, { pretty: true })]),
  );

  it('[info§1] covers all interaction types, processing, feedback, templates and catalogs', () => {
    const seen = new Set<string>();
    for (const d of Object.values(docs)) names(d.root, seen);
    const wanted = [
      ...INTERACTION_ELEMENTS,
      'qti-response-condition',
      'qti-template-processing',
      'qti-modal-feedback',
      'qti-feedback-block',
      'qti-catalog-info',
      'qti-outcome-processing',
      'qti-test-feedback',
      'qti-branch-rule',
    ];
    expect(wanted.filter((n) => !seen.has(n))).toEqual([]);
    expect(seen.size).toBeGreaterThan(200);
    expect(Object.values(written).some((x) => x.includes('rptemplates/match_correct'))).toBe(true);
  });

  it('[info§1] writes documents that are valid against the XSD', async () => {
    const all = { ...written };
    for (const [k, x] of Object.entries(pretty)) all[`pretty ${k}`] = x;
    const results = await validateXsd(all, 'asi-3.0.1');
    const bad = Object.entries(results)
      .filter(([, r]) => !r.valid)
      .map(([k, r]) => `${k}: ${r.errors[0] ?? ''}`);
    expect(bad.slice(0, 10)).toEqual([]);
  }, 60_000);

  it('[info§1] the check of the app agrees: no schema problem, and every rule runs', () => {
    const wrong: string[] = [];
    for (const [name, doc] of Object.entries(docs)) {
      for (const p of checkSerializable(doc)) {
        wrong.push(`${name}: ${p.messageKey} ${p.path}`);
      }
      expect(() => validate(doc), name).not.toThrow();
    }
    expect(wrong.slice(0, 10)).toEqual([]);
  });

  it('[info§1] reads back the same tree and writes the same bytes', () => {
    for (const [name, doc] of Object.entries(docs)) {
      const again = parseXml(written[name] as string);
      expect(serializeXml(again), name).toBe(written[name]);
      expect(plain(again.root), name).toEqual(plain(doc.root));
    }
  });

  it('[info§1] keeps the tree through indented writing', () => {
    for (const [name, doc] of Object.entries(docs)) {
      const again = parseXml(pretty[name] as string);
      expect(serializeXml(again, { pretty: true }), name).toBe(pretty[name]);
      expect(serializeXml(unprettyXml(again)), name).toBe(written[name]);
      expect(doc.root.name).toBe(again.root.name);
    }
  });
});

describe('what the property found', () => {
  it('[info§1] writes a CDATA text with a carriage return so that it survives', () => {
    const doc = parseXml('<a>x</a>');
    doc.root.children = [{ kind: 'text', value: 'one\r\ntwo\rthree', cdata: true }];
    const [text] = parseXml(serializeXml(doc)).root.children;
    expect(text).toMatchObject({ value: 'one\r\ntwo\rthree' });
  });
});
