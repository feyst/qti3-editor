import { readFileSync } from 'node:fs';
import {
  parseItem,
  serializeItem,
  type ItemDocument,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { Fragment, type Node as PMNode } from '@tiptap/pm/model';
import { describe, expect, it } from 'vitest';
import { nodeType } from '../../src/page/schemaAccess';
import { kindById } from '../../src/view/interactions';
import { initialDoc, pageProblemsFor, scoringStatus, writeItem } from '../../src/view/itemBridge';
import { scoreItem } from '../../src/view/scoreItem';
import { scoringProblems } from '../../src/view/interactions/problems';
import { formOf, maxOf, recognise } from '../../src/view/scoring';
import { validateXsd } from '../helpers';

const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';
const TEMPLATE = 'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml';

const choice = (rid: string, correct: string) =>
  `
<qti-choice-interaction response-identifier="${rid}" max-choices="1">
  <qti-prompt>Q ${rid}</qti-prompt>
  <qti-simple-choice identifier="A">a</qti-simple-choice>
  <qti-simple-choice identifier="B">b</qti-simple-choice>
</qti-choice-interaction>`.replace('@@', correct);

const decl = (rid: string, correct: string) =>
  `<qti-response-declaration identifier="${rid}" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>${correct}</qti-value></qti-correct-response></qti-response-declaration>`;

const score = `<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>`;

function item(parts: {
  decls: string;
  outcomes?: string;
  body: string;
  rp?: string;
  adaptive?: boolean;
}) {
  return parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item ${NS} identifier="i" title="t" time-dependent="false" adaptive="${String(parts.adaptive ?? false)}" xml:lang="en">
${parts.decls}${parts.outcomes ?? score}
<qti-item-body>${parts.body}</qti-item-body>
${parts.rp ?? ''}
</qti-assessment-item>`);
}

const oneQuestion = () =>
  item({
    decls: decl('RESPONSE', 'A'),
    body: choice('RESPONSE', 'A'),
    rp: `<qti-response-processing template="${TEMPLATE}"/>`,
  });

/** The document with one more block appended. */
function withNode(original: ItemDocument, node: PMNode): PMNode {
  const doc = initialDoc(original);
  return doc.type.create(doc.attrs, doc.content.append(Fragment.from(node)));
}

const choiceNode = (rid: string, key: string[]) => {
  const made = kindById('choice')?.create(rid);
  if (!made) throw new Error('no choice kind');
  return nodeType('interaction').create({ xml: made.xml, key });
};

const el = (item: ItemDocument, name: string): XmlElement | undefined =>
  item.root.children.find((c): c is XmlElement => c.kind === 'element' && c.name === name);
const els = (item: ItemDocument, name: string): XmlElement[] =>
  item.root.children.filter((c): c is XmlElement => c.kind === 'element' && c.name === name);
const outcomeIds = (item: ItemDocument) =>
  els(item, 'qti-outcome-declaration').map((o) => o.attributes['identifier']);
const rpChildren = (item: ItemDocument): XmlNode[] =>
  (el(item, 'qti-response-processing')?.children ?? []).filter((c) => c.kind === 'element');
/** Everything except the body (the page does not keep the white space between blocks). */
const outsideBody = (it: ItemDocument): string[] =>
  it.root.children
    .filter((c): c is XmlElement => c.kind === 'element' && c.name !== 'qti-item-body')
    .map((c) => JSON.stringify(c));
/** JSON of an element without white-space-only text (the rewritten rules are not re-indented). */
const compact = (n: XmlNode | undefined): string => {
  const strip = (node: XmlNode): XmlNode =>
    node.kind === 'element'
      ? {
          ...node,
          children: node.children
            .filter((c) => !(c.kind === 'text' && c.value.trim() === ''))
            .map(strip),
        }
      : node;
  return JSON.stringify(n ? strip(n) : n);
};
const valid = async (item: ItemDocument) => {
  const result = await validateXsd({ item: serializeItem(item) });
  expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
};

describe('one question: the template', () => {
  it('stays when nothing changed, byte for byte', () => {
    const original = oneQuestion();
    expect(outsideBody(writeItem(original, initialDoc(original)))).toEqual(outsideBody(original));
  });

  it('a second question turns it into the standard form, with the notice', async () => {
    const original = oneQuestion();
    const doc = withNode(original, choiceNode('RESPONSE_2', ['B']));
    // The second question is declared by the sync; give it its key like Mark correct does.
    const written = writeItem(original, doc);
    const rp = el(written, 'qti-response-processing');
    expect(rp?.attributes['template']).toBeUndefined();
    expect(rpChildren(written).map((c) => (c as XmlElement).name)).toEqual([
      'qti-set-outcome-value',
      'qti-response-condition',
      'qti-response-condition',
    ]);
    expect(scoringStatus(original, doc).notices).toContain(
      'editor.scoring.notice.templateToStandard',
    );
    expect(scoringStatus(original, doc).form).toBe('standard');
    const max = els(written, 'qti-outcome-declaration').find(
      (o) => o.attributes['identifier'] === 'MAXSCORE',
    );
    expect(max).toBeDefined();
    expect(
      els(written, 'qti-outcome-declaration').find((o) => o.attributes['identifier'] === 'SCORE')
        ?.attributes['normal-maximum'],
    ).toBe('2');
    // Both are right: 2 of 2; nothing given: 0; one right: 1.
    const ids = ['RESPONSE', 'RESPONSE_2'];
    expect(
      ids.every((id) =>
        written.root.children.some(
          (c) => c.kind === 'element' && c.attributes['identifier'] === id,
        ),
      ),
    ).toBe(true);
    expect(scoreItem(written, { RESPONSE: ['A'], RESPONSE_2: ['B'] }).score).toBe(2);
    expect(scoreItem(written, {}).score).toBe(0);
    expect(scoreItem(written, { RESPONSE: ['A'] }).score).toBe(1);
    expect(scoreItem(written, { RESPONSE: ['A'], RESPONSE_2: ['B'] }).max).toBe(2);
    await valid(written);
  });

  it('back to one question gives the template again, with the notice', async () => {
    const two = item({
      decls: decl('RESPONSE', 'A') + decl('RESPONSE_2', 'B'),
      outcomes: `<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="2"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration><qti-outcome-declaration identifier="MAXSCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>2</qti-value></qti-default-value></qti-outcome-declaration>`,
      body: choice('RESPONSE', 'A') + choice('RESPONSE_2', 'B'),
      rp: '',
    });
    // Make the item the way the editor writes it, then remove the second question.
    const standard = writeItem(two, withNode(two, choiceNode('RESPONSE_3', [])));
    expect(formOf(standard.root.children, ['RESPONSE', 'RESPONSE_2', 'RESPONSE_3'])).toBe(
      'standard',
    );
    const doc = initialDoc(standard);
    const last = doc.lastChild;
    const without = doc.type.create(
      doc.attrs,
      Fragment.fromArray(
        Array.from({ length: doc.childCount }, (_, i) => doc.child(i)).filter(
          (n) =>
            n !== last &&
            (n.attrs['xml'] as XmlElement | undefined)?.attributes['response-identifier'] !==
              'RESPONSE_2',
        ),
      ),
    );
    const back = writeItem(standard, without);
    expect(el(back, 'qti-response-processing')?.attributes['template']).toBe(TEMPLATE);
    expect(scoringStatus(standard, without).notices).toContain(
      'editor.scoring.notice.standardToTemplate',
    );
    await valid(back);
  });
});

