import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseItem, parseXml, rp, type XmlElement } from '@qti3-editor/qti-model';
import { convertQti2 } from '../src';
import { loadItems2, loadItems21, repoRoot } from './helpers';

/**
 * Behaviour (ADR 0063 section 3, point 3): the same answers give the same score before and after
 * the conversion. There is no QTI 2.x engine, so the score of a 2.x item that names a standard
 * response processing template comes from an oracle written from the text of the 2.x
 * specification, independent of our engine: info§2.5.1 (the templates, Common Cartridge ones
 * included), info§2.11.1.4 (correct), §2.11.1.5 (map-response) and §2.11.3.28 (match). The engine
 * then scores the converted item.
 */
const children = (e: XmlElement, name?: string): XmlElement[] =>
  e.children.filter((c): c is XmlElement => c.kind === 'element' && (!name || c.name === name));
const text = (e: XmlElement): string =>
  e.children
    .map((c) => (c.kind === 'text' ? c.value : ''))
    .join('')
    .trim();

interface Decl {
  cardinality: 'single' | 'multiple' | 'ordered';
  baseType: rp.BaseType;
  correct: string[];
  map?: { entries: Map<string, number>; defaultValue: number; lower?: number; upper?: number };
}

/** The RESPONSE declaration of a 2.x item. */
function declOf(root: XmlElement): Decl | undefined {
  const d = children(root, 'responseDeclaration').find(
    (x) => x.attributes['identifier'] === 'RESPONSE',
  );
  const card = d?.attributes['cardinality'];
  const baseType = d?.attributes['baseType'] as rp.BaseType | undefined;
  if (!d || !baseType || (card !== 'single' && card !== 'multiple' && card !== 'ordered'))
    return undefined;
  const correct = children(children(d, 'correctResponse')[0] ?? d, 'value').map(text);
  const m = children(d, 'mapping')[0];
  const map = m
    ? {
        entries: new Map(
          children(m, 'mapEntry').map((e) => [
            e.attributes['mapKey'] ?? '',
            Number(e.attributes['mappedValue']),
          ]),
        ),
        defaultValue: Number(m.attributes['defaultValue'] ?? '0'),
        ...(m.attributes['lowerBound'] !== undefined
          ? { lower: Number(m.attributes['lowerBound']) }
          : {}),
        ...(m.attributes['upperBound'] !== undefined
          ? { upper: Number(m.attributes['upperBound']) }
          : {}),
      }
    : undefined;
  return { cardinality: card, baseType, correct, ...(map ? { map } : {}) };
}

