// @vitest-environment jsdom
// Flow content without questions (ADR 0046 supplement 2026-12-05, ADR 0050): the page edits the
// text of instructions (qti-rubric-block), test feedback (qti-test-feedback) and a shared text
// (qti-stimulus-body). Spec: info§4.12 qti-rubric-block (TestRubricBlockContentBodyDType, MUST NOT
// nest), info§4.9 qti-test-feedback (TestFeedbackFlowContentBodyDType), info§4.3
// qti-assessment-stimulus (StimulusBodyDType: block-level HTML, MathML, audio, video, xi:include).
// Every written body is checked against the ASI 3.0.1 XSD in its place.
import { parseItem, serializeXml, type XmlNode } from '@qti3-editor/qti-model';
import { Fragment } from '@tiptap/pm/model';
import { TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';
import { FLOW_REASON, type FlowUse } from '../../src/page/flowUse';
import { editAttribute } from '../../src/page/sharedAttributes';
import { schema } from '../../src/page/schema';
import { createPageEditor } from '../../src/view/createPageEditor';
import { filterForFlow } from '../../src/view/pastePlugin';
import { flowItem, flowNodes } from '../../src/view/flowItem';
import type { PageEditorCallbacks } from '../../src/view/types';
import { validateXsd } from '../helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const t = (key: string) => key;

const nodesOf = (xml: string): XmlNode[] =>
  flowNodes(
    parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i" title="i" adaptive="false" time-dependent="false"><qti-item-body>${xml}</qti-item-body></qti-assessment-item>`),
  );
const xmlOf = (nodes: readonly XmlNode[]): string =>
  nodes
    .map((n) =>
      n.kind === 'element'
        ? serializeXml(
            { declaration: null, prologue: [], epilogue: [], root: n },
            { declaration: false },
          ).trim()
        : n.kind === 'text'
          ? n.value
          : '',
    )
    .join('');

const mounts: HTMLElement[] = [];
afterEach(() => {
  mounts.splice(0).forEach((m) => {
    m.remove();
  });
});

function flowPage(use: FlowUse, xml: string, outcomes: readonly string[] = []) {
  const status: string[] = [];
  const announced: string[] = [];
  const callbacks: PageEditorCallbacks = {
    announce: (x) => announced.push(x),
    status: (x) => status.push(x),
    onChange: () => undefined,
    onSelection: () => undefined,
    onPasteReport: () => undefined,
    requestDialog: () => undefined,
    requestBlockMenu: () => undefined,
    requestLeave: () => undefined,
  };
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  mounts.push(mount);
  const page = createPageEditor(mount, {
    item: flowItem(nodesOf(xml)),
    t,
    itemLanguage: 'en',
    callbacks,
    label: 'Text',
    describedBy: 'help',
    use,
    outcomes,
  });
  return { page, status, announced };
}

const WRAP: Record<FlowUse, (body: string) => string> = {
  testRubric: (body) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="t" title="T">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="A" visible="true">
      <qti-rubric-block view="candidate" use="instructions"><qti-content-body>${body}</qti-content-body></qti-rubric-block>
      <qti-assessment-item-ref identifier="q1" href="q1.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`,
  testFeedback: (body) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="t" title="T">
  <qti-outcome-declaration identifier="FB" cardinality="single" base-type="identifier"/>
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="q1.xml"/>
    </qti-assessment-section>
  </qti-test-part>
  <qti-test-feedback access="atEnd" outcome-identifier="FB" show-hide="show" identifier="done"><qti-content-body>${body}</qti-content-body></qti-test-feedback>
</qti-assessment-test>`,
  modalFeedback: (body) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i" title="I" time-dependent="false" adaptive="false">
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>
  <qti-item-body><p>Q</p></qti-item-body>
  <qti-modal-feedback outcome-identifier="FEEDBACK" show-hide="show" identifier="done"><qti-content-body>${body}</qti-content-body></qti-modal-feedback>
</qti-assessment-item>`,
  stimulus: (body) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="s" title="S"><qti-stimulus-body>${body}</qti-stimulus-body></qti-assessment-stimulus>`,
};

const valid = async (use: FlowUse, nodes: readonly XmlNode[]) => {
  const r = (await validateXsd({ x: WRAP[use](xmlOf(nodes)) }))['x'];
  return r?.valid === true ? [] : (r?.errors ?? ['no result']);
};

/** Types words at the end of the document, then makes the first block a level 2 heading. */
function edit(page: ReturnType<typeof flowPage>['page']) {
  const { state } = page.view;
  const end = state.doc.content.size - 1;
  page.view.dispatch(
    state.tr.setSelection(TextSelection.near(state.doc.resolve(end), -1)).insertText(' More.'),
  );
}

const SOURCE: Record<FlowUse, string> = {
  testRubric:
    '<p>Read <strong>all</strong> questions first.</p><ul><li>Use a pen</li><li>No phones</li></ul>',
  testFeedback: '<h2>Well done</h2><p>You finished the test.</p>',
  modalFeedback: '<p><strong>Well</strong> done.</p><ul><li>One</li></ul>',
  stimulus:
    '<h2>Bees</h2>This loose text becomes a paragraph.<p>Bees make <em>honey</em>.</p><audio src="media/bee.mp3"/>',
};

describe.each(['testRubric', 'testFeedback', 'stimulus', 'modalFeedback'] as const)(
  'flow page for %s',
  (use) => {
    it('[asi-3.0.1] gives the nodes back, edited, and the body is XSD-valid in its place', async () => {
      const { page } = flowPage(use, SOURCE[use]);
      expect(await valid(use, page.currentFlow())).toEqual([]);
      edit(page);
      const nodes = page.currentFlow();
      expect(xmlOf(nodes)).toContain('More.');
      expect(await valid(use, nodes)).toEqual([]);
    });

    it.each([
      ['insert.choice', undefined],
      ['insert.interaction', { kind: 'text-entry' }],
      ['insert.interaction', { kind: 'gap-match' }],
      ['insert.feedbackBlock', undefined],
      ['insert.rubricBlock', undefined],
      ['make.dropdown', undefined],
    ] as const)('refuses %s with the one sentence of the use', (id, args) => {
      const { page, status } = flowPage(use, SOURCE[use]);
      const before = xmlOf(page.currentFlow());
      const can = page.can(id, args);
      expect(can).toMatchObject({ ok: false, reasonKey: FLOW_REASON[use] });
      const ran = page.run(id, args);
      expect(ran).toMatchObject({ ok: false, reasonKey: FLOW_REASON[use] });
      expect(status).toContain(FLOW_REASON[use]);
      expect(xmlOf(page.currentFlow())).toBe(before);
    });

    it('still inserts a formula', () => {
      const { page } = flowPage(use, SOURCE[use]);
      expect(page.can('insert.formula')).toEqual({ ok: true });
      expect(page.can('insert.image')).toEqual({ ok: true });
    });

    it('leaves out of a paste what the use cannot hold, with the same sentence', () => {
      const { schema: s } = { schema };
      const feedback = s.nodes['feedback_block']?.createAndFill();
      const paragraph = s.nodes['paragraph']?.create(null, s.text('Kept'));
      if (!feedback || !paragraph) throw new Error('schema');
      const refused = new Set<string>();
      const out = filterForFlow(Fragment.from([paragraph, feedback]), use, refused);
      expect([...refused]).toEqual([FLOW_REASON[use]]);
      expect(out.childCount).toBe(1);
      expect(out.firstChild?.textContent).toBe('Kept');
    });
  },
);

describe('an item page is unchanged', () => {
  it('does not refuse questions', () => {
    const status: string[] = [];
    const mount = document.createElement('div');
    document.body.appendChild(mount);
    mounts.push(mount);
    const page = createPageEditor(mount, {
      item: flowItem(nodesOf('<p>x</p>')),
      t,
      itemLanguage: 'en',
      callbacks: {
        announce: () => undefined,
        status: (x) => status.push(x),
        onChange: () => undefined,
        onSelection: () => undefined,
        onPasteReport: () => undefined,
        requestDialog: () => undefined,
        requestBlockMenu: () => undefined,
        requestLeave: () => undefined,
      },
      label: 'Item',
      describedBy: 'help',
    });
    expect(page.use).toBeNull();
    expect(page.can('insert.feedbackBlock').ok).toBe(true);
  });
});

describe('a shared text (StimulusBodyDType)', () => {
  it('writes loose text as a paragraph, because the body is not mixed content', () => {
    const { page } = flowPage('stimulus', SOURCE.stimulus);
    expect(xmlOf(page.currentFlow())).toContain('<p xmlns');
    expect(xmlOf(page.currentFlow())).toContain('This loose text becomes a paragraph.</p>');
  });

  it('writes an empty shared text as one empty paragraph (the body needs one block)', async () => {
    const { page } = flowPage('stimulus', '');
    expect(await valid('stimulus', page.currentFlow())).toEqual([]);
  });

  it('writes a details block at the top level inside a div (StimulusBodyDType has no details)', async () => {
    const { page } = flowPage(
      'stimulus',
      '<details><summary>More</summary><p>Hidden</p></details><p>Text</p>',
    );
    const nodes = page.currentFlow();
    expect(xmlOf(nodes)).toMatch(/^<div[^>]*><details/);
    expect(await valid('stimulus', nodes)).toEqual([]);
  });

  it('puts a pasted details block inside a div instead of refusing it', async () => {
    const { page, status } = flowPage('stimulus', SOURCE.stimulus);
    const event = {
      clipboardData: {
        getData: (type: string) =>
          type === 'text/html' ? '<details><summary>More</summary><p>Hidden</p></details>' : '',
      },
      preventDefault: () => undefined,
    } as unknown as ClipboardEvent;
    expect(page.view.someProp('handlePaste', (f) => f(page.view, event, null as never))).toBe(true);
    expect(status).toEqual([]);
    const nodes = page.currentFlow();
    expect(xmlOf(nodes)).toContain('Hidden');
    expect(await valid('stimulus', nodes)).toEqual([]);
  });

  it.each(['testRubric', 'testFeedback', 'stimulus'] as const)(
    'says the sentence when copied feedback or a question is pasted in %s, and keeps the text next to it',
    (use) => {
      const { page, status } = flowPage(use, SOURCE[use]);
      const event = {
        clipboardData: {
          getData: (type: string) =>
            type === 'text/html'
              ? '<p>Kept words</p><div class="qe-feedback"><p>Gone</p></div><div class="qe-atom qe-interaction"></div>'
              : '',
        },
        preventDefault: () => undefined,
      } as unknown as ClipboardEvent;
      expect(page.view.someProp('handlePaste', (f) => f(page.view, event, null as never))).toBe(
        true,
      );
      expect(status).toEqual([FLOW_REASON[use]]);
      const text = xmlOf(page.currentFlow());
      expect(text).toContain('Kept words');
      expect(text).not.toContain('Gone');
    },
  );
});

describe('a details block outside a shared text', () => {
  it('is allowed in test feedback and in a rubric', () => {
    const details = schema.nodes['details']?.createAndFill();
    if (!details) throw new Error('schema');
    for (const use of ['testFeedback', 'testRubric'] as const) {
      const refused = new Set<string>();
      expect(filterForFlow(Fragment.from(details), use, refused).childCount).toBe(1);
      expect(refused.size).toBe(0);
    }
  });
});

describe('a printed variable in the text of a test (impl§4.8.4, info§5.161)', () => {
  const OUTCOMES = ['SCORE_TOTAL', 'FB'];

  it.each(['testRubric', 'testFeedback'] as const)(
    'is inserted in %s from the outcomes of the test and written inside a <p>, XSD-valid',
    async (use) => {
      // loose text is an implicit paragraph: with a printed variable it must be written as <p>
      const { page } = flowPage(use, 'Your score is ', OUTCOMES);
      expect(page.outcomes).toEqual(OUTCOMES);
      expect(page.can('insert.printedVariable')).toEqual({ ok: true });
      const end = page.view.state.doc.content.size - 1;
      page.view.dispatch(
        page.view.state.tr.setSelection(TextSelection.near(page.view.state.doc.resolve(end), -1)),
      );
      expect(page.run('insert.printedVariable', { identifier: 'SCORE_TOTAL' })).toEqual({
        ok: true,
      });
      const nodes = page.currentFlow();
      expect(xmlOf(nodes)).toMatch(
        /^<p[^>]*>Your score is <qti-printed-variable[^>]*identifier="SCORE_TOTAL"/,
      );
      expect(await valid(use, nodes)).toEqual([]);
    },
  );

  it('refuses an outcome the test does not have, and a stimulus has no variables', () => {
    const rubric = flowPage('testRubric', '<p>x</p>', OUTCOMES);
    expect(rubric.page.run('insert.printedVariable', { identifier: 'NOPE' })).toMatchObject({
      ok: false,
      reasonKey: 'editor.page.insert.reason.printedNoOutcome',
    });
    expect(rubric.status).toContain('editor.page.insert.reason.printedNoOutcome');
    expect(flowPage('testFeedback', '<p>x</p>').page.can('insert.printedVariable').ok).toBe(false);
    expect(
      flowPage('stimulus', '<p>x</p>', OUTCOMES).page.can('insert.printedVariable'),
    ).toMatchObject({
      ok: false,
      reasonKey: 'editor.page.insert.reason.printedNotHere',
    });
  });

  it('is kept in a paste in a test and left out of a paste in a shared text', () => {
    const xml = nodesOf('<qti-printed-variable identifier="SCORE_TOTAL"/>')[0];
    const printed = schema.nodes['printed_variable']?.create({ xml });
    const p = schema.nodes['paragraph']?.create(null, printed ? [printed] : []);
    if (!p) throw new Error('schema');
    const refused = new Set<string>();
    expect(filterForFlow(Fragment.from(p), 'testRubric', refused).firstChild?.childCount).toBe(1);
    expect(refused.size).toBe(0);
    filterForFlow(Fragment.from(p), 'stimulus', refused);
    expect([...refused]).toEqual([FLOW_REASON.stimulus]);
  });
});

describe('opaque question elements (info§5.157, info§5.160, info§5.137)', () => {
  it.each(['testRubric', 'testFeedback', 'stimulus'] as const)(
    'a copied qti-custom-interaction is left out of a paste in %s, other foreign elements stay',
    (use) => {
      const el = (name: string) => nodesOf(`<${name}/>`)[0];
      const custom = schema.nodes['opaque_block']?.create({ xml: el('qti-custom-interaction') });
      const other = schema.nodes['opaque_block']?.create({ xml: el('qti-stylesheet') });
      if (!custom || !other) throw new Error('schema');
      const refused = new Set<string>();
      const out = filterForFlow(Fragment.from([custom, other]), use, refused);
      expect([...refused]).toEqual([FLOW_REASON[use]]);
      expect(out.childCount).toBe(1);
    },
  );
});

describe('a printed variable keeps the shared attributes the author sets (info§7.30.1 id, info§7.30.2 class, info§7.30.4 label, info§7.30.8 xml:base)', () => {
  it.each(['testRubric', 'testFeedback'] as const)(
    'Properties › Attributes on the printed value in %s: written inside a <p>, XSD-valid',
    async (use) => {
      const { page } = flowPage(use, 'Your score is ', ['SCORE_TOTAL']);
      const end = page.view.state.doc.content.size - 1;
      page.view.dispatch(
        page.view.state.tr.setSelection(TextSelection.near(page.view.state.doc.resolve(end), -1)),
      );
      expect(page.run('insert.printedVariable', { identifier: 'SCORE_TOTAL' })).toEqual({
        ok: true,
      });
      const values: Record<string, string> = {
        id: 'total-1',
        class: 'qti-bold',
        label: 'Total score',
        'xml:base': 'https://example.org/base/',
      };
      for (const [name, value] of Object.entries(values)) {
        let at = -1;
        page.view.state.doc.descendants((n, pos) => {
          if (n.type.name === 'printed_variable') at = pos;
          return true;
        });
        const node = page.view.state.doc.nodeAt(at);
        if (!node) throw new Error('no printed variable');
        const edit = editAttribute(node, name, value);
        if (!edit.ok) throw new Error(`${name}: ${edit.error}`);
        page.view.dispatch(
          page.view.state.tr.setNodeMarkup(at, undefined, { ...node.attrs, ...edit.patch }),
        );
      }
      const nodes = page.currentFlow();
      const xml = xmlOf(nodes);
      expect(xml).toMatch(/<qti-printed-variable[^>]*id="total-1"/);
      expect(xml).toMatch(/<qti-printed-variable[^>]*class="qti-bold"/);
      expect(xml).toMatch(/<qti-printed-variable[^>]*label="Total score"/);
      expect(xml).toMatch(/<qti-printed-variable[^>]*xml:base="https:\/\/example.org\/base\/"/);
      expect(await valid(use, nodes)).toEqual([]);
    },
  );
});