describe('own response processing', () => {
  it('is never touched; a new question gets a hint', () => {
    const rp = `<qti-response-processing><qti-response-condition><qti-response-if><qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match><qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">5</qti-base-value></qti-set-outcome-value></qti-response-if></qti-response-condition></qti-response-processing>`;
    const original = item({ decls: decl('RESPONSE', 'A'), body: choice('RESPONSE', 'A'), rp });
    const doc = withNode(original, choiceNode('RESPONSE_2', ['B']));
    const written = writeItem(original, doc);
    expect(JSON.stringify(el(written, 'qti-response-processing'))).toBe(
      JSON.stringify(el(original, 'qti-response-processing')),
    );
    const status = scoringStatus(original, doc);
    expect(status.form).toBe('custom');
    expect(status.unreferenced).toEqual(['RESPONSE_2']);
  });

  it('[asi-3.0.1:qti-response-processing] the note says which question has no rule by its number, not by its identifier', () => {
    const rp = `<qti-response-processing><qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">5</qti-base-value></qti-set-outcome-value></qti-response-processing>`;
    const original = item({ decls: decl('RESPONSE', 'A'), body: choice('RESPONSE', 'A'), rp });
    const doc = withNode(original, choiceNode('RESPONSE_2', ['B']));
    const numbers = pageProblemsFor(original, doc)
      .filter((p) => p.problem.messageKey === 'editor.scoring.customHint')
      .map((p) => p.problem.params['rid']);
    expect(numbers).toEqual([1, 2]);
  });
});

