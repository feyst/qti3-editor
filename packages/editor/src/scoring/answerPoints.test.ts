// @vitest-environment jsdom
// Points per answer (scoring.md section 3, kaart.md section 2; ADR 0034): a qti-mapping with one
// qti-map-entry per answer (info§5.88, info§7.21), scored with map_response or the standard form
// (ADR 0029 section 2). Every written item is checked against the ASI 3.0.1 XSD.
import {
  parseItem,
  rp,
  serializeItem,
  type ItemDocument,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { validateXsd } from '../../test/helpers';
import { initialDoc, rescoreItem } from '../view/itemBridge';
import { computedMaxScore } from '../view/scoring';
import {
  answerOptionsOf,
  answerPoints,
  pointsFor,
  setAnswerPoint,
  startAnswerPoints,
  stopAnswerPoints,
} from './answerPoints';

const item = (maxChoices: number) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="Primes" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="${maxChoices === 1 ? 'single' : 'multiple'}" base-type="identifier">
    <qti-correct-response><qti-value>A</qti-value>${maxChoices === 1 ? '' : '<qti-value>C</qti-value>'}</qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="${String(maxChoices)}">
      <qti-simple-choice identifier="A">2</qti-simple-choice>
      <qti-simple-choice identifier="B">4</qti-simple-choice>
      <qti-simple-choice identifier="C"><span>7</span></qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`);

/** As the scoring view does it: change a copy, then write the scoring again against the item before. */
const change = (doc: ItemDocument, edit: (root: XmlElement) => unknown): ItemDocument => {
  const next = structuredClone(doc);
  edit(next.root);
  return rescoreItem(next, doc, initialDoc(doc));
};

const choiceOf = (root: XmlElement): XmlElement => {
  let found: XmlElement | undefined;
  const walk = (el: XmlElement) => {
    if (el.name === 'qti-choice-interaction') found = el;
    for (const c of el.children) if (c.kind === 'element') walk(c);
  };
  walk(root);
  if (!found) throw new Error('no choice');
  return found;
};

const score = (root: XmlElement, ...answers: string[]): unknown => {
  const session = rp.createItemSession(root);
  const value =
    answers.length === 1
      ? rp.single('identifier', answers[0] ?? '')
      : rp.container('multiple', 'identifier', answers);
  return rp.scalars(session.submit({ RESPONSE: value }).outcomes['SCORE'] ?? null)[0];
};

describe('points per answer (info§5.88 qti-mapping, info§7.21 qti-map-entry)', () => {
  it('[asi-3.0.1:qti-map-entry | asi-3.0.1:qti-map-entry/@map-key | asi-3.0.1:qti-map-entry/@mapped-value] lists the answers of a multiple choice question; a slider has none', () => {
    const doc = item(0);
    expect(answerOptionsOf(choiceOf(doc.root))).toEqual([
      { key: 'A', text: '2' },
      { key: 'B', text: '4' },
      { key: 'C', text: '7' },
    ]);
    expect(answerOptionsOf({ ...choiceOf(doc.root), name: 'qti-slider-interaction' })).toBeNull();
  });

  it('[asi-3.0.1:qti-mapping | asi-3.0.1:qti-mapping/@default-value] starts from the key: its answers get the points, the others 0, and the score stays', async () => {
    const doc = item(0);
    const options = answerOptionsOf(choiceOf(doc.root)) ?? [];
    const written = change(doc, (root) => {
      expect(startAnswerPoints(root, 'RESPONSE', options, 1)).toBe(true);
    });
    expect([...(answerPoints(written.root, 'RESPONSE') ?? [])]).toEqual([
      ['A', '1'],
      ['B', '0'],
      ['C', '1'],
    ]);
    const xml = serializeItem(written);
    expect(xml).toContain('<qti-map-entry map-key="B" mapped-value="0"/>');
    // One question with a mapping: the template map_response (ADR 0029 section 2).
    expect(xml).toContain('rptemplates/map_response.xml');
    expect(score(written.root, 'A', 'C')).toBe(2);
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });

  it('[asi-3.0.1:qti-map-entry/@mapped-value] partial points: 2 and 7 give 1 each, 4 takes one off; empty takes the entry away', async () => {
    const doc = item(0);
    const options = answerOptionsOf(choiceOf(doc.root)) ?? [];
    let written = change(doc, (root) => startAnswerPoints(root, 'RESPONSE', options, 1));
    written = change(written, (root) => {
      expect(setAnswerPoint(root, 'RESPONSE', 'B', '-1')).toBe(true);
      expect(setAnswerPoint(root, 'RESPONSE', 'B', 'x')).toBe(false);
    });
    expect(score(written.root, 'A')).toBe(1);
    expect(score(written.root, 'A', 'B', 'C')).toBe(1);
    expect(score(written.root, 'A', 'C')).toBe(2);
    // The maximum: the sum of the positive points (ADR 0029 section 3).
    expect(computedMaxScore(written.root)).toBe(2);
    written = change(written, (root) => setAnswerPoint(root, 'RESPONSE', 'B', ''));
    expect(answerPoints(written.root, 'RESPONSE')?.has('B')).toBe(false);
    const result = await validateXsd({ item: serializeItem(written) });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });

  it('the last entry stays, with 0 (qti-mapping needs one); back to right or wrong removes the mapping and writes match_correct', async () => {
    const doc = item(1);
    let written = change(doc, (root) =>
      startAnswerPoints(root, 'RESPONSE', [{ key: 'A', text: '2' }], 2),
    );
    written = change(written, (root) => setAnswerPoint(root, 'RESPONSE', 'A', ''));
    expect([...(answerPoints(written.root, 'RESPONSE') ?? [])]).toEqual([['A', '0']]);
    written = change(written, (root) => {
      expect(stopAnswerPoints(root, 'RESPONSE')).toBe(true);
    });
    expect(answerPoints(written.root, 'RESPONSE')).toBeNull();
    expect(stopAnswerPoints(structuredClone(written.root), 'RESPONSE')).toBe(false);
    const xml = serializeItem(written);
    expect(xml).toContain('<qti-correct-response>');
    expect(xml).not.toContain('qti-mapping');
    expect(xml).toContain('rptemplates/match_correct.xml');
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });
});

const pairItem = (kind: 'match' | 'associate' | 'gap', key: string) => {
  const baseType = kind === 'associate' ? 'pair' : 'directedPair';
  const body =
    kind === 'match'
      ? `<qti-match-interaction response-identifier="RESPONSE" max-associations="2">
      <qti-simple-match-set><qti-simple-associable-choice identifier="P" match-max="1">Paris</qti-simple-associable-choice><qti-simple-associable-choice identifier="B" match-max="1">Berlin</qti-simple-associable-choice></qti-simple-match-set>
      <qti-simple-match-set><qti-simple-associable-choice identifier="F" match-max="1">France</qti-simple-associable-choice><qti-simple-associable-choice identifier="G" match-max="1">Germany</qti-simple-associable-choice></qti-simple-match-set>
    </qti-match-interaction>`
      : kind === 'associate'
        ? `<qti-associate-interaction response-identifier="RESPONSE" max-associations="1">
      <qti-simple-associable-choice identifier="A" match-max="1">cat</qti-simple-associable-choice>
      <qti-simple-associable-choice identifier="B" match-max="1">kitten</qti-simple-associable-choice>
      <qti-simple-associable-choice identifier="C" match-max="1">dog</qti-simple-associable-choice>
    </qti-associate-interaction>`
        : `<qti-gap-match-interaction response-identifier="RESPONSE" max-associations="0">
      <qti-gap-text identifier="W1" match-max="1">red</qti-gap-text>
      <qti-gap-text identifier="W2" match-max="1">blue</qti-gap-text>
      <p>The sky is <qti-gap identifier="G1"/> and roses are <qti-gap identifier="G2"/>.</p>
    </qti-gap-match-interaction>`;
  return parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="Pairs" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="${baseType}">
    <qti-correct-response>${key
      .split(',')
      .map((k) => `<qti-value>${k}</qti-value>`)
      .join('')}</qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-item-body>${body}</qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`);
};

