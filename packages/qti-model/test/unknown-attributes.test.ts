import { describe, expect, it } from 'vitest';
import { checkSerializable, parseDocument, QTI_ASI_NAMESPACE, serializeXml } from '../src';
import { ELEMENTS } from '../src/generated/schema';
import { typeChain } from '../src/schema-info';
import { buildPaths } from '../src/validation/context';
import { pathToString } from '../src/validation/path';
import type { XmlElement } from '../src';
import { loadExamples } from './helpers/examples';
import { validateXsd } from './helpers/validate';

const BOGUS = 'zz-unknown';

const flagged = (doc: ReturnType<typeof parseDocument>, attribute = BOGUS): boolean =>
  checkSerializable(doc).some(
    (p) =>
      p.messageKey === 'validation.XSD.unknown-attribute' && p.params['attribute'] === attribute,
  );

const elementsOf = (root: XmlElement): XmlElement[] => {
  const out: XmlElement[] = [];
  const walk = (e: XmlElement): void => {
    out.push(e);
    for (const c of e.children) if (c.kind === 'element') walk(c);
  };
  walk(root);
  return out;
};

/**
 * The structural check must refuse every attribute the XSD refuses (ADR 0013): an element with a
 * simple type has no attributes at all, and a `##other` wildcard does not admit an unprefixed
 * attribute. Elements with a `##any` wildcard (the data extension) do admit one in the XSD;
 * EXT-01 judges those, not this check.
 */
describe('checkSerializable: unknown attributes on known elements', () => {
  it('[info§4.1 | info§2.3.4] for every element of the official examples: only elements with a ##any wildcard let an unknown attribute through, and the XSD agrees', async () => {
    const examples = loadExamples();
    const accepted = new Map<string, string>(); // element name -> example it was found in
    const seen = new Set<string>();
    for (const ex of examples) {
      const doc = parseDocument(ex.xml);
      // One pass per document: an attribute on the first new occurrence of every element name.
      const marked = new Map<string, XmlElement>();
      for (const el of elementsOf(doc.root)) {
        if (el.ns !== QTI_ASI_NAMESPACE || seen.has(el.name) || marked.has(el.name)) continue;
        marked.set(el.name, el);
        el.attributes[BOGUS] = '1';
      }
      const hit = new Set(
        checkSerializable(doc)
          .filter((p) => p.messageKey === 'validation.XSD.unknown-attribute')
          .map((p) => p.path),
      );
      const paths = buildPaths(doc.root);
      for (const [name, el] of marked) {
        seen.add(name);
        const steps = paths.get(el) ?? [];
        if (!hit.has(pathToString({ steps, attribute: BOGUS }))) accepted.set(name, ex.name);
      }
    }
    // The elements the check lets through have a ##any wildcard in the tables (EXT-01 judges those).
    const lenient = (name: string): boolean =>
      (ELEMENTS as Record<string, { types: readonly string[] } | undefined>)[name]?.types.some(
        (t) => typeChain(t).some((c) => c.anyAttribute === true && c.anyAttributeOther !== true),
      ) === true;
    expect([...accepted.keys()].filter((n) => !lenient(n))).toEqual([]);
    expect(seen.size).toBeGreaterThan(150);
    // And the XSD itself accepts an unknown attribute there (a sample, to keep the test fast).
    const byName = new Map(examples.map((e) => [e.name, e]));
    const docs: Record<string, string> = {};
    for (const [name, exampleName] of [...accepted].slice(0, 6)) {
      const ex = byName.get(exampleName);
      if (!ex) continue;
      const doc = parseDocument(ex.xml);
      const target = elementsOf(doc.root).find(
        (e) => e.ns === QTI_ASI_NAMESPACE && e.name === name,
      );
      if (!target) continue;
      target.attributes[BOGUS] = '1';
      docs[name] = serializeXml(doc);
    }
    const results = await validateXsd(docs);
    expect(
      Object.entries(results)
        .filter(([, r]) => !r.valid)
        .map(([n]) => n),
    ).toEqual([]);
  }, 120_000);

  const ITEM = (
    inner: string,
  ): string => `<qti-assessment-item xmlns="${QTI_ASI_NAMESPACE}" identifier="i" title="t" time-dependent="false" xml:lang="en">
    <qti-item-body><p>x</p></qti-item-body>${inner}</qti-assessment-item>`;

  it('[info§7.30 | info§5.37] a simple-typed element takes no attribute', () => {
    const doc = parseDocument(
      `<qti-assessment-item xmlns="${QTI_ASI_NAMESPACE}" identifier="i" title="t" time-dependent="false">
        <qti-companion-materials-info>
          <qti-calculator><qti-calculator-type>basic</qti-calculator-type><qti-description unit="x">d</qti-description></qti-calculator>
          <qti-rule><qti-rule-system-si><qti-minimum-length unit="Centimeter">5</qti-minimum-length>
            <qti-major-increment unit="Centimeter">1</qti-major-increment></qti-rule-system-si></qti-rule>
          <qti-physical-material class="x">ruler</qti-physical-material>
        </qti-companion-materials-info>
        <qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`,
    );
    const issues = checkSerializable(doc).filter((p) => p.messageKey.endsWith('unknown-attribute'));
    expect(issues.map((p) => [p.location.steps.at(-1)?.name, p.params['attribute']])).toEqual([
      ['qti-description', 'unit'],
      ['qti-minimum-length', 'unit'],
      ['qti-physical-material', 'class'],
    ]);
    // xml:* and xsi:* stay allowed on a simple element.
    const ok = parseDocument(
      `<qti-assessment-item xmlns="${QTI_ASI_NAMESPACE}" identifier="i" title="t" time-dependent="false">
        <qti-companion-materials-info><qti-physical-material xml:lang="en">ruler</qti-physical-material></qti-companion-materials-info>
        <qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`,
    );
    expect(checkSerializable(ok)).toEqual([]);
  });

  it('[info§5.37] a ##other wildcard refuses an unprefixed attribute and takes a prefixed one', () => {
    const custom = (attrs: string): string =>
      ITEM(
        `<qti-response-processing><qti-set-outcome-value identifier="S"><qti-custom-operator class="c" definition="d" ${attrs}/></qti-set-outcome-value></qti-response-processing>`,
      );
    expect(flagged(parseDocument(custom('zz-unknown="1"')))).toBe(true);
    expect(flagged(parseDocument(custom('xmlns:x="urn:x" x:extra="1"')), 'x:extra')).toBe(false);
  });

  it('[info§5.36#Data_CustomInteraction] qti-custom-interaction takes a data-* attribute: its ##other is added to the ##any of its base', () => {
    const custom = (attrs: string): ReturnType<typeof parseDocument> =>
      parseDocument(
        ITEM('').replace(
          '<p>x</p>',
          `<div><qti-custom-interaction response-identifier="R" ${attrs}/></div>`,
        ),
      );
    expect(flagged(custom('data-pci-height="620px"'), 'data-pci-height')).toBe(false);
    expect(flagged(custom('xmlns:x="urn:x" x:extra="1"'), 'x:extra')).toBe(false);
  });

  it('[info§2.3.4] a ##any wildcard (data extension) still takes an unprefixed attribute: EXT-01 judges it', () => {
    const doc = parseDocument(
      ITEM('').replace('<p>x</p>', '<p data-qte-note="1" zz-unknown="2">x</p>'),
    );
    expect(flagged(doc)).toBe(false);
    expect(flagged(doc, 'data-qte-note')).toBe(false);
  });
});