describe('the ADR 0029 example', () => {
  const xml = readFileSync(
    new URL(
      '../../../../docs/besluiten/voorbeelden/0029-standaard-rp-meerdere-interacties.xml',
      import.meta.url,
    ),
    'utf8',
  );
  const example = parseItem(xml);

  it('is recognised and left alone when opened; the engine scores 4, 0 and 2', () => {
    expect(formOf(example.root.children, ['RESPONSE_1', 'RESPONSE_2', 'RESPONSE_3'])).toBe(
      'standard',
    );
    expect(outsideBody(writeItem(example, initialDoc(example)))).toEqual(outsideBody(example));
    const all = { RESPONSE_1: ['RHINE'], RESPONSE_2: ['Maas'], RESPONSE_3: ['120 80'] };
    expect(scoreItem(example, all).score).toBe(4);
    expect(scoreItem(example, all).max).toBe(4);
    expect(scoreItem(example, {}).score).toBe(0);
    expect(scoreItem(example, { RESPONSE_2: ['Meuse'] }).score).toBe(2);
  });

  it('a removed question loses its rule and the maximum follows (4 becomes 3)', async () => {
    const doc = initialDoc(example);
    const kept: PMNode[] = [];
    doc.forEach((n) => {
      if (
        (n.attrs['xml'] as XmlElement | undefined)?.attributes['response-identifier'] !==
        'RESPONSE_3'
      )
        kept.push(n);
    });
    const written = writeItem(example, doc.type.create(doc.attrs, Fragment.fromArray(kept)));
    expect(rpChildren(written)).toHaveLength(3); // zeroing and two rules
    const max = els(written, 'qti-outcome-declaration').find(
      (o) => o.attributes['identifier'] === 'MAXSCORE',
    );
    expect(JSON.stringify(max)).toContain('"3"');
    expect(scoreItem(written, { RESPONSE_1: ['RHINE'], RESPONSE_2: ['Maas'] }).score).toBe(3);
    await valid(written);
  });

  it('recognise() takes feedback after the rules as the feedback part', () => {
    const rp = el(example, 'qti-response-processing');
    if (!rp) throw new Error('no rp');
    const feedback = JSON.parse(
      JSON.stringify(
        parseItem(
          `<qti-assessment-item ${NS} identifier="x" title="x" time-dependent="false"><qti-response-processing><qti-response-condition><qti-response-if><qti-gt><qti-variable identifier="SCORE"/><qti-base-value base-type="float">0</qti-base-value></qti-gt><qti-set-outcome-value identifier="FEEDBACK"><qti-base-value base-type="identifier">ok</qti-base-value></qti-set-outcome-value></qti-response-if></qti-response-condition></qti-response-processing></qti-assessment-item>`,
        ).root.children[0],
      ),
    ) as XmlElement;
    const withFeedback = {
      ...rp,
      children: [...rp.children, ...feedback.children],
    } as XmlElement;
    const children = example.root.children.map((c) => (c === rp ? withFeedback : c));
    const known = recognise(children, ['RESPONSE_1', 'RESPONSE_2', 'RESPONSE_3']);
    expect(known.form).toBe('standard');
    expect(known.rules.map((r) => r.kind)).toEqual(['correct', 'mapping', 'area']);
    expect(known.tail).toHaveLength(1);
  });
});

