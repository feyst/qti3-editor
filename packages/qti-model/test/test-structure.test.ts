import { describe, expect, it } from 'vitest';
import {
  childOrder,
  childRanks,
  insertInOrder,
  isInOrder,
  parseXml,
  QTI_ASI_NAMESPACE,
  rp,
  serializeXml,
  type XmlElement,
} from '../src';
import { validateXsd } from './helpers/validate';

const NS = QTI_ASI_NAMESPACE;
const base = parseXml(
  `<qti-assessment-test xmlns="${NS}" identifier="t" title="t">
    <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
    <qti-test-part identifier="P1" navigation-mode="linear" submission-mode="individual">
      <qti-assessment-section identifier="S_A" title="A" visible="true">
        <qti-selection select="1"/>
        <qti-assessment-item-ref identifier="q1" href="q1.xml"/>
        <qti-assessment-item-ref identifier="q2" href="q2.xml"/>
      </qti-assessment-section>
      <qti-assessment-section-ref identifier="S_R" href="sections/r.xml"/>
    </qti-test-part>
    <qti-test-part identifier="P2" navigation-mode="linear" submission-mode="simultaneous">
      <qti-assessment-section identifier="S_B" title="B" visible="true"><qti-assessment-item-ref identifier="q3" href="q3.xml"/></qti-assessment-section>
    </qti-test-part>
  </qti-assessment-test>`,
);
const test = base.root;
const wrap = (t: XmlElement): string => serializeXml({ ...base, root: t });
async function expectValid(t: XmlElement): Promise<void> {
  const r = await validateXsd({ 'test.xml': wrap(t) });
  expect(r['test.xml']?.errors).toEqual([]);
}
const names = (e: XmlElement): string[] =>
  e.children.flatMap((c) => (c.kind === 'element' ? [c.name] : []));

describe('child order from the XSD (info§4.1, XSD sequences)', () => {
  it('[XSD AssessmentTestDType] test children in sequence order', () => {
    expect(childOrder('qti-assessment-test')).toEqual([
      'qti-context-declaration',
      'qti-outcome-declaration',
      'qti-time-limits',
      'qti-stylesheet',
      'qti-rubric-block',
      'qti-test-part',
      'qti-outcome-processing',
      'qti-test-feedback',
    ]);
  });
  it('[XSD TestPartDType] part: rules, control, limits, rubric, sections and refs together, feedback last', () => {
    const r = childRanks('qti-test-part');
    expect(r?.get('qti-assessment-section')).toBe(r?.get('qti-assessment-section-ref'));
    expect(r?.get('qti-pre-condition')).toBeLessThan(r?.get('qti-branch-rule') ?? -1);
    expect(r?.get('qti-rubric-block')).toBeLessThan(r?.get('qti-assessment-section') ?? -1);
    expect(r?.get('qti-test-feedback')).toBeGreaterThan(r?.get('qti-assessment-section') ?? 99);
  });
  it('[XSD AssessmentSectionDType] section: adaptive-selection and selection share a place, ordering follows selection', () => {
    const r = childRanks('qti-assessment-section');
    expect(r?.get('qti-adaptive-selection')).toBe(r?.get('qti-selection'));
    expect(r?.get('qti-ordering')).toBeGreaterThan(r?.get('qti-selection') ?? 99);
    expect(r?.get('qti-rubric-block')).toBeGreaterThan(r?.get('qti-ordering') ?? 99);
    expect(r?.get('qti-assessment-item-ref')).toBe(r?.get('qti-assessment-section'));
    expect(r?.get('qti-assessment-item-ref')).toBeGreaterThan(r?.get('qti-rubric-block') ?? 99);
  });
  it('[XSD AssessmentItem] the item order is the same source (catalog-info before response-processing)', () => {
    const r = childRanks('qti-assessment-item');
    expect(r?.get('qti-item-body')).toBeLessThan(r?.get('qti-catalog-info') ?? -1);
    expect(r?.get('qti-catalog-info')).toBeLessThan(r?.get('qti-response-processing') ?? -1);
  });
  it('insertInOrder puts a child behind its equals and before later ones; isInOrder agrees', () => {
    const t = structuredClone(test);
    insertInOrder(t, {
      ...t.children[0],
      name: 'qti-outcome-declaration',
      attributes: {},
    } as XmlElement);
    expect(isInOrder(t)).toBe(true);
    expect(isInOrder({ ...t, children: [...t.children].reverse() })).toBe(false);
  });
});

