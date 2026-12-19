/**
 * The copy of a test for the player in the preview of a test (ADR 0052, aanvulling toets-preview):
 * the margin (`createTestSession`) and the player must show the same items in the same order.
 */
import { describe, expect, it } from 'vitest';
import { parseDocument, parseItem, QTI_ASI_NAMESPACE, rp, serializeXml, validation } from '../src';
import type { XmlElement } from '../src';

const NS = QTI_ASI_NAMESPACE;
const itemXml = (
  name: string,
): string => `<qti-assessment-item xmlns="${NS}" identifier="${name}" title="${name}" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body>
  <qti-response-processing template="${rp.rpTemplateUri('match_correct')}"/>
</qti-assessment-item>`;
const itemsFor = (names: string[]): Record<string, XmlElement> =>
  Object.fromEntries(names.map((n) => [`items/${n}.xml`, parseItem(itemXml(n)).root]));
const ref = (name: string, attrs = ''): string =>
  `<qti-assessment-item-ref identifier="${name}" href="items/${name}.xml" ${attrs}/>`;
const section = (name: string, inner: string, attrs = 'visible="true"'): string =>
  `<qti-assessment-section identifier="${name}" title="${name}" ${attrs}>${inner}</qti-assessment-section>`;
const part = (name: string, inner: string, tail = ''): string =>
  `<qti-test-part identifier="${name}" navigation-mode="nonlinear" submission-mode="individual">${inner}${tail}</qti-test-part>`;
const OP = `<qti-outcome-processing><qti-set-outcome-value identifier="TOTAL"><qti-sum><qti-test-variables variable-identifier="SCORE"/></qti-sum></qti-set-outcome-value></qti-outcome-processing>`;
const HEAD = `<qti-outcome-declaration identifier="TOTAL" cardinality="single" base-type="float"/>`;
const testOf = (body: string, tail = OP): XmlElement =>
  parseDocument(
    `<qti-assessment-test xmlns="${NS}" identifier="t" title="t">${HEAD}${body}${tail}</qti-assessment-test>`,
  ).root;

const ALL = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const items = itemsFor(ALL);
/** Selection 3 of 5 and a shuffle in one section, a shuffle with a fixed item in another. */
const drawn = testOf(
  part(
    'P',
    section(
      'S1',
      `<qti-selection select="3"/><qti-ordering shuffle="true"/>${ref('a', 'required="true"')}${ref('b')}${ref('c')}${ref('d')}${ref('e')}`,
    ) +
      section(
        'S2',
        `<qti-ordering shuffle="true"/>${ref('f', 'fixed="true"')}${ref('g')}${ref('h')}`,
      ),
  ),
);

const order = (s: rp.TestSession): string[] =>
  s
    .items()
    .filter((i) => i.status !== 'not-selected')
    .map((i) => `${i.identifier}#${String(i.occurrence)}`);
const copyOrder = (c: rp.PlayerTest): string[] =>
  c.items.map((i) => `${i.planIdentifier}#${String(i.occurrence)}`);
const names = (el: XmlElement, out: string[] = []): string[] => {
  out.push(el.name);
  for (const c of el.children) if (c.kind === 'element') names(c, out);
  return out;
};