const interactionOf = (root: XmlElement): XmlElement => {
  let found: XmlElement | undefined;
  const walk = (el: XmlElement) => {
    if (el.name.endsWith('-interaction')) found ??= el;
    for (const c of el.children) if (c.kind === 'element') walk(c);
  };
  walk(root);
  if (!found) throw new Error('no interaction');
  return found;
};

const scorePairs = (root: XmlElement, baseType: 'pair' | 'directedPair', pairs: string[]) => {
  const session = rp.createItemSession(root);
  const value = rp.container(
    'multiple',
    baseType,
    pairs.map((p) => p.split(' ') as [string, string]),
  );
  return rp.scalars(session.submit({ RESPONSE: value }).outcomes['SCORE'] ?? null)[0];
};

describe('points per pair (lead 2026-12-12; info§5.88 map-key of a pair, info§8.13 pair and directedPair)', () => {
  it('[asi-3.0.1:qti-map-entry/@map-key] match: every left × right pair, "source target"; the key gives its points; partial points', async () => {
    const doc = pairItem('match', 'P F,B G');
    const options = answerOptionsOf(interactionOf(doc.root)) ?? [];
    expect(options).toEqual([
      { key: 'P F', text: 'Paris', to: 'France' },
      { key: 'P G', text: 'Paris', to: 'Germany' },
      { key: 'B F', text: 'Berlin', to: 'France' },
      { key: 'B G', text: 'Berlin', to: 'Germany' },
    ]);
    let written = change(doc, (root) => startAnswerPoints(root, 'RESPONSE', options, 1));
    const points = answerPoints(written.root, 'RESPONSE') ?? new Map<string, string>();
    expect(options.map((o) => pointsFor(points, o.key))).toEqual(['1', '0', '0', '1']);
    expect(serializeItem(written)).toContain('rptemplates/map_response.xml');
    // One right pair of two: 1 point, not 0 as with match_correct.
    expect(scorePairs(written.root, 'directedPair', ['P F', 'B F'])).toBe(1);
    expect(scorePairs(written.root, 'directedPair', ['P F', 'B G'])).toBe(2);
    written = change(written, (root) => setAnswerPoint(root, 'RESPONSE', 'B F', '-0.5'));
    expect(scorePairs(written.root, 'directedPair', ['P F', 'B F'])).toBe(0.5);
    const result = await validateXsd({ item: serializeItem(written) });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });

  it('associate: unordered pairs, once each; a key written "B A" is the pair "A B"', () => {
    const doc = pairItem('associate', 'B A');
    const options = answerOptionsOf(interactionOf(doc.root)) ?? [];
    expect(options.map((o) => o.key)).toEqual(['A B', 'A C', 'B C']);
    let written = change(doc, (root) => startAnswerPoints(root, 'RESPONSE', options, 2));
    const points = answerPoints(written.root, 'RESPONSE') ?? new Map<string, string>();
    expect(pointsFor(points, 'B A')).toBe('2');
    expect(scorePairs(written.root, 'pair', ['B A'])).toBe(2);
    written = change(written, (root) => setAnswerPoint(root, 'RESPONSE', 'B A', '3'));
    expect(
      [...(answerPoints(written.root, 'RESPONSE') ?? [])].filter(([k]) => k === 'A B'),
    ).toEqual([['A B', '3']]);
  });

  it('gap match: every word × gap, the gap by its number in the text', () => {
    const doc = pairItem('gap', 'W2 G1,W1 G2');
    const options = answerOptionsOf(interactionOf(doc.root)) ?? [];
    expect(options).toEqual([
      { key: 'W1 G1', text: 'red', gap: 1 },
      { key: 'W1 G2', text: 'red', gap: 2 },
      { key: 'W2 G1', text: 'blue', gap: 1 },
      { key: 'W2 G2', text: 'blue', gap: 2 },
    ]);
    const written = change(doc, (root) => startAnswerPoints(root, 'RESPONSE', options, 1));
    expect(scorePairs(written.root, 'directedPair', ['W2 G1', 'W2 G2'])).toBe(1);
    expect(computedMaxScore(written.root)).toBe(2);
  });
});