describe('test feedback (info§5.157)', () => {
  it('[info§5.157] reads feedback of the test and of parts, writes it at the XSD place, XSD-valid', async () => {
    let t = rp.setTestFeedback(test, {
      identifier: 'F_END',
      outcomeIdentifier: 'FEEDBACK',
      access: 'atEnd',
      showHide: 'show',
      title: 'End',
      partId: null,
    });
    t = rp.setTestFeedback(t, {
      identifier: 'F_P1',
      outcomeIdentifier: 'FEEDBACK',
      access: 'during',
      showHide: 'hide',
      partId: 'P1',
    });
    expect(rp.readTestFeedback(t)).toEqual([
      {
        identifier: 'F_P1',
        outcomeIdentifier: 'FEEDBACK',
        access: 'during',
        showHide: 'hide',
        partId: 'P1',
      },
      {
        identifier: 'F_END',
        outcomeIdentifier: 'FEEDBACK',
        access: 'atEnd',
        showHide: 'show',
        title: 'End',
        partId: null,
      },
    ]);
    expect(names(t).at(-1)).toBe('qti-test-feedback');
    const p1 = t.children.find(
      (c) => c.kind === 'element' && c.attributes['identifier'] === 'P1',
    ) as XmlElement;
    expect(names(p1).at(-1)).toBe('qti-test-feedback');
    await expectValid(t);
  });
  it('[info§5.157] changing an existing one keeps its content and moves it between test and part', () => {
    const entry = {
      identifier: 'F',
      outcomeIdentifier: 'FEEDBACK',
      access: 'atEnd',
      showHide: 'show',
      partId: null,
    } as const;
    const a = rp.setTestFeedback(test, entry);
    const b = rp.setTestFeedback(a, { ...entry, partId: 'P2', access: 'during' });
    expect(rp.readTestFeedback(b)).toEqual([{ ...entry, partId: 'P2', access: 'during' }]);
    expect(rp.readTestFeedback(rp.removeTestFeedback(b, 'F'))).toEqual([]);
    expect(rp.setTestFeedback(test, { ...entry, partId: 'nope' })).toBe(test);
  });
  it('[info§5.157, info§2.8.2] visibility: atEnd waits for the part/test, during follows the outcome', () => {
    const t = rp.setTestFeedback(
      rp.setTestFeedback(test, {
        identifier: 'A',
        outcomeIdentifier: 'FB',
        access: 'atEnd',
        showHide: 'show',
        partId: 'P1',
      }),
      {
        identifier: 'B',
        outcomeIdentifier: 'FB',
        access: 'during',
        showHide: 'show',
        partId: null,
      },
    );
    const outcomes = { FB: { cardinality: 'single', baseType: 'identifier', value: 'A' } } as const;
    const early = rp.testFeedbackVisibility(t, { outcomes, outcomeProcessed: true });
    expect(early.map((x) => [x.entry.identifier, x.visible])).toEqual([
      ['A', false],
      ['B', false],
    ]);
    const late = rp.testFeedbackVisibility(t, {
      outcomes,
      outcomeProcessed: true,
      endedParts: ['P1'],
    });
    expect(late.find((x) => x.entry.identifier === 'A')?.visible).toBe(true);
  });
});

describe('rubric blocks (info§5.130)', () => {
  it('[info§5.130] on test, part and section, behind existing blocks and before parts/sections/items; XSD-valid', async () => {
    let t = rp.addRubricBlock(test, null, ['candidate']);
    t = rp.addRubricBlock(t, 'P1', ['candidate', 'scorer']);
    t = rp.addRubricBlock(t, 'S_A', ['candidate']);
    t = rp.addRubricBlock(t, 'S_A', ['tutor'], undefined, 'instructions');
    const all = rp.readRubricBlocks(t);
    expect(all.map((r) => [r.ownerId, r.index, r.views.join(' ')])).toEqual([
      [null, 0, 'candidate'],
      ['P1', 0, 'candidate scorer'],
      ['S_A', 0, 'candidate'],
      ['S_A', 1, 'tutor'],
    ]);
    await expectValid(t);
  });
  it('[info§5.130] set and remove', () => {
    const t = rp.addRubricBlock(test, 'S_A', ['candidate']);
    const u = rp.setRubricBlock(t, 'S_A', 0, { views: ['scorer'], use: 'scoring' });
    expect(rp.readRubricBlocks(u)[0]).toMatchObject({ views: ['scorer'], use: 'scoring' });
    expect(rp.readRubricBlocks(rp.removeRubricBlock(u, 'S_A', 0))).toEqual([]);
    expect(rp.addRubricBlock(test, 'q1', ['candidate'])).toBe(test);
  });
});