describe('the maximum per response (ADR 0029 section 3)', () => {
  const d = (cardinality: string, mapping: string) =>
    parseItem(
      `<qti-assessment-item ${NS} identifier="x" title="x" time-dependent="false"><qti-response-declaration identifier="R" cardinality="${cardinality}" base-type="identifier">${mapping}</qti-response-declaration></qti-assessment-item>`,
    ).root.children[0] as XmlElement;
  const interaction = (attrs = ''): XmlElement =>
    parseItem(
      `<qti-assessment-item ${NS} identifier="x" title="x" time-dependent="false"><qti-item-body><qti-choice-interaction response-identifier="R" ${attrs}/></qti-item-body></qti-assessment-item>`,
    )
      .root.children.filter((c): c is XmlElement => c.kind === 'element')[0]
      ?.children.filter((c): c is XmlElement => c.kind === 'element')[0] as XmlElement;
  const entries = (...values: number[]) =>
    values
      .map((v, i) => `<qti-map-entry map-key="k${String(i)}" mapped-value="${String(v)}"/>`)
      .join('');

  it('match is 1', () => {
    expect(maxOf('correct', undefined, interaction())).toBe(1);
  });
  it('single without upper-bound: the largest, at least 0', () => {
    expect(
      maxOf(
        'mapping',
        d('single', `<qti-mapping default-value="0">${entries(1, 3)}</qti-mapping>`),
        interaction(),
      ),
    ).toBe(3);
    expect(
      maxOf(
        'mapping',
        d('single', `<qti-mapping default-value="0">${entries(-1, -2)}</qti-mapping>`),
        interaction(),
      ),
    ).toBe(0);
  });
  it('upper-bound wins', () => {
    expect(
      maxOf(
        'mapping',
        d(
          'multiple',
          `<qti-mapping default-value="0" upper-bound="4">${entries(3, 2, 1)}</qti-mapping>`,
        ),
        interaction(),
      ),
    ).toBe(4);
  });
  it('[info§5.88.2 | info§5.5.2] upper-bound only bounds: below it the highest mapped-value is the maximum', () => {
    const single = `<qti-mapping default-value="0" upper-bound="5">${entries(1, 2)}</qti-mapping>`;
    expect(maxOf('mapping', d('single', single), interaction())).toBe(2);
    expect(
      maxOf(
        'mapping',
        d(
          'multiple',
          `<qti-mapping default-value="0" upper-bound="5">${entries(1, 2)}</qti-mapping>`,
        ),
        interaction(),
      ),
    ).toBe(3);
    // An area mapping: min(upper-bound, highest mapped-value), times the points n of the rule.
    const area = d(
      'single',
      `<qti-area-mapping default-value="0" upper-bound="5"><qti-area-map-entry shape="circle" coords="10,10,5" mapped-value="1"/><qti-area-map-entry shape="circle" coords="50,50,5" mapped-value="2"/></qti-area-mapping>`,
    );
    expect(maxOf('area', area, interaction(), 3)).toBe(6);
    // A positive default value: the upper-bound is the only limit there is.
    expect(
      maxOf(
        'mapping',
        d(
          'multiple',
          `<qti-mapping default-value="1" upper-bound="5">${entries(1, 2)}</qti-mapping>`,
        ),
        interaction(),
      ),
    ).toBe(5);
  });
  it('multiple: the k largest positive values (k = max-choices), else all', () => {
    const decl = d(
      'multiple',
      `<qti-mapping default-value="0">${entries(3, 2, 1, -5)}</qti-mapping>`,
    );
    expect(maxOf('mapping', decl, interaction('max-choices="2"'))).toBe(5);
    expect(maxOf('mapping', decl, interaction('max-choices="0"'))).toBe(6);
  });
  it('a positive default value without upper-bound has no maximum', () => {
    expect(
      maxOf(
        'mapping',
        d('single', `<qti-mapping default-value="1">${entries(1)}</qti-mapping>`),
        interaction(),
      ),
    ).toBeNull();
  });

  it('an unknown maximum writes no MAXSCORE and no normal-maximum', () => {
    const mapped = (rid: string) =>
      `<qti-response-declaration identifier="${rid}" cardinality="single" base-type="identifier"><qti-mapping default-value="1"><qti-map-entry map-key="A" mapped-value="1"/></qti-mapping></qti-response-declaration>`;
    const original = item({ decls: mapped('RESPONSE'), body: choice('RESPONSE', 'A') });
    const doc = withNode(original, choiceNode('RESPONSE_2', ['B']));
    const written = writeItem(original, doc);
    expect(outcomeIds(written)).not.toContain('MAXSCORE');
    expect(
      els(written, 'qti-outcome-declaration').find((o) => o.attributes['identifier'] === 'SCORE')
        ?.attributes['normal-maximum'],
    ).toBeUndefined();
    expect(scoringStatus(original, doc).maxKnown).toBe(false);
  });
});

