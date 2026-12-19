import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  childElements,
  findIncludes,
  parseDocument,
  parseItem,
  QTI_ASI_NAMESPACE,
  readAs,
  resolveIncludes,
  resolveItemIncludes,
  rp,
  xincludeMessagesEn,
  type XmlElement,
} from '../src';
import { examplesDir } from './helpers/examples';
import { validateXsd } from './helpers/validate';

/** Following xi:include (info§6.4.23 Include; XML binding: the include is the root of the fragment). */
const NS = QTI_ASI_NAMESPACE;
const XI = 'xmlns:xi="http://www.w3.org/2001/XInclude"';
const el = (xml: string): XmlElement => parseDocument(xml).root;
const frag = (name: string, xml: string): Record<string, XmlElement> => ({ [name]: el(xml) });
const names = (e: XmlElement): string[] =>
  e.children.flatMap((c) => (c.kind === 'element' ? [c.name] : []));

describe('the official example: an item body that includes an interaction (rtest01)', () => {
  const read = (f: string): string =>
    readFileSync(join(examplesDir, 'qtiv3-examples/tests', f), 'utf8');
  it('replaces the include by the root of the fragment and leaves the input alone', () => {
    const item = parseItem(read('rtest01-set01.xml')).root;
    const fragments = { 'rtest01-fragment.xml': el(read('rtest01-fragment.xml')) };
    const before = JSON.stringify(item);
    const r = resolveIncludes(item, { fragments });
    expect(r.messages).toEqual([]);
    expect(r.followed).toEqual(['rtest01-fragment.xml']);
    expect(findIncludes(r.element)).toEqual([]);
    const body = childElements(r.element, 'qti-item-body')[0] as XmlElement;
    expect(names(body)).toEqual(['p', 'div']);
    expect(names(childElements(body, 'div')[0] as XmlElement)).toEqual(['qti-hottext-interaction']);
    expect(JSON.stringify(item)).toBe(before);
    expect(findIncludes(item)).toHaveLength(1);
  });
  it('gives the element itself back when there is nothing to follow', () => {
    const plain = el(`<div xmlns="${NS}"><p>x</p></div>`);
    expect(resolveIncludes(plain, { fragments: {} }).element).toBe(plain);
  });
});

describe('where a fragment is looked up', () => {
  const doc = el(`<div xmlns="${NS}" ${XI}><xi:include href="f.xml"/></div>`);
  it('first as given, then relative to the document the include stands in', () => {
    const f = frag('items/f.xml', `<p xmlns="${NS}">rel</p>`);
    const r = resolveIncludes(doc, { fragments: f, base: 'items/q1.xml' });
    expect(r.followed).toEqual(['items/f.xml']);
    expect(names(r.element)).toEqual(['p']);
    const asGiven = resolveIncludes(doc, {
      fragments: frag('f.xml', `<p xmlns="${NS}"/>`),
      base: 'items/q1.xml',
    });
    expect(asGiven.followed).toEqual(['f.xml']);
  });
  it('reads .. and . in a relative href', () => {
    const d = el(`<div xmlns="${NS}" ${XI}><xi:include href="../shared/./f.xml"/></div>`);
    const r = resolveIncludes(d, {
      fragments: frag('shared/f.xml', `<p xmlns="${NS}"/>`),
      base: 'items/q1.xml',
    });
    expect(r.followed).toEqual(['shared/f.xml']);
  });
  it('nested includes are read relative to their own fragment', () => {
    const fragments = {
      'a/outer.xml': el(`<div xmlns="${NS}" ${XI}><xi:include href="inner.xml"/></div>`),
      'a/inner.xml': el(`<p xmlns="${NS}">deep</p>`),
    };
    const outerDoc = el(`<div xmlns="${NS}" ${XI}><xi:include href="a/outer.xml"/></div>`);
    const r = resolveIncludes(outerDoc, { fragments });
    expect(r.followed).toEqual(['a/outer.xml', 'a/inner.xml']);
    expect(findIncludes(r.element)).toEqual([]);
  });
});