describe('resolvedTestForPlayer', () => {
  it('[info§5.129 | info§5.98] the same seed gives the same plan; seeds differ in what they draw', () => {
    const plans = new Set<string>();
    for (let seed = 0; seed < 20; seed++) {
      const one = order(rp.createTestSession(drawn, { items, seed }));
      expect(order(rp.createTestSession(drawn, { items, seed }))).toEqual(one);
      plans.add(one.join());
    }
    expect(plans.size).toBeGreaterThan(5);
  });

  it('[info§5.129 | info§5.98] the copy has the items of the plan, in the order of the plan, for every seed', () => {
    for (let seed = 0; seed < 50; seed++) {
      const s = rp.createTestSession(drawn, { items, seed });
      const c = rp.resolvedTestForPlayer(s);
      expect(copyOrder(c)).toEqual(order(s));
      expect(names(c.doc.root)).not.toContain('qti-selection');
      expect(names(c.doc.root)).not.toContain('qti-ordering');
      // Any engine, with any seed, now gets the same order: nothing is left to draw.
      const again = rp.createTestSession(c.doc.root, { items, seed: seed + 1000 });
      expect(order(again)).toEqual(order(s));
    }
  });

  it('[ADR 0013 | info§4.2] the copy is XSD-valid and keeps the rest of the test as it is', () => {
    const s = rp.createTestSession(drawn, { items, seed: 7 });
    const c = rp.resolvedTestForPlayer(s);
    expect(validation.checkSerializable(c.doc)).toEqual([]);
    // Declarations and outcome processing are the same objects.
    expect(c.doc.root.children[0]).toBe(drawn.children[0]);
    expect(c.doc.root.children.at(-1)).toBe(drawn.children.at(-1));
    expect(c.messages).toEqual([]);
    expect(serializeXml(c.doc)).toContain('<qti-outcome-processing>');
  });

  it('[info§7.5#Derived_AssessmentSectionRef] inlines a section reference under the identifier of the reference', () => {
    const external = parseDocument(
      `<qti-assessment-section xmlns="${NS}" identifier="ext" title="Ext" visible="true">${ref('b')}${ref('c')}</qti-assessment-section>`,
    ).root;
    const test = testOf(
      part(
        'P',
        `${section('S', ref('a'))}<qti-assessment-section-ref identifier="R1" href="sections/ext.xml"/>`,
      ),
    );
    const s = rp.createTestSession(test, { items, sections: { 'sections/ext.xml': external } });
    const c = rp.resolvedTestForPlayer(s);
    expect(names(c.doc.root)).not.toContain('qti-assessment-section-ref');
    expect(copyOrder(c)).toEqual(['a#1', 'b#1', 'c#1']);
    expect(serializeXml(c.doc)).toContain('identifier="R1"');
    expect(validation.checkSerializable(c.doc)).toEqual([]);
  });

  it('[info§4.2.7 | info§5.98] writes out a dissolved invisible section and says so', () => {
    const test = testOf(
      part(
        'P',
        section(
          'S',
          `<qti-ordering shuffle="true"/>${ref('a')}${ref('b')}${section('Inv', ref('c') + ref('d') + ref('e'), 'visible="false" keep-together="false"')}${ref('f')}`,
        ),
      ),
    );
    for (let seed = 0; seed < 10; seed++) {
      const s = rp.createTestSession(test, { items, seed });
      const c = rp.resolvedTestForPlayer(s);
      expect(copyOrder(c)).toEqual(order(s));
      expect(serializeXml(c.doc)).not.toContain('identifier="Inv"');
      expect(c.messages.map((m) => m.code)).toEqual(['rp.player-section-dissolved']);
    }
  });

  it('[info§5.129.2] gives a further occurrence (with-replacement) its own identifier', () => {
    const test = testOf(
      part(
        'P',
        section('S', `<qti-selection select="4" with-replacement="true"/>${ref('a')}${ref('b')}`),
      ),
    );
    const s = rp.createTestSession(test, { items, seed: 3 });
    const c = rp.resolvedTestForPlayer(s);
    expect(copyOrder(c)).toEqual(order(s));
    const ids = c.items.map((i) => i.identifier);
    expect(new Set(ids).size).toBe(ids.length);
    const renamed = c.items.filter((i) => i.occurrence > 1);
    expect(
      renamed.every((i) => i.identifier === `${i.planIdentifier}-${String(i.occurrence)}`),
    ).toBe(true);
    expect(c.messages.filter((m) => m.code === 'rp.player-occurrence-renamed')).toHaveLength(
      renamed.length,
    );
    expect(validation.checkSerializable(c.doc)).toEqual([]);
  });

  it('[info§5.23 | info§5.129.2 | info§4.4.1] points a branch rule at the occurrence the session jumps to', () => {
    const jump = `<qti-branch-rule target="a"><qti-base-value base-type="boolean">true</qti-base-value></qti-branch-rule>`;
    const test = testOf(
      `<qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual">${section(
        'S',
        `<qti-selection select="5" with-replacement="true"/><qti-ordering shuffle="true"/>${ref('a')}${ref('b')}<qti-assessment-item-ref identifier="c" href="items/c.xml">${jump}</qti-assessment-item-ref>`,
      )}</qti-test-part>`,
    );
    /** The items the candidate gets, skipping on with next(), as plan identifier#occurrence. */
    const route = (s: rp.TestSession, toPlan: (id: string) => string): string[] => {
      const out: string[] = [];
      for (let guard = 0; s.position && guard < 50; guard++) {
        out.push(toPlan(`${s.position.item}#${String(s.position.occurrence)}`));
        s.next();
      }
      return out;
    };
    let rewritten = 0;
    for (let seed = 0; seed < 40; seed++) {
      const s = rp.createTestSession(test, { items, seed });
      const c = rp.resolvedTestForPlayer(s);
      const back = new Map(
        c.items.map((i) => [`${i.identifier}#1`, `${i.planIdentifier}#${String(i.occurrence)}`]),
      );
      const played = rp.createTestSession(c.doc.root, { items, seed: 99 });
      expect(route(played, (k) => back.get(k) ?? k)).toEqual(route(s, (k) => k));
      if (/target="a-\d+"/.test(serializeXml(c.doc))) rewritten++;
    }
    // The case that matters (a jump to a later occurrence) came up.
    expect(rewritten).toBeGreaterThan(0);
  });

  it('[info§5.6] leaves out an item that is not in the package, as the session does', () => {
    const test = testOf(part('P', section('S', ref('a') + ref('zz') + ref('b'))));
    const s = rp.createTestSession(test, { items, seed: 0 });
    const c = rp.resolvedTestForPlayer(s);
    expect(copyOrder(c)).toEqual(['a#1', 'b#1']);
    expect(serializeXml(c.doc)).not.toContain('zz');
  });

  it('[ADR 0052] refuses an object that is not a session of createTestSession', () => {
    expect(() => rp.resolvedTestForPlayer({} as unknown as rp.TestSession)).toThrow(
      /not a session/,
    );
  });
});
