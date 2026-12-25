import {
  checkSerializable,
  parseDocument,
  serializeXml,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { describe, expect } from 'vitest';
import {
  readExample,
  selectExamples,
  skipWithoutSpec,
  specTest,
  validateQti,
  versionFor,
  type QtiVersion,
} from './index';

/**
 * The app runs no XSD validator: `checkSerializable` (tables generated from the ASI 3.0.1 XSD)
 * stands in for it at save and export (ADR 0015, aanvulling 2026-12-25). This test measures how
 * close the two are. Every official item, stimulus, test and section, plus a fixed set of small
 * damages to each (seeded, so the same every run), goes through both; then:
 *
 * - XSD invalid, check silent (a miss): allowed only in the gaps named in KNOWN_GAPS. Every other
 *   miss fails the test: the editor would save a file it believes is valid.
 * - XSD valid, check complains: allowed for a dangling IDREF (libxml2 does not check IDREF, the
 *   check does; docs/validatieregels.md) and for an example declared as 3.0.0, which is judged
 *   against the 3.0.0 XSD while the tables are 3.0.1.
 * - A known gap that no longer occurs fails too: then it was closed, so take it off the list.
 */
const KNOWN_GAPS: Record<string, RegExp> = {
  // Inside MathML nothing is checked: no tables for the MathML 3 XSD. Also QTI elements moved into it.
  mathml: /MathML|This element is not expected\.$/,
  // The lexical space of xs:anyURI (a bad %-escape, a space).
  anyURI: /atomic type 'xs:anyURI'/,
  // Pattern facets of attribute types: length (img/object height and width), coords.
  pattern: /\[facet 'pattern'\]/,
  // xs:list of an enumeration (rubric block view).
  listEnumeration: /attribute 'view': \[facet 'enumeration'\]/,
  // Union types (qti-card support).
  union: /local union type/,
};

function elements(el: XmlElement, out: XmlElement[] = []): XmlElement[] {
  out.push(el);
  for (const c of el.children) if (c.kind === 'element') elements(c, out);
  return out;
}

const plain = (e: XmlElement): string[] =>
  Object.keys(e.attributes).filter((a) => !a.includes(':') && !a.startsWith('xmlns'));

/** Small damages, each in one place picked by `pick`. Returns false when it does not apply. */
const DAMAGES: Record<string, (els: XmlElement[], pick: (n: number) => number) => boolean> = {
  'attribute value': (els, pick) => {
    const hosts = els.filter((e) => plain(e).length > 0);
    const host = hosts[pick(hosts.length)];
    if (!host) return false;
    const names = plain(host);
    host.attributes[names[pick(names.length)] ?? ''] = '%% 1';
    return true;
  },
  'attribute removed': (els, pick) => {
    const hosts = els.filter((e) => plain(e).length > 0);
    const host = hosts[pick(hosts.length)];
    if (!host) return false;
    const names = plain(host);
    const gone = names[pick(names.length)];
    host.attributes = Object.fromEntries(
      Object.entries(host.attributes).filter(([name]) => name !== gone),
    );
    return true;
  },
  'child doubled': (els, pick) => {
    const parents = els.filter((e) => e.children.some((c) => c.kind === 'element'));
    const parent = parents[pick(parents.length)];
    if (!parent) return false;
    const kids = parent.children.filter((c): c is XmlElement => c.kind === 'element');
    parent.children.push(structuredClone(kids[pick(kids.length)] as XmlElement));
    return true;
  },
  'first child removed': (els, pick) => {
    const parents = els.filter((e) => e.children.some((c) => c.kind === 'element'));
    const parent = parents[pick(parents.length)];
    if (!parent) return false;
    parent.children.splice(
      parent.children.findIndex((c) => c.kind === 'element'),
      1,
    );
    return true;
  },
  'element moved': (els, pick) => {
    const rest = els.slice(1);
    const from = rest[pick(rest.length)];
    const to = rest[pick(rest.length)];
    if (!from || !to || elements(from).includes(to)) return false;
    to.children.push(structuredClone(from));
    return true;
  },
  'text added': (els, pick) => {
    els[pick(els.length)]?.children.push({ kind: 'text', value: 'stray' });
    return true;
  },
};

interface Case {
  readonly label: string;
  readonly xml: string;
  readonly version: QtiVersion;
}

function cases(): Case[] {
  let seed = 7;
  const pick = (n: number): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return n === 0 ? 0 : seed % n;
  };
  const out: Case[] = [];
  for (const e of selectExamples({ kind: ['item', 'stimulus', 'test', 'section'] })) {
    const xml = readExample(e);
    const version = e.knownInvalid?.version ?? versionFor(e);
    out.push({ label: e.id, xml, version });
    for (const [name, damage] of Object.entries(DAMAGES)) {
      const doc = parseDocument(xml);
      if (damage(elements(doc.root), pick))
        out.push({ label: `${e.id} (${name})`, xml: serializeXml(doc), version });
    }
  }
  return out;
}

const keysOf = (xml: string): string[] => {
  try {
    return checkSerializable(parseDocument(xml)).map((p) => p.messageKey);
  } catch {
    return ['parse-error'];
  }
};

describe.skipIf(skipWithoutSpec('examples') || skipWithoutSpec('xsd'))(
  'the check in the app against the XSD',
  () => {
    specTest(
      'conf§4.2',
      'checkSerializable finds what the XSD finds, apart from the known gaps',
      async () => {
        const all = cases();
        const xsd = await Promise.all(all.map((c) => validateQti(c.xml, { version: c.version })));
        const misses: string[] = [];
        const tooStrict: string[] = [];
        const gapsSeen = new Set<string>();
        all.forEach((c, i) => {
          const result = xsd[i];
          if (!result) return;
          const keys = keysOf(c.xml);
          if (!result.valid && keys.length === 0) {
            const message = result.errors[0]?.message ?? '';
            const gap = Object.entries(KNOWN_GAPS).find(([, re]) => re.test(message))?.[0];
            if (gap) gapsSeen.add(gap);
            else misses.push(`${c.label}: ${message}`);
          } else if (result.valid && keys.length > 0) {
            const allowed = keys.every(
              (k) => k.endsWith('dangling-idref') || c.version !== '3.0.1',
            );
            if (!allowed) tooStrict.push(`${c.label}: ${keys.join(', ')}`);
          }
        });
        expect(all.length).toBeGreaterThan(1000);
        expect({ misses, tooStrict }).toEqual({ misses: [], tooStrict: [] });
        expect([...gapsSeen].sort()).toEqual(Object.keys(KNOWN_GAPS).sort());
      },
      300_000,
    );
  },
);