/** info§2.11.3.28: match is true when both have the same cardinality, base type and members (order counts for ordered). */
function matches(d: Decl, given: readonly string[]): boolean {
  if (d.correct.length === 0 || given.length === 0) return false;
  const canon = (v: string): string =>
    d.baseType === 'pair' ? v.split(/\s+/).sort().join(' ') : v;
  const g = given.map(canon);
  const c = d.correct.map(canon);
  const a = d.cardinality === 'multiple' ? [...g].sort() : g;
  const b = d.cardinality === 'multiple' ? [...c].sort() : c;
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/** info§2.11.1.5: each distinct value counts once, a value without an entry gets the default, bounds clamp. */
function mapped(d: Decl, given: readonly string[]): number {
  const map = d.map;
  if (!map || given.length === 0) return 0;
  let sum = 0;
  const canon = (v: string): string =>
    d.baseType === 'pair' ? v.split(/\s+/).sort().join(' ') : v;
  const entries = new Map([...map.entries].map(([k, x]) => [canon(k), x]));
  for (const v of new Set(given.map(canon))) sum += entries.get(v) ?? map.defaultValue;
  if (map.lower !== undefined) sum = Math.max(sum, map.lower);
  if (map.upper !== undefined) sum = Math.min(sum, map.upper);
  return sum;
}

const TEMPLATE = /rptemplates\/([A-Za-z0-9_]+)/;
const kind = (name: string): 'match' | 'map' | undefined =>
  name === 'match_correct' || name === 'CC2_match' || name === 'CC2_match_basic'
    ? 'match'
    : name === 'map_response' || name === 'CC2_map_response'
      ? 'map'
      : undefined;

const resolveTemplate = (uri: string): string =>
  readFileSync(
    join(repoRoot, 'spec/rptemplates', `${uri.replace(/^.*\//, '').replace(/\.xml$/, '')}.xml`),
    'utf8',
  );

function score(converted: string, decl: Decl, given: readonly string[]): number | undefined {
  const root = parseItem(converted).root;
  const responses: Record<string, rp.Value> = {};
  if (given.length > 0) {
    const scalars = given.map((s) => rp.parseScalar(decl.baseType, s));
    const v =
      decl.cardinality === 'single'
        ? rp.single(decl.baseType, scalars[0] as rp.Scalar)
        : rp.container(decl.cardinality, decl.baseType, scalars);
    if (v) responses['RESPONSE'] = v;
  }
  const out = rp.createItemSession(root, { resolveTemplate }).submit(responses).outcomes['SCORE'];
  return out && out.cardinality === 'single' && typeof out.value === 'number'
    ? out.value
    : undefined;
}

const wrong = (d: Decl): string[] =>
  d.baseType === 'identifier' || d.baseType === 'string'
    ? ['ZZZ wrong']
    : d.baseType === 'integer'
      ? ['9999']
      : [];

interface Case {
  name: string;
  xml: string;
}

const real: Case[] = [...loadItems2(), ...loadItems21()]
  .filter((i) => /<responseProcessing[^>]*template=/.test(i.xml))
  .map((i) => ({ name: i.name, xml: i.xml }));

// The Common Cartridge templates have no official 2.x example: the same items with their name.
const cc2: Case[] = real
  .filter((c) => /rptemplates\/(match_correct|map_response)"/.test(c.xml))
  .flatMap((c) => {
    const t = TEMPLATE.exec(c.xml)?.[1];
    const names = t === 'match_correct' ? ['CC2_match', 'CC2_match_basic'] : ['CC2_map_response'];
    return names.map((n) => ({
      name: `${c.name} as ${n}`,
      xml: c.xml.replace(/rptemplates\/(match_correct|map_response)"/, `rptemplates/${n}"`),
    }));
  })
  .slice(0, 12);

describe('the score of a converted item equals the 2.x score of its standard template', () => {
  it('has items to try', () => {
    expect(real.length).toBeGreaterThan(25);
  });

  it('[info§2.5.1] [info§2.11.1.4] [info§2.11.1.5] right, wrong and no answer give the score of the 2.x specification', () => {
    let tried = 0;
    const failures: string[] = [];
    for (const c of [...real, ...cc2]) {
      const t = TEMPLATE.exec(c.xml)?.[1] ?? '';
      const k = kind(t);
      const root = parseXml(c.xml).root;
      const decl = declOf(root);
      if (!k || !decl) continue;
      const out = convertQti2(c.xml).output;
      if (out === null) {
        failures.push(`${c.name}: not converted`);
        continue;
      }
      const oracle = (given: readonly string[]): number =>
        k === 'match' ? (matches(decl, given) ? 1 : 0) : mapped(decl, given);
      const answers: Array<[string, string[]]> = [
        ['empty', []],
        ['wrong', wrong(decl)],
      ];
      if (decl.correct.length > 0) answers.push(['correct', decl.correct]);
      for (const [name, given] of answers) {
        if (name === 'wrong' && given.length === 0) continue;
        tried++;
        const ours = score(out, decl, given);
        if (ours !== oracle(given))
          failures.push(
            `${c.name} ${name}: engine ${String(ours)} oracle ${String(oracle(given))}`,
          );
      }
    }
    expect(failures).toEqual([]);
    expect(tried).toBeGreaterThan(60);
  });
});