describe('printed variable of a rubric block (info§5.130, info§5.160)', () => {
  it('[info§5.160] sets, reads and removes the one printed variable after the content body; XSD-valid', async () => {
    const t0 = rp.addRubricBlock(test, null, ['candidate']);
    const t = rp.setRubricBlock(t0, null, 0, {
      printedVariable: { identifier: 'SCORE', format: '%.1f', powerForm: true, base: '10' },
    });
    expect(rp.readRubricBlocks(t)[0]?.printedVariable).toEqual({
      identifier: 'SCORE',
      format: '%.1f',
      base: '10',
      powerForm: true,
    });
    const el = rp.readRubricBlocks(t)[0]?.element as XmlElement;
    expect(names(el)).toEqual(['qti-content-body', 'qti-printed-variable']);
    await expectValid(t);
    const replaced = rp.setRubricBlock(t, null, 0, { printedVariable: { identifier: 'MAX' } });
    expect(names(rp.readRubricBlocks(replaced)[0]?.element as XmlElement)).toEqual([
      'qti-content-body',
      'qti-printed-variable',
    ]);
    const gone = rp.setRubricBlock(replaced, null, 0, { printedVariable: null });
    expect(rp.readRubricBlocks(gone)[0]?.printedVariable).toBeUndefined();
  });
});

describe('content of rubric blocks and test feedback (info§5.130, info§5.157)', () => {
  const para = (t: string): XmlElement => ({
    kind: 'element',
    name: 'p',
    prefix: null,
    ns: NS,
    namespaces: {},
    attributes: {},
    children: [{ kind: 'text', value: t }],
  });
  const textOf = (nodes: readonly unknown[]): string =>
    JSON.stringify(nodes)
      .match(/"value":"([^"]*)"/g)
      ?.join('|') ?? '';

  it('[info§5.130] reads and replaces the children of the content body of a rubric block; XSD-valid', async () => {
    const t0 = rp.addRubricBlock(test, 'S_A', ['candidate']);
    expect(rp.rubricBlockContent(t0, 'S_A', 0)).toHaveLength(1);
    const t = rp.setRubricBlockContent(t0, 'S_A', 0, [para('Read the text'), para('Then answer')]);
    expect(textOf(rp.rubricBlockContent(t, 'S_A', 0))).toBe(
      '"value":"Read the text"|"value":"Then answer"',
    );
    expect(rp.readRubricBlocks(t)[0]?.views).toEqual(['candidate']);
    expect(rp.rubricBlockContent(t0, 'S_A', 0)).toHaveLength(1); // pure
    await expectValid(t);
    expect(rp.rubricBlockContent(t, 'S_A', 5)).toEqual([]);
    expect(rp.setRubricBlockContent(t, 'S_A', 5, [])).toBe(t);
  });

  it('[info§5.157] reads and replaces the content of a test feedback; the body is made when missing; XSD-valid', async () => {
    const entry = {
      identifier: 'F1',
      outcomeIdentifier: 'FB',
      access: 'atEnd',
      showHide: 'show',
      partId: null,
    } as const;
    const t0 = rp.setTestFeedback(test, entry);
    const t = rp.setTestFeedbackContent(t0, 'F1', [para('Well done')]);
    expect(textOf(rp.testFeedbackContent(t, 'F1'))).toBe('"value":"Well done"');
    await expectValid(t);
    const bare = structuredClone(t0);
    const fb = bare.children.find(
      (c) => c.kind === 'element' && c.name === 'qti-test-feedback',
    ) as XmlElement;
    fb.children = [];
    expect(rp.testFeedbackContent(bare, 'F1')).toEqual([]);
    const made = rp.setTestFeedbackContent(bare, 'F1', [para('New')]);
    expect(textOf(rp.testFeedbackContent(made, 'F1'))).toBe('"value":"New"');
    await expectValid(made);
    expect(rp.setTestFeedbackContent(t, 'nope', [])).toBe(t);
  });

  it('[info§5.157] renameTestFeedback keeps content and part, follows the rule that sets the outcome', async () => {
    const withScore = rp.writeTestScore(test, {
      kind: 'sum',
      weighted: false,
      categories: [],
      feedback: [
        {
          threshold: 5,
          identifier: 'FB_5',
          title: 'Good',
          access: 'atEnd',
          partId: 'P1',
          showHide: 'show',
        },
        {
          threshold: 0,
          identifier: 'FB_0',
          title: '',
          access: 'atEnd',
          partId: null,
          showHide: 'show',
        },
      ],
    });
    const filled = rp.setTestFeedbackContent(withScore, 'FB_5', [para('Great')]);
    const renamed = rp.renameTestFeedback(filled, 'FB_5', 'GOOD');
    expect(
      rp.readTestFeedback(renamed).map((f) => [f.identifier, f.partId, f.title ?? '']),
    ).toEqual([
      ['GOOD', 'P1', 'Good'],
      ['FB_0', null, ''],
    ]);
    expect(textOf(rp.testFeedbackContent(renamed, 'GOOD'))).toBe('"value":"Great"');
    expect(rp.readTestScore(renamed)?.feedback.map((f) => f.identifier)).toEqual(['GOOD', 'FB_0']);
    await expectValid(renamed);
  });

  it('[info§5.157] renameTestFeedback refuses a taken, unknown or invalid identifier', () => {
    const entry = {
      outcomeIdentifier: 'FB',
      access: 'atEnd',
      showHide: 'show',
      partId: null,
    } as const;
    const t = rp.setTestFeedback(rp.setTestFeedback(test, { ...entry, identifier: 'A' }), {
      ...entry,
      identifier: 'B',
    });
    expect(rp.renameTestFeedback(t, 'A', 'B')).toBe(t);
    expect(rp.renameTestFeedback(t, 'X', 'Y')).toBe(t);
    expect(rp.renameTestFeedback(t, 'A', '1 bad')).toBe(t);
    expect(rp.renameTestFeedback(t, 'A', 'A')).toBe(t);
  });
});