describe('scored by a person (section 5)', () => {
  const longAnswer = (rid: string) => {
    const made = kindById('extended-text')?.create(rid);
    if (!made) throw new Error('no extended text');
    return nodeType('interaction').create({ xml: made.xml, key: [] });
  };

  it('only extended text: SCORE is external-scored, no response processing', async () => {
    const original = item({ decls: '', outcomes: '', body: '<p>x</p>' });
    const written = writeItem(original, withNode(original, longAnswer('RESPONSE')));
    const scoreDecl = els(written, 'qti-outcome-declaration').find(
      (o) => o.attributes['identifier'] === 'SCORE',
    );
    expect(scoreDecl?.attributes['external-scored']).toBe('human');
    expect(scoreDecl?.attributes['normal-maximum']).toBe('1');
    expect(JSON.stringify(scoreDecl)).not.toContain('qti-default-value');
    expect(el(written, 'qti-response-processing')).toBeUndefined();
    expect(outcomeIds(written)).toContain('MAXSCORE');
    await valid(written);
  });

  it('mixed: the first automatic question moves external-scored to SCORE_<rid>; the last gone merges it back', async () => {
    const original = item({ decls: '', outcomes: '', body: '<p>x</p>' });
    const only = writeItem(original, withNode(original, longAnswer('RESPONSE')));
    const withLong = initialDoc(only);
    const mixedDoc = withNode(only, choiceNode('RESPONSE_2', ['B']));
    const mixed = writeItem(only, mixedDoc);
    const scoreDecl = els(mixed, 'qti-outcome-declaration').find(
      (o) => o.attributes['identifier'] === 'SCORE',
    );
    expect(scoreDecl?.attributes['external-scored']).toBeUndefined();
    const split = els(mixed, 'qti-outcome-declaration').find(
      (o) => o.attributes['identifier'] === 'SCORE_RESPONSE',
    );
    expect(split?.attributes['external-scored']).toBe('human');
    expect(scoringStatus(only, mixedDoc).notices).toContain('editor.scoring.notice.externalMoved');
    expect(
      els(mixed, 'qti-outcome-declaration').find((o) => o.attributes['identifier'] === 'MAXSCORE')
        ?.children.length,
    ).toBeGreaterThan(0);
    await valid(mixed);

    // Take the choice away again: SCORE is external-scored again, SCORE_RESPONSE is gone.
    const backDoc = initialDoc(mixed);
    const kept: PMNode[] = [];
    backDoc.forEach((n) => {
      if (
        (n.attrs['xml'] as XmlElement | undefined)?.attributes['response-identifier'] !==
        'RESPONSE_2'
      )
        kept.push(n);
    });
    const next = backDoc.type.create(backDoc.attrs, Fragment.fromArray(kept));
    const merged = writeItem(mixed, next);
    expect(outcomeIds(merged)).not.toContain('SCORE_RESPONSE');
    expect(
      els(merged, 'qti-outcome-declaration').find((o) => o.attributes['identifier'] === 'SCORE')
        ?.attributes['external-scored'],
    ).toBe('human');
    expect(scoringStatus(mixed, next).notices).toContain('editor.scoring.notice.externalMerged');
    expect(withLong.childCount).toBeGreaterThan(0);
    await valid(merged);
  });
});

describe('adaptive items', () => {
  it('are not touched', () => {
    const original = item({
      decls: decl('RESPONSE', 'A'),
      body: choice('RESPONSE', 'A'),
      adaptive: true,
    });
    const written = writeItem(original, withNode(original, choiceNode('RESPONSE_2', ['B'])));
    expect(el(written, 'qti-response-processing')).toBeUndefined();
  });
});