describe('what is not followed stays, with a message (info§6.4.23 binding note)', () => {
  const wrap = (inner: string): XmlElement => el(`<div xmlns="${NS}" ${XI}>${inner}</div>`);
  it('an unknown fragment', () => {
    const r = resolveIncludes(wrap('<xi:include href="nope.xml"/>'), { fragments: {} });
    expect(r.messages).toEqual([{ code: 'xinclude.unresolved', params: { href: 'nope.xml' } }]);
    expect(findIncludes(r.element)).toHaveLength(1);
  });
  it('an include with xpointer: QTI forbids it', () => {
    const f = frag('f.xml', `<p xmlns="${NS}"/>`);
    const r = resolveIncludes(wrap('<xi:include href="f.xml" xpointer="x"/>'), { fragments: f });
    expect(r.messages[0]).toEqual({ code: 'xinclude.xpointer', params: { href: 'f.xml' } });
    expect(r.followed).toEqual([]);
  });
  it('parse="text": fragments are parsed XML', () => {
    const f = frag('f.xml', `<p xmlns="${NS}"/>`);
    const r = resolveIncludes(wrap('<xi:include href="f.xml" parse="text"/>'), { fragments: f });
    expect(r.messages[0]?.code).toBe('xinclude.parse-text');
    expect(r.followed).toEqual([]);
  });
  it('a fallback takes the place of an include that cannot be followed', () => {
    const r = resolveIncludes(
      wrap(`<xi:include href="nope.xml"><xi:fallback><span>fb</span></xi:fallback></xi:include>`),
      { fragments: {} },
    );
    expect(names(r.element)).toEqual(['span']);
    expect(r.messages[0]?.code).toBe('xinclude.unresolved');
  });
  it('a cycle is cut where it closes', () => {
    const fragments = {
      'a.xml': el(`<div xmlns="${NS}" ${XI}><xi:include href="b.xml"/></div>`),
      'b.xml': el(`<div xmlns="${NS}" ${XI}><xi:include href="a.xml"/></div>`),
    };
    const r = resolveIncludes(wrap('<xi:include href="a.xml"/>'), { fragments });
    expect(r.messages).toEqual([{ code: 'xinclude.cycle', params: { href: 'a.xml' } }]);
    expect(r.followed).toEqual(['a.xml', 'b.xml']);
  });
  it('a document that includes itself under its own base is a cycle', () => {
    const d = wrap('<xi:include href="self.xml"/>');
    const r = resolveIncludes(d, { fragments: { 'self.xml': d }, base: 'self.xml' });
    expect(r.messages[0]?.code).toBe('xinclude.cycle');
  });
  it('has English texts for every code', () => {
    for (const c of ['unresolved', 'xpointer', 'parse-text', 'cycle', 'too-deep'])
      expect(xincludeMessagesEn[`xinclude.${c}`], c).toBeTruthy();
  });
});

describe('the engine follows includes in rules', () => {
  const itemWith = (rules: string): XmlElement =>
    parseItem(`<qti-assessment-item xmlns="${NS}" ${XI} identifier="i" title="i" adaptive="false" time-dependent="false">
      <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
      <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
      <qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice></qti-choice-interaction></qti-item-body>
      <qti-response-processing>${rules}</qti-response-processing>
    </qti-assessment-item>`).root;
  const setScore = el(
    `<qti-set-outcome-value xmlns="${NS}" identifier="SCORE"><qti-base-value base-type="float">3</qti-base-value></qti-set-outcome-value>`,
  );
  it('response rules from a fragment run (ResponseRuleGroup)', () => {
    const item = itemWith('<xi:include href="score.xml"/>');
    const r = rp.runResponseProcessing(item, { fragments: { 'score.xml': setScore } });
    expect(r.outcomes['SCORE']).toEqual(rp.float(3));
    expect(r.messages).toEqual([]);
  });
  it('without the fragment the include is reported and nothing is set', () => {
    const r = rp.runResponseProcessing(itemWith('<xi:include href="score.xml"/>'), {
      fragments: {},
    });
    expect(r.messages.map((m) => m.code)).toContain('xinclude.unresolved');
    expect(r.outcomes['SCORE']).toEqual(rp.float(0));
  });
  it('an item session follows them on every attempt', () => {
    const s = rp.createItemSession(itemWith('<xi:include href="score.xml"/>'), {
      fragments: { 'score.xml': setScore },
    });
    expect(s.submit({ RESPONSE: rp.single('identifier', 'A') }).outcomes['SCORE']).toEqual(
      rp.float(3),
    );
  });
});