describe('copyIntoTest (ADR 0046; TEST-04, TEST-07)', () => {
  const section = parseXml(
    `<qti-assessment-section xmlns="${NS}" identifier="Sec" title="Shared" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/a.xml"/>
      <qti-assessment-section identifier="Inner" title="in" visible="true">
        <qti-branch-rule target="q9"><qti-base-value base-type="boolean">true</qti-base-value></qti-branch-rule>
        <qti-assessment-item-ref identifier="q9" href="../items/b.xml"/>
      </qti-assessment-section>
    </qti-assessment-section>`,
  ).root;
  it('[TEST-04] the copy takes the identifier of the ref; colliding identifiers get a new one and branch targets follow', async () => {
    const r = rp.copyIntoTest(test, 'S_R', section, { rebaseHref: (h) => h.replace('../', '') });
    expect([...r.renamed]).toEqual([
      ['Sec', 'S_R'],
      ['q1', 'q1_2'],
    ]);
    const ids = rp.structureIdentifiers(r.test);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain('S_R');
    expect(ids).toContain('q1_2');
    const s = (function find(e: XmlElement): XmlElement | undefined {
      if (e.name === 'qti-assessment-section' && e.attributes['identifier'] === 'S_R') return e;
      for (const c of e.children)
        if (c.kind === 'element') {
          const f = find(c);
          if (f) return f;
        }
      return undefined;
    })(r.test);
    expect(
      s?.children.some((c) => c.kind === 'element' && c.name === 'qti-assessment-section-ref'),
    ).toBe(false);
    expect(wrap(r.test)).toContain('href="items/a.xml"');
    await expectValid(r.test);
  });
  it('[TEST-04] a rename updates the branch target inside the copy', () => {
    const clash = rp.copyIntoTest(rp.copyIntoTest(test, 'S_R', section).test, 'S_Z', section);
    expect(clash.test).toBeDefined();
    const withTarget = parseXml(
      wrap(test).replace(
        '</qti-test-part>',
        '<qti-assessment-section-ref identifier="S_Z" href="z.xml"/></qti-test-part>',
      ),
    ).root;
    const first = rp.copyIntoTest(withTarget, 'S_R', section).test;
    const second = rp.copyIntoTest(first, 'S_Z', section);
    expect(second.renamed.get('q9')).toBe('q9_2');
    expect(wrap(second.test)).toContain('target="q9_2"');
  });
  it('returns the test unchanged for an unknown ref or a wrong root', () => {
    expect(rp.copyIntoTest(test, 'nope', section).test).toBe(test);
    expect(rp.copyIntoTest(test, 'S_R', test).test).toBe(test);
  });
});