describe('answers of picture questions (info§5.67 qti-hotspot-choice, info§5.7 qti-associable-hotspot)', () => {
  const ix = (xml: string): XmlElement => {
    const root = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="g" title="G" adaptive="false" time-dependent="false">
  <qti-item-body>${xml}</qti-item-body>
</qti-assessment-item>`).root;
    const body = root.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-item-body',
    );
    const found = body?.children.find((c): c is XmlElement => c.kind === 'element');
    if (!found) throw new Error('no interaction');
    return found;
  };

  it('[asi-3.0.1:qti-hotspot-choice/@hotspot-label] an area is its label, else unnamed with its number', () => {
    expect(
      answerOptionsOf(
        ix(`<qti-hotspot-interaction response-identifier="R"><img src="m.png" alt="m" width="10" height="10"/>
          <qti-hotspot-choice identifier="H1" shape="circle" coords="1,1,1"/>
          <qti-hotspot-choice identifier="H2" shape="circle" coords="5,5,1" hotspot-label="Harbour"/>
        </qti-hotspot-interaction>`),
      ),
    ).toEqual([
      { key: 'H1', text: '', unnamed: { kind: 'area', n: 1 } },
      { key: 'H2', text: 'Harbour' },
    ]);
  });

  it('[asi-3.0.1:qti-graphic-gap-match-interaction | asi-3.0.1:qti-graphic-associate-interaction] pieces onto areas, and areas in unordered pairs', () => {
    const gap = answerOptionsOf(
      ix(`<qti-graphic-gap-match-interaction response-identifier="R"><img src="m.png" alt="m" width="10" height="10"/>
        <qti-gap-img identifier="I1" match-max="1"><img src="d.png" alt="Duck" width="2" height="2"/></qti-gap-img>
        <qti-associable-hotspot identifier="A1" shape="circle" coords="1,1,1" match-max="1"/>
      </qti-graphic-gap-match-interaction>`),
    );
    expect(gap).toEqual([
      { key: 'I1 A1', text: 'Duck', to: '', toUnnamed: { kind: 'area', n: 1 } },
    ]);
    const pairs = answerOptionsOf(
      ix(`<qti-graphic-associate-interaction response-identifier="R"><img src="m.png" alt="m" width="10" height="10"/>
        <qti-associable-hotspot identifier="B" shape="circle" coords="1,1,1" match-max="1"/>
        <qti-associable-hotspot identifier="A" shape="circle" coords="5,5,1" match-max="1" hotspot-label="Hill"/>
      </qti-graphic-associate-interaction>`),
    );
    expect(pairs).toEqual([{ key: 'A B', text: '', to: 'Hill', unnamed: { kind: 'area', n: 1 } }]);
  });
});

const graphicItem = (kind: 'gap' | 'associate', key: string) => {
  const baseType = kind === 'associate' ? 'pair' : 'directedPair';
  const body =
    kind === 'gap'
      ? `<qti-graphic-gap-match-interaction response-identifier="RESPONSE">
      <img src="garden.png" alt="Garden" width="200" height="100"/>
      <qti-gap-text identifier="T1" match-max="1">Plant</qti-gap-text>
      <qti-gap-text identifier="T2" match-max="1">Duck</qti-gap-text>
      <qti-associable-hotspot identifier="A1" shape="circle" coords="50,50,10" match-max="1"/>
      <qti-associable-hotspot identifier="A2" shape="circle" coords="150,50,10" match-max="1" hotspot-label="Pond"/>
    </qti-graphic-gap-match-interaction>`
      : `<qti-graphic-associate-interaction response-identifier="RESPONSE" max-associations="1">
      <img src="map.png" alt="Map" width="200" height="100"/>
      <qti-associable-hotspot identifier="A" shape="circle" coords="20,50,10" match-max="1"/>
      <qti-associable-hotspot identifier="B" shape="circle" coords="100,50,10" match-max="1"/>
      <qti-associable-hotspot identifier="C" shape="circle" coords="180,50,10" match-max="1"/>
    </qti-graphic-associate-interaction>`;
  return parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="g" title="Picture pairs" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="${baseType}">
    <qti-correct-response>${key
      .split(',')
      .map((k) => `<qti-value>${k}</qti-value>`)
      .join('')}</qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-item-body>${body}</qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`);
};

describe('points per pair on a picture (lead 2026-12-12; info§5.88 map-key, info§8.13 pair and directedPair)', () => {
  it('[asi-3.0.1:qti-graphic-gap-match-interaction | asi-3.0.1:qti-map-entry/@map-key] piece onto area, "piece area"; valid against the XSD; partial points', async () => {
    const doc = graphicItem('gap', 'T1 A2,T2 A1');
    const options = answerOptionsOf(interactionOf(doc.root)) ?? [];
    expect(options.map((o) => o.key)).toEqual(['T1 A1', 'T1 A2', 'T2 A1', 'T2 A2']);
    const written = change(doc, (root) => startAnswerPoints(root, 'RESPONSE', options, 1));
    const xml = serializeItem(written);
    expect(xml).toContain('<qti-map-entry map-key="T1 A2" mapped-value="1"/>');
    expect(xml).toContain('<qti-map-entry map-key="T2 A1" mapped-value="1"/>');
    expect(xml).toContain('<qti-map-entry map-key="T1 A1" mapped-value="0"/>');
    expect(xml).toContain('rptemplates/map_response.xml');
    expect(scorePairs(written.root, 'directedPair', ['T1 A2', 'T2 A2'])).toBe(1);
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });

  it('[asi-3.0.1:qti-graphic-associate-interaction | asi-3.0.1:qti-map-entry/@map-key] unordered pairs of areas; a key "B A" is the pair "A B"; valid against the XSD', async () => {
    const doc = graphicItem('associate', 'B A');
    const options = answerOptionsOf(interactionOf(doc.root)) ?? [];
    expect(options.map((o) => o.key)).toEqual(['A B', 'A C', 'B C']);
    const written = change(doc, (root) => startAnswerPoints(root, 'RESPONSE', options, 2));
    const xml = serializeItem(written);
    expect(xml).toContain('<qti-map-entry map-key="A B" mapped-value="2"/>');
    expect(xml).toContain('<qti-map-entry map-key="B C" mapped-value="0"/>');
    expect(scorePairs(written.root, 'pair', ['B A'])).toBe(2);
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });

  it('[asi-3.0.1:qti-simple-choice] the text of an answer does not include the feedback inside it', () => {
    const doc = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="T" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-simple-choice identifier="A">Paris<qti-feedback-inline outcome-identifier="FB" identifier="A" show-hide="show"> Well done!</qti-feedback-inline></qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
</qti-assessment-item>`);
    expect(answerOptionsOf(choiceOf(doc.root))).toEqual([{ key: 'A', text: 'Paris' }]);
  });
});