describe('the test session follows includes in the test, in sections and in items', () => {
  const itemXml = (
    id: string,
    rules = '',
  ): string => `<qti-assessment-item xmlns="${NS}" ${XI} identifier="${id}" title="${id}" adaptive="false" time-dependent="false">
    <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
    <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
    <qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice></qti-choice-interaction></qti-item-body>
    <qti-response-processing>${rules}</qti-response-processing>
  </qti-assessment-item>`;
  const test = (inner: string): XmlElement =>
    el(`<qti-assessment-test xmlns="${NS}" ${XI} identifier="t" title="t">
      <qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual">
        <qti-assessment-section identifier="S" title="S" visible="true">${inner}</qti-assessment-section>
      </qti-test-part></qti-assessment-test>`);
  const ids = (s: rp.TestSession): string[] => s.items().map((i) => i.identifier);

  it('an item ref included in a section (SectionPart)', () => {
    const t = test(
      `<qti-assessment-item-ref identifier="q1" href="q1.xml"/><xi:include href="more.xml"/>`,
    );
    const s = rp.createTestSession(t, {
      items: { 'q1.xml': parseItem(itemXml('q1')).root, 'q2.xml': parseItem(itemXml('q2')).root },
      fragments: frag(
        'more.xml',
        `<qti-assessment-item-ref xmlns="${NS}" identifier="q2" href="q2.xml"/>`,
      ),
    });
    expect(ids(s)).toEqual(['q1', 'q2']);
    expect(s.plan.messages).toEqual([]);
  });
  it('a whole section included in the test part, with its own relative hrefs', () => {
    const t = el(`<qti-assessment-test xmlns="${NS}" ${XI} identifier="t" title="t">
      <qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual">
        <xi:include href="sections/s1.xml"/>
      </qti-test-part></qti-assessment-test>`);
    const s = rp.createTestSession(t, {
      items: { 'q1.xml': parseItem(itemXml('q1')).root },
      fragments: {
        'sections/s1.xml': el(
          `<qti-assessment-section xmlns="${NS}" ${XI} identifier="S1" title="S1" visible="true"><xi:include href="refs.xml"/></qti-assessment-section>`,
        ),
        'sections/refs.xml': el(
          `<qti-assessment-item-ref xmlns="${NS}" identifier="q1" href="q1.xml"/>`,
        ),
      },
    });
    expect(ids(s)).toEqual(['q1']);
    expect(s.plan.parts[0]?.children[0]?.identifier).toBe('S1');
  });
  it('an item that includes response rules scores through the session', () => {
    const q1 = parseItem(itemXml('q1', '<xi:include href="rules/score.xml"/>')).root;
    const s = rp.createTestSession(
      test(`<qti-assessment-item-ref identifier="q1" href="items/q1.xml"/>`),
      {
        items: { 'items/q1.xml': q1 },
        fragments: {
          'rules/score.xml': el(
            `<qti-set-outcome-value xmlns="${NS}" identifier="SCORE"><qti-base-value base-type="float">2</qti-base-value></qti-set-outcome-value>`,
          ),
        },
      },
    );
    expect(s.submit({ RESPONSE: rp.single('identifier', 'A') }).attempt?.outcomes['SCORE']).toEqual(
      rp.float(2),
    );
  });
  it('an include that cannot be followed is reported in the plan', () => {
    const s = rp.createTestSession(test(`<xi:include href="gone.xml"/>`), {
      items: {},
      fragments: {},
    });
    expect(s.plan.messages.map((m) => m.code)).toContain('xinclude.unresolved');
  });
});

