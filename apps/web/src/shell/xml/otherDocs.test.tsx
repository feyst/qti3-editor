// @vitest-environment jsdom
/* eslint-disable @typescript-eslint/no-non-null-assertion */
// XML of a shared text, a test and a section (ADR 0059, addendum 2026-12-25): the same check against
// the XSD as for a question (info§4.3, info§7), and Apply is one undo step.
import '../editorTexts';
import { act, cleanup, render } from '@testing-library/react';
import { testOutline } from '@qti3-editor/editor';
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { cp, parseItem, parseStimulus, prettyXml, validation } from '@qti3-editor/qti-model';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { bindShellCommands } from '../bindCommands';
import { flowPlane } from '../flowPlane';
import { SharedTextView } from '../shared/SharedTextView';
import { useTestStore } from '../test/state';
import { createTestRuntime } from '../testing';
import { activeXmlEditor, revealInXml } from './active';
import { EditXmlDialog } from './EditXmlDialog';
import { XmlView } from './XmlView';
import { xmlSourceOf, xmlTargetOfTest } from './source';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});

afterEach(cleanup);

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const STIMULUS = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="s1" title="Rivers" xml:lang="en">
  <qti-stimulus-body><p>Old text</p></qti-stimulus-body>
</qti-assessment-stimulus>
`;

async function openSharedText() {
  const made = createTestRuntime();
  const { runtime, controller } = made;
  const p = cp.createPackage({ identifier: 'PKG' });
  cp.addItem(
    p,
    parseItem(
      `<qti-assessment-item xmlns="${NS}" identifier="q" title="Q" adaptive="false" time-dependent="false"><qti-item-body><p>Q</p></qti-item-body></qti-assessment-item>`,
    ),
    { path: 'items/q.xml' },
  );
  cp.addStimulus(p, parseStimulus(STIMULUS), { path: 'stimuli/rivers.xml' });
  cp.finalizePackage(p);
  controller.disk.set('/D/p.zip', zipPackage(createPackageData(cp.toPackageData(p).data.files)));
  controller.nextPick('/D/p.zip');
  await runtime.controller.openPackage('file');
  runtime.controller.openItem({
    id: 'stimuli/rivers.xml',
    title: 'Rivers',
    folder: '',
    draft: false,
    kind: 'stimulus',
  });
  const doc = runtime.store.getState().docs.find((d) => d.view === 'sharedText');
  if (!doc) throw new Error('no shared text tab');
  render(<SharedTextView doc={doc} />, { wrapper: made.wrapper });
  return { ...made, docId: doc.id };
}

const apply = (
  runtime: ReturnType<typeof createTestRuntime>['runtime'],
  docId: string,
  edit: (xml: string) => string,
) => {
  const source = xmlSourceOf(runtime.controller, runtime.store, docId);
  const current = source?.current();
  if (!source || !current) throw new Error('no XML source');
  const result = validation.checkXmlEdit(current, edit(prettyXml(current)));
  if (result.canApply && !result.unchanged && result.doc) {
    const next = result.doc;
    act(() => {
      source.replace(next);
    });
  }
  return result;
};

const step = (runtime: ReturnType<typeof createTestRuntime>['runtime'], id: 'undo' | 'redo') => {
  act(() => {
    runtime.controller.undoRedo(id);
  });
};

describe('[info§4.3] XML of a shared text', () => {
  const file = (runtime: ReturnType<typeof createTestRuntime>['runtime']) =>
    cp.bytesToText(
      runtime.controller.packageData()?.files.find((f) => f.path === 'stimuli/rivers.xml')?.bytes ??
        new Uint8Array(),
    );

  it('applies text and title as one undo step', async () => {
    const { runtime, docId } = await openSharedText();
    apply(runtime, docId, (xml) =>
      xml.replace('Old text', 'New text').replace('title="Rivers"', 'title="Lakes"'),
    );
    expect(file(runtime)).toContain('New text');
    expect(file(runtime)).toContain('title="Lakes"');
    expect(flowPlane.current()?.editor.view.dom.textContent).toContain('New text');
    step(runtime, 'undo');
    expect(file(runtime)).toContain('Old text');
    expect(file(runtime)).toContain('title="Rivers"');
    step(runtime, 'redo');
    expect(file(runtime)).toContain('New text');
    expect(file(runtime)).toContain('title="Lakes"');
  });

  it('blocks XML the XSD does not allow', async () => {
    const { runtime, docId } = await openSharedText();
    const result = apply(runtime, docId, (xml) => xml.replace('<p>', '<bogus/><p>'));
    expect(result.canApply).toBe(false);
    expect(file(runtime)).not.toContain('<bogus');
  });
});

describe('[info§7] XML of a test and a section', () => {
  const written = (docId: string) =>
    testOutline.writeTestDocument(useTestStore.getState().docs[docId]!.doc);

  it('applies a test as one undo step and blocks invalid XML', () => {
    const { runtime } = createTestRuntime();
    const docId = runtime.controller.newTest();
    const before = written(docId);
    expect(
      apply(runtime, docId, (x) => x.replace('<qti-test-part', '<qti-bogus/><qti-test-part'))
        .canApply,
    ).toBe(false);
    apply(runtime, docId, (xml) => xml.replace(/title="[^"]*"/, 'title="Changed"'));
    expect(written(docId)).toContain('title="Changed"');
    expect(runtime.store.getState().docs.find((d) => d.id === docId)?.attrs.title).toBe('Changed');
    step(runtime, 'undo');
    expect(written(docId)).toBe(before);
  });

  it('puts the XML of one section back in its place', () => {
    const { runtime } = createTestRuntime();
    const docId = runtime.controller.newTest();
    const state = useTestStore.getState().docs[docId]!;
    const row = testOutline
      .outlineRows(state.doc, { show: 'all', collapsed: new Set() })
      .find((r) => r.kind === 'section');
    useTestStore.getState().patch(docId, { selected: row!.key });
    const target = xmlTargetOfTest(docId);
    expect(target?.steps.at(-1)?.name).toBe('qti-assessment-section');
    const source = xmlSourceOf(runtime.controller, runtime.store, docId)!;
    const current = source.current()!;
    const section = testOutline.elementAt(state.doc, row!.path)!;
    const xml = `<qti-assessment-section identifier="${String(section.attributes['identifier'])}" title="Part A" visible="true"/>`;
    const result = validation.checkXmlEdit(current, xml, { target: target! });
    expect(result.canApply).toBe(true);
    act(() => {
      source.replace(result.doc!);
    });
    expect(written(docId)).toContain('title="Part A"');
    step(runtime, 'undo');
    expect(written(docId)).not.toContain('title="Part A"');
  });

  it('a section file is edited as its section, not as the wrapper of the editor', () => {
    const { runtime } = createTestRuntime();
    const docId = runtime.controller.newTest();
    const doc = testOutline.readSectionFileDocument(
      `<qti-assessment-section xmlns="${NS}" identifier="sec" title="Alone" visible="true"/>`,
      (t) => t,
    );
    useTestStore.getState().open(docId, doc, 'sections/sec.xml');
    const source = xmlSourceOf(runtime.controller, runtime.store, docId)!;
    expect(source.current()?.root.name).toBe('qti-assessment-section');
    apply(runtime, docId, (x) => x.replace('title="Alone"', 'title="Together"'));
    const next = useTestStore.getState().docs[docId]!.doc;
    expect(testOutline.isSectionFileDocument(next)).toBe(true);
    expect(testOutline.sectionFileXml(next)).toContain('title="Together"');
  });
});

describe('[ADR 0059] Edit XML on other documents', () => {
  const bind = ({ runtime }: { runtime: ReturnType<typeof createTestRuntime>['runtime'] }) =>
    bindShellCommands(
      {
        store: runtime.store,
        platform: runtime.context.platform,
        env: runtime.env,
        services: runtime.services,
        menubar: { current: null },
        searchBox: { current: null },
      },
      runtime.controller,
    );

  const dialog = (runtime: ReturnType<typeof createTestRuntime>['runtime']) =>
    runtime.store.getState().dialog;

  it('is offered on a test, for the selected row, and View › XML for the whole test', () => {
    const made = createTestRuntime();
    const { runtime } = made;
    const unbind = bind(made);
    const docId = runtime.controller.newTest();
    const row = testOutline
      .outlineRows(useTestStore.getState().docs[docId]!.doc, { show: 'all', collapsed: new Set() })
      .find((r) => r.kind === 'section');
    useTestStore.getState().patch(docId, { selected: row!.key });
    act(() => {
      void runtime.services.commands.execute('edit.xml');
    });
    expect(dialog(runtime)).toMatchObject({ kind: 'editXml', docId });
    expect((dialog(runtime) as { path?: unknown }).path).toBeDefined();
    act(() => {
      runtime.store.getState().setDialog(null);
      void runtime.services.commands.execute('view.xml');
    });
    expect(dialog(runtime)).toEqual({ kind: 'editXml', docId });
    unbind();
  });

  it('is offered on a shared text', async () => {
    const made = await openSharedText();
    const { runtime, docId } = made;
    const unbind = bind(made);
    for (const command of ['edit.xml', 'view.xml']) {
      act(() => {
        runtime.store.getState().setDialog(null);
        void runtime.services.commands.execute(command);
      });
      expect(dialog(runtime)).toEqual({ kind: 'editXml', docId });
    }
    unbind();
  });
});

describe('[ADR 0059] Show in XML view selects the place of the problem', () => {
  it('under StrictMode, where the view is mounted twice (React development)', () => {
    const made = createTestRuntime();
    const { runtime } = made;
    const docId = runtime.controller.newItem({ insert: 'insert.shortAnswer' });
    // A page gives the item its XML.
    const host = document.body.appendChild(document.createElement('div'));
    runtime.controller.page.mount(docId, host);
    const current = xmlSourceOf(runtime.controller, runtime.store, docId)!.current()!;
    const problem = validation.validate(current)[0]!;
    expect(problem).toBeDefined();
    revealInXml(docId, problem);
    const doc = runtime.store.getState().docs.find((d) => d.id === docId)!;
    render(<XmlView doc={doc} />, { wrapper: made.wrapper, reactStrictMode: true });
    const { from, to } = activeXmlEditor()!.selection();
    expect(to).toBeGreaterThan(from);
  });

  it('of a test, in the XML dialog', () => {
    const made = createTestRuntime();
    const { runtime } = made;
    const docId = runtime.controller.newTest();
    const current = xmlSourceOf(runtime.controller, runtime.store, docId)!.current()!;
    const found = validation.checkXmlEdit(current, prettyXml(current)).problems[0]!.problem!;
    act(() => {
      runtime.controller.showInXml(found);
    });
    expect(runtime.store.getState().dialog).toEqual({ kind: 'editXml', docId });
    render(<EditXmlDialog docId={docId} />, { wrapper: made.wrapper });
    const { from, to } = activeXmlEditor()!.selection();
    expect(to).toBeGreaterThan(from);
  });
});