describe('adaptive selection (info§5.5)', () => {
  const refs = {
    engine: { identifier: 'E', href: 'engine.xml' },
    settings: { identifier: 'S', href: 'settings.xml' },
    usageData: { identifier: 'U', href: 'usage.xml' },
    metadata: { identifier: 'M', href: 'meta.xml' },
  };
  it('[info§5.5] writes the four refs in order, replaces selection and ordering, XSD-valid, reads back', async () => {
    const t = rp.setAdaptiveSelection(test, 'S_A', refs);
    expect(rp.readAdaptiveSelection(t, 'S_A')).toEqual(refs);
    const section = t.children
      .flatMap((c) => (c.kind === 'element' ? c.children : []))
      .find((c) => c.kind === 'element' && c.attributes['identifier'] === 'S_A') as XmlElement;
    expect(names(section)).toEqual([
      'qti-adaptive-selection',
      'qti-assessment-item-ref',
      'qti-assessment-item-ref',
    ]);
    await expectValid(t);
  });
  it('[info§5.5] only the engine is required; null removes it', () => {
    const t = rp.setAdaptiveSelection(test, 'S_A', { engine: refs.engine });
    expect(rp.readAdaptiveSelection(t, 'S_A')).toEqual({ engine: refs.engine });
    expect(rp.readAdaptiveSelection(rp.setAdaptiveSelection(t, 'S_A', null), 'S_A')).toBeNull();
    expect(rp.setAdaptiveSelection(test, 'P1', refs)).toBe(test);
  });
});

describe('own outcome declarations of the test (info§5.113)', () => {
  it('[info§5.113] adds after the existing declarations, keeps the order, reads defaults and limits, XSD-valid', async () => {
    let t = rp.setTestOutcome(test, {
      identifier: 'PASSED',
      cardinality: 'single',
      baseType: 'boolean',
      defaultValue: ['false'],
      interpretation: 'passed',
    });
    t = rp.setTestOutcome(t, {
      identifier: 'BONUS',
      cardinality: 'single',
      baseType: 'float',
      normalMinimum: 0,
      normalMaximum: 5,
    });
    const own = rp.readTestOutcomes(t);
    expect(own.map((o) => [o.identifier, o.managed])).toEqual([
      ['SCORE', true],
      ['PASSED', false],
      ['BONUS', false],
    ]);
    expect(own[1]).toMatchObject({
      baseType: 'boolean',
      defaultValue: ['false'],
      interpretation: 'passed',
    });
    expect(own[2]).toMatchObject({ normalMinimum: 0, normalMaximum: 5 });
    expect(names(t).slice(0, 3)).toEqual([
      'qti-outcome-declaration',
      'qti-outcome-declaration',
      'qti-outcome-declaration',
    ]);
    await expectValid(t);
  });
  it('[info§5.113] replacing keeps the place; delete after outcomeUsers', () => {
    let t = rp.setTestOutcome(test, {
      identifier: 'X',
      cardinality: 'single',
      baseType: 'integer',
    });
    t = rp.setTestOutcome(t, {
      identifier: 'X',
      cardinality: 'multiple',
      baseType: 'integer',
      defaultValue: ['1', '2'],
    });
    expect(rp.readTestOutcomes(t).map((o) => o.identifier)).toEqual(['SCORE', 'X']);
    expect(rp.readTestOutcomes(t)[1]?.defaultValue).toEqual(['1', '2']);
    const used = rp.setTestFeedback(t, {
      identifier: 'F',
      outcomeIdentifier: 'X',
      access: 'atEnd',
      showHide: 'show',
      partId: null,
    });
    expect(rp.outcomeUsers(used, 'X')).toHaveLength(1);
    expect(rp.readTestOutcomes(rp.removeTestOutcome(t, 'X')).map((o) => o.identifier)).toEqual([
      'SCORE',
    ]);
  });
});