describe('schema validity of an include in a section (SectionPart)', () => {
  it('[asi-3.0.1] a test with xi:include in a section validates against the XSD', async () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" ${XI} xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="${NS} https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd" identifier="t" title="t">
  <qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="S" title="S" visible="true">
      <xi:include href="more.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;
    expect((await validateXsd({ 'xi.xml': xml }, 'asi-3.0.1'))['xi.xml']?.errors).toEqual([]);
  });
});

describe('the engines that read the item body follow includes too (resolveItemIncludes)', () => {
  const XIN = `xmlns:xi="http://www.w3.org/2001/XInclude"`;
  const item = (body: string, extra = ''): XmlElement =>
    parseItem(`<qti-assessment-item xmlns="${NS}" ${XIN} identifier="i" title="i" adaptive="false" time-dependent="false">
      <qti-response-declaration identifier="R" cardinality="multiple" base-type="identifier"/>
      <qti-outcome-declaration identifier="FB" cardinality="single" base-type="identifier"/>
      ${extra}<qti-item-body>${body}</qti-item-body></qti-assessment-item>`).root;
  const inc = '<xi:include href="frag.xml"/>';
  const fragments = (xml: string): Record<string, XmlElement> => ({
    'frag.xml': el(xml),
  });

  it('resolveItemIncludes gives the item itself without fragments', () => {
    const it = item(inc);
    expect(resolveItemIncludes(it)).toBe(it);
    expect(
      findIncludes(resolveItemIncludes(it, { fragments: fragments(`<p xmlns="${NS}"/>`) })),
    ).toEqual([]);
  });
  it('checkResponses sees the interaction of a fragment (min-choices)', () => {
    const it = item(inc);
    const frag = fragments(
      `<div xmlns="${NS}"><qti-choice-interaction response-identifier="R" max-choices="2" min-choices="2"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></div>`,
    );
    const none = rp.checkResponses(it, {});
    const withFrag = rp.checkResponses(it, {}, { fragments: frag });
    expect(none).toEqual([]);
    expect(withFrag.length).toBeGreaterThan(0);
  });
  it('itemFeedbackVisibility lists a feedback block of a fragment', () => {
    const it = item(inc);
    const frag = fragments(
      `<qti-feedback-block xmlns="${NS}" outcome-identifier="FB" identifier="good" show-hide="show"><qti-content-body><p>a</p></qti-content-body></qti-feedback-block>`,
    );
    const state = {
      outcomes: { FB: rp.single('identifier', 'good') },
      startOutcomes: { FB: null },
      attempts: 1,
      maxAttempts: 2,
    };
    expect(rp.itemFeedbackVisibility(it, state)).toEqual([]);
    const r = rp.itemFeedbackVisibility(it, state, { fragments: frag });
    expect(r.map((x) => [x.identifier, x.visible])).toEqual([['good', true]]);
  });
  it('readAs reads the text of a fragment', () => {
    const it = item(inc);
    const frag = fragments(`<p xmlns="${NS}">Hello from the fragment</p>`);
    const spoken = (o = {}): string =>
      readAs(it, { reader: 'computer-read-aloud', ...o })
        .blocks.map((b) => b.spoken)
        .join('|');
    expect(spoken()).not.toContain('Hello');
    expect(spoken({ fragments: frag })).toContain('Hello from the fragment');
  });
  it('previewSignals sees a feedback block of a fragment that nothing can show', () => {
    const frag = fragments(
      `<qti-feedback-block xmlns="${NS}" outcome-identifier="FB" identifier="never" show-hide="show"><qti-content-body><p>a</p></qti-content-body></qti-feedback-block>`,
    );
    const it = item(
      inc,
      '<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>',
    );
    const kinds = (o = {}): string[] => rp.previewSignals(it, o).map((s) => s.kind);
    expect(kinds()).not.toContain('feedback-not-shown');
    expect(kinds({ fragments: frag })).toContain('feedback-not-shown');
  });
});