describe('the other ADR 0029 examples are recognised and kept as read', () => {
  const read = (name: string) =>
    parseItem(
      readFileSync(
        new URL(`../../../../docs/besluiten/voorbeelden/${name}`, import.meta.url),
        'utf8',
      ),
    );
  const idsOf = (it: ItemDocument) =>
    [...JSON.stringify(it.root).matchAll(/"response-identifier":"(\w+)"/g)].map(
      (m) => m[1] as string,
    );

  /** The document with the key of one interaction replaced (the author marked something else). */
  function withKey(original: ItemDocument, rid: string, key: string[]): PMNode {
    const doc = initialDoc(original);
    const kids: PMNode[] = [];
    const patch = (n: PMNode): PMNode => {
      const xml = n.attrs['xml'] as XmlElement | undefined;
      if (xml?.attributes['response-identifier'] === rid)
        return n.type.create({ ...n.attrs, key }, n.content, n.marks);
      return n.isLeaf
        ? n
        : n.copy(
            Fragment.fromArray(Array.from({ length: n.childCount }, (_, i) => patch(n.child(i)))),
          );
    };
    doc.forEach((n) => kids.push(patch(n)));
    return doc.type.create(doc.attrs, Fragment.fromArray(kids));
  }

  it('points, margin and lookup: opened and saved unchanged', () => {
    const example = read('0029-punten-marge-lookup.xml');
    const ids = [...new Set(idsOf(example))];
    const known = recognise(example.root.children, ids);
    expect(known.form).toBe('standard');
    expect(known.rules.map((r) => [r.kind, r.n])).toEqual([
      ['margin', 2],
      ['margin', 1],
      ['correct', 3],
    ]);
    expect(known.lookups).toHaveLength(1);
    expect(outsideBody(writeItem(example, initialDoc(example)))).toEqual(outsideBody(example));
  });

  it('a changed key keeps the margin rules, the points n and the lookup literally; MAXSCORE adds the n', async () => {
    const example = read('0029-punten-marge-lookup.xml');
    const doc = withKey(example, 'RESPONSE_3', ['H']);
    const written = writeItem(example, doc);
    const rpBefore = el(example, 'qti-response-processing');
    const rpAfter = el(written, 'qti-response-processing');
    expect(compact(rpAfter)).toBe(compact(rpBefore));
    const max = els(written, 'qti-outcome-declaration').find(
      (o) => o.attributes['identifier'] === 'MAXSCORE',
    );
    expect(JSON.stringify(max)).toContain('"6"');
    await valid(written);
  });

  it('a new question is added before the lookup; the n and the margin stay', () => {
    const example = read('0029-punten-marge-lookup.xml');
    const written = writeItem(example, withNode(example, choiceNode('RESPONSE_4', ['B'])));
    const rp = el(written, 'qti-response-processing');
    const names = (rp?.children ?? [])
      .filter((c): c is XmlElement => c.kind === 'element')
      .map((c) => c.name);
    expect(names).toEqual([
      'qti-set-outcome-value',
      'qti-response-condition',
      'qti-response-condition',
      'qti-response-condition',
      'qti-response-condition',
      'qti-lookup-outcome-value',
    ]);
    expect(JSON.stringify(rp)).toContain('tolerance-mode');
    const max = els(written, 'qti-outcome-declaration').find(
      (o) => o.attributes['identifier'] === 'MAXSCORE',
    );
    expect(JSON.stringify(max)).toContain('"7"'); // 2 + 1 + 3 + 1
  });

  it('adaptive: hints, range and completion are kept as they are, even when a key changes', () => {
    const example = read('0029-adaptief-bereik-extern.xml');
    const ids = [...new Set(idsOf(example))];
    const doc = withKey(example, ids.find((id) => /choice|RESPONSE_2/i.test(id)) ?? ids[0] ?? 'x', [
      'A',
    ]);
    const written = writeItem(example, doc);
    expect(JSON.stringify(el(written, 'qti-response-processing'))).toBe(
      JSON.stringify(el(example, 'qti-response-processing')),
    );
  });

  it('only external: opened and saved unchanged and reported as external', () => {
    const example = read('0029-alleen-extern.xml');
    const written = writeItem(example, initialDoc(example));
    expect(outsideBody(written)).toEqual(outsideBody(example));
    expect(scoringStatus(example, initialDoc(example)).form).toBe('external');
    expect(el(written, 'qti-response-processing')).toBeUndefined();
  });
});

describe('what is kept and what is reported (lead review)', () => {
  const raw = (name: string) =>
    readFileSync(
      new URL(`../../../../docs/besluiten/voorbeelden/${name}`, import.meta.url),
      'utf8',
    );
  const normalMax = (it: ItemDocument, id: string) =>
    els(it, 'qti-outcome-declaration').find((o) => o.attributes['identifier'] === id)?.attributes[
      'normal-maximum'
    ];
  const ruleIds = (it: ItemDocument, doc: PMNode) =>
    scoringProblems(scoringStatus(it, doc)).map((p) => p.problem.ruleId);

  it('only external to mixed: 1 point per question when the total is the number of questions', () => {
    const example = parseItem(
      raw('0029-alleen-extern.xml').replace('normal-maximum="8"', 'normal-maximum="2"'),
    );
    const doc = withNode(example, choiceNode('RESPONSE_3', ['A']));
    const written = writeItem(example, doc);
    expect(normalMax(written, 'SCORE_RESPONSE_1')).toBe('1');
    expect(normalMax(written, 'SCORE_RESPONSE_2')).toBe('1');
    expect(ruleIds(example, doc)).not.toContain('EDITOR-SCORING-SPLIT');
  });

  it('only external to mixed: another total is never divided silently; it is kept on the first question and reported', () => {
    const example = parseItem(raw('0029-alleen-extern.xml'));
    const doc = withNode(example, choiceNode('RESPONSE_3', ['A']));
    const written = writeItem(example, doc);
    expect(normalMax(written, 'SCORE_RESPONSE_1')).toBe('8');
    expect(normalMax(written, 'SCORE_RESPONSE_2')).toBeUndefined();
    const status = scoringStatus(example, doc);
    expect(status.split).toEqual({ total: 8, question: 'RESPONSE_1' });
    const problem = scoringProblems(status).find(
      (p) => p.problem.ruleId === 'EDITOR-SCORING-SPLIT',
    );
    expect(problem?.problem.severity).toBe('warning');
    expect(problem?.problem.params).toMatchObject({ total: 8, rid: 'RESPONSE_1' });
  });

  it('mixed to only external: the SCORE_<rid> points add up to the total; unknown points leave it unknown', async () => {
    const example = parseItem(raw('0029-alleen-extern.xml'));
    const mixedDoc = withNode(example, choiceNode('RESPONSE_3', ['A']));
    const mixed = writeItem(example, mixedDoc);
    // Give the second question its points: 3 and 5.
    const give = (it: ItemDocument, id: string, value: string): ItemDocument => ({
      ...it,
      root: {
        ...it.root,
        children: it.root.children.map((c) =>
          c.kind === 'element' && c.attributes['identifier'] === id
            ? { ...c, attributes: { ...c.attributes, 'normal-maximum': value } }
            : c,
        ),
      },
    });
    const known = give(give(mixed, 'SCORE_RESPONSE_1', '3'), 'SCORE_RESPONSE_2', '5');
    const doc = initialDoc(known);
    const kept: PMNode[] = [];
    doc.forEach((n) => {
      if (
        (n.attrs['xml'] as XmlElement | undefined)?.attributes['response-identifier'] !==
        'RESPONSE_3'
      )
        kept.push(n);
    });
    const back = writeItem(known, doc.type.create(doc.attrs, Fragment.fromArray(kept)));
    expect(normalMax(back, 'SCORE')).toBe('8');
    expect(outcomeIds(back)).not.toContain('SCORE_RESPONSE_1');
    await valid(back);
    // With the second question's points unknown the total is unknown, not made up.
    const doc2 = initialDoc(mixed);
    const kept2: PMNode[] = [];
    doc2.forEach((n) => {
      if (
        (n.attrs['xml'] as XmlElement | undefined)?.attributes['response-identifier'] !==
        'RESPONSE_3'
      )
        kept2.push(n);
    });
    const reduced = doc2.type.create(doc2.attrs, Fragment.fromArray(kept2));
    const unknown = writeItem(mixed, reduced);
    expect(normalMax(unknown, 'SCORE')).toBeUndefined();
    expect(scoringStatus(mixed, reduced).maxKnown).toBe(false);
  });

  it('a range rule whose correct response lies outside [lo, hi] stays recognised and is reported', () => {
    const fine = parseItem(raw('0029-adaptief-bereik-extern.xml'));
    expect(scoringStatus(fine, initialDoc(fine)).rangeOutside).toEqual([]);
    const outside = parseItem(
      raw('0029-adaptief-bereik-extern.xml').replace(
        '<qti-value>85</qti-value>',
        '<qti-value>95</qti-value>',
      ),
    );
    const status = scoringStatus(outside, initialDoc(outside));
    expect(status.rangeOutside).toEqual(['RESPONSE_1']);
    expect(status.form).toBe('standard');
    expect(scoringProblems(status).map((p) => p.problem.ruleId)).toContain('EDITOR-RANGE-KEY');
  });

  it('a MAXSCORE that is out of step is reported, not changed on opening; a rewrite updates it with a notice', () => {
    const xml = raw('0029-standaard-rp-meerdere-interacties.xml');
    const off = parseItem(
      xml.replace(
        '<qti-value>4</qti-value>\n    </qti-default-value>\n  </qti-outcome-declaration>\n  <qti-item-body>',
        '<qti-value>9</qti-value>\n    </qti-default-value>\n  </qti-outcome-declaration>\n  <qti-item-body>',
      ),
    );
    const status = scoringStatus(off, initialDoc(off));
    expect(status.maxMismatch).toEqual({ found: 9, computed: 4 });
    expect(outsideBody(writeItem(off, initialDoc(off)))).toEqual(outsideBody(off));
    expect(ruleIds(off, initialDoc(off))).toContain('EDITOR-MAX-MISMATCH');
    const doc = withNode(off, choiceNode('RESPONSE_4', ['B']));
    const written = writeItem(off, doc);
    expect(
      JSON.stringify(
        els(written, 'qti-outcome-declaration').find(
          (o) => o.attributes['identifier'] === 'MAXSCORE',
        ),
      ),
    ).toContain('"5"');
    expect(scoringStatus(off, doc).notices).toContain('editor.scoring.notice.maxUpdated');
  });

  it('the adaptive example: hints with their guard are recognised and kept; an old hint rule is mended only when something changes', () => {
    const current = parseItem(raw('0029-adaptief-bereik-extern.xml'));
    const keyChange = (it: ItemDocument) =>
      writeItem(it, withKeyOf(it, 'RESPONSE_2', ['GREEN', 'x']));
    expect(compact(el(keyChange(current), 'qti-response-processing'))).toBe(
      compact(el(current, 'qti-response-processing')),
    );

    const guarded =
      /<qti-and>\s*<qti-variable identifier="HINT_1"\/>[\s\S]*?<\/qti-and>(?=\s*<qti-set-outcome-value identifier="FEEDBACK")/;
    const oldXml = raw('0029-adaptief-bereik-extern.xml').replace(
      guarded,
      '<qti-variable identifier="HINT_1"/>',
    );
    expect(oldXml).not.toBe(raw('0029-adaptief-bereik-extern.xml'));
    const old = parseItem(oldXml);
    // Untouched: byte for byte.
    expect(outsideBody(writeItem(old, initialDoc(old)))).toEqual(outsideBody(old));
    // Changed: the guard is back, with a notice.
    const mended = keyChange(old);
    expect(compact(el(mended, 'qti-response-processing'))).toBe(
      compact(el(current, 'qti-response-processing')),
    );
    expect(scoringStatus(old, withKeyOf(old, 'RESPONSE_2', ['GREEN', 'x'])).notices).toContain(
      'editor.scoring.notice.hintGuard',
    );
  });

  /** The document with the key of one interaction replaced. */
  function withKeyOf(original: ItemDocument, rid: string, key: string[]): PMNode {
    const doc = initialDoc(original);
    const kids: PMNode[] = [];
    const patch = (n: PMNode): PMNode => {
      const xml = n.attrs['xml'] as XmlElement | undefined;
      if (xml?.attributes['response-identifier'] === rid)
        return n.type.create({ ...n.attrs, key }, n.content, n.marks);
      return n.isLeaf
        ? n
        : n.copy(
            Fragment.fromArray(Array.from({ length: n.childCount }, (_, i) => patch(n.child(i)))),
          );
    };
    doc.forEach((n) => kids.push(patch(n)));
    return doc.type.create(doc.attrs, Fragment.fromArray(kids));
  }
});
