// @vitest-environment jsdom
import {
  createPageEditor,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { createItem, parseItem, serializeItem, type ItemDocument } from '@qti3-editor/qti-model';
import { NodeSelection } from '@tiptap/pm/state';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CONTROLS } from '../controls';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import { PageProperties } from '../PageProperties';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});

const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanup();
  for (const c of cleanups.splice(0)) c();
});

const callbacks: PageEditorCallbacks = {
  announce: () => undefined,
  status: () => undefined,
  onChange: () => undefined,
  onSelection: () => undefined,
  onPasteReport: () => undefined,
  requestDialog: () => undefined,
  requestBlockMenu: () => undefined,
  requestLeave: () => undefined,
};

function setup(kind = 'extended-text', opened?: ItemDocument) {
  const mount = document.createElement('div');
  document.body.append(mount);
  const editor: PageEditor = createPageEditor(mount, {
    item: opened ?? createItem({ identifier: 'i1', title: 'T', lang: 'en' }),
    t: editorT,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  cleanups.push(() => {
    editor.destroy();
    mount.remove();
  });
  if (!opened)
    editor.run('insert.interaction', {
      kind,
      ...(kind === 'hotspot'
        ? { src: 'images/plant.png', alt: 'A plant', width: 600, height: 380 }
        : {}),
    });
  // A short answer on an empty page leaves the cursor in a new line above it (makeFromText, H4):
  // select the question itself, as the teacher does by clicking it.
  if (opened || kind === 'text-entry') {
    let at = -1;
    editor.view.state.doc.descendants((n, pos) => {
      if (at < 0 && n.type.name.startsWith('interaction')) at = pos;
      return at < 0;
    });
    editor.view.dispatch(
      editor.view.state.tr.setSelection(NodeSelection.create(editor.view.state.doc, at)),
    );
  }
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.store.getState().newItem();
  const context = {
    ...runtime.context,
    controller: { page: { editor: () => editor } },
  } as unknown as typeof runtime.context;
  const ui = () => {
    runtime.store.getState().update(id, (d) => {
      d.page.selection = selectionInfo(editor.view.state);
    });
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    return (
      <ShellContextProvider value={context}>
        <PageProperties doc={doc} />
      </ShellContextProvider>
    );
  };
  const view = render(ui(), { wrapper: ({ children }) => wrapper({ children }) });
  const control = (name: string) => {
    const el = document.querySelector<HTMLInputElement | HTMLSelectElement>(
      `[data-control-id="${name}"]`,
    );
    if (!el) throw new Error(`no control ${name}`);
    return el;
  };
  const change = (name: string, value: string) => {
    fireEvent.change(control(name), { target: { value } });
    view.rerender(ui());
  };
  /** A number field applies on leaving it (typing 100 must not pass through 1). */
  const commit = (name: string, value: string) => {
    fireEvent.change(control(name), { target: { value } });
    fireEvent.blur(control(name));
    view.rerender(ui());
  };
  const click = (name: string) => {
    fireEvent.click(control(name));
    view.rerender(ui());
  };
  const rerender = () => {
    view.rerender(ui());
  };
  return {
    editor,
    runtime,
    rerender,
    change,
    commit,
    click,
    control,
    xml: () => serializeItem(editor.currentItem()),
  };
}

/** An item that already has a key, so that a rule can be written. */
function keyed(kind: string, baseType: string, key: string): ItemDocument {
  const body =
    kind === 'choice'
      ? '<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="ChoiceA">a</qti-simple-choice><qti-simple-choice identifier="ChoiceB">b</qti-simple-choice></qti-choice-interaction>'
      : '<p>x <qti-text-entry-interaction response-identifier="RESPONSE"/></p>';
  return parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i1" title="T" time-dependent="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="${baseType}"><qti-correct-response><qti-value>${key}</qti-value></qti-correct-response></qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
<qti-item-body>${body}</qti-item-body>
<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`);
}

const ids = (prefix: string) => Object.keys(CONTROLS).filter((k) => k.startsWith(`${prefix}.`));

describe('The scoring choice in Properties sets the XML (overige.md section 3)', () => {
  it('who scores, the highest score and the instructions for the scorer', () => {
    const t = setup();
    // A long answer is scored by a person by default.
    expect((t.control('scoring.mode') as HTMLSelectElement).value).toBe('human');
    t.change('scoring.points', '4');
    expect(t.xml()).toMatch(/external-scored="human"/);
    expect(t.xml()).toMatch(/normal-maximum="4"/);
    t.change('scoring.mode', 'externalMachine');
    expect(t.xml()).toMatch(/external-scored="externalMachine"/);
    t.change('scoring.mode', 'human');
    t.click('scoring.rubric');
    expect(t.xml()).toMatch(
      /<qti-rubric-block[^>]*use="scoring"[^>]*view="scorer"|<qti-rubric-block[^>]*view="scorer"[^>]*use="scoring"/,
    );
    t.click('scoring.rubric');
    expect(t.xml()).not.toContain('qti-rubric-block');
  });

  it('a long answer cannot be scored automatically and says why, but an opened rule stays', () => {
    const auto = (t: ReturnType<typeof setup>) =>
      [...(t.control('scoring.mode') as HTMLSelectElement).options].find((o) => o.value === 'auto');
    const why = 'A long answer has no fixed correct answer to check.';
    const t = setup();
    expect(auto(t)?.disabled).toBe(true);
    expect(document.body.textContent).toContain(why);
    cleanup();
    const opened = parseItem(
      serializeItem(keyed('text-entry', 'string', 'Paris'))
        .replace('<p>x ', '')
        .replace(
          /<qti-text-entry-interaction[^>]*>(<\/qti-text-entry-interaction>)?<\/p>/,
          '<qti-extended-text-interaction response-identifier="RESPONSE"/>',
        ),
    );
    const o = setup('extended-text', opened);
    expect((o.control('scoring.mode') as HTMLSelectElement).value).toBe('auto');
    expect(document.body.textContent.split(why)).toHaveLength(2);
    o.change('scoring.autoPoints', '2');
    expect(o.xml()).toContain('<qti-value>Paris</qti-value>');
    expect(o.xml()).toMatch(/<qti-base-value base-type="float">2</);
  });

  it('"Stored in" names the QTI variable only with Show QTI names (woordenlijst rule 3)', () => {
    const t = setup();
    const hint = () =>
      [...document.querySelectorAll('.qe-hint')].map((p) => p.textContent).join(' | ');
    expect(hint()).toContain('The score of the item adds up');
    expect(hint()).not.toContain('SCORE');
    expect(hint()).not.toContain('Stored in');
    act(() => {
      t.runtime.store.getState().set({ showQtiNames: true });
    });
    t.rerender();
    expect(hint()).toContain('Stored in: SCORE.');
  });

  it('a slider that counts a range writes the range rule', () => {
    const t = setup('slider');
    t.commit('slider.correct', '50');
    t.change('slider.counts', 'range');
    expect(t.xml()).toContain('<qti-gte>');
    expect(t.xml()).toContain('<qti-lte>');
    t.change('scoring.mode', 'none');
    expect(t.xml()).not.toContain('<qti-gte>');
  });

  it.each(['choice', 'text-entry', 'gap-match', 'hotspot'])(
    'the 3a and 3b kind %s has the scoring choice too',
    (kind) => {
      const t = setup(kind);
      expect((t.control('scoring.mode') as HTMLSelectElement).value).toBe('auto');
      t.change('scoring.mode', 'human');
      expect(t.xml()).toMatch(/external-scored="human"/);
      t.change('scoring.mode', 'none');
      expect(t.xml()).not.toMatch(/external-scored/);
    },
  );

  it('points and margin of an automatically scored number write the rule (ADR 0029 section 2)', () => {
    const t = setup('text-entry', keyed('text-entry', 'float', '12.5'));
    t.change('scoring.autoPoints', '3');
    expect(t.xml()).toMatch(/<qti-base-value base-type="float">3</);
    expect(t.xml()).toContain('<qti-equal-rounded');
    t.change('scoring.margin.mode', 'relative');
    t.change('scoring.margin.tolerance', '5');
    expect(t.xml()).toContain('<qti-equal tolerance="5" tolerance-mode="relative">');
    t.click('scoring.margin.upper');
    expect(t.xml()).toContain('include-upper-bound="false"');
    t.change('scoring.margin.mode', 'none');
    expect(t.xml()).not.toContain('tolerance-mode');
    expect(t.xml()).toContain('<qti-equal-rounded');
  });

  it('a choice question has points but no margin', () => {
    const t = setup('choice', keyed('choice', 'identifier', 'ChoiceA'));
    t.change('scoring.autoPoints', '2');
    expect(t.xml()).toMatch(/<qti-base-value base-type="float">2</);
    expect(document.querySelector('[data-control-id="scoring.margin.mode"]')).toBeNull();
  });

  it('a choice question offers points per answer; with them its own points field goes (scoring.md section 3)', () => {
    const t = setup('choice', keyed('choice', 'identifier', 'ChoiceA'));
    expect(t.control('scoring.perAnswer').textContent).toBe('Points per answer…');
    expect(t.control('scoring.autoPoints')).toBeDefined();
    const mapped = parseItem(
      serializeItem(keyed('choice', 'identifier', 'ChoiceA')).replace(
        '</qti-correct-response>',
        '</qti-correct-response><qti-mapping default-value="0"><qti-map-entry map-key="ChoiceA" mapped-value="2"/></qti-mapping>',
      ),
    );
    cleanup();
    const m = setup('choice', mapped);
    expect(m.control('scoring.perAnswer')).toBeDefined();
    expect(document.body.textContent).toContain('Each answer has its own points.');
    expect(document.querySelector('[data-control-id="scoring.autoPoints"]')).toBeNull();
  });

  it('a text entry has no points per answer here (its accepted answers have them)', () => {
    setup('text-entry', keyed('text-entry', 'string', 'Paris'));
    expect(document.querySelector('[data-control-id="scoring.perAnswer"]')).toBeNull();
  });

  it('has a control id for every control', () => {
    const t = setup();
    // Rubric, points and margin only show for the modes they belong to; points per answer only for
    // a question with answers to pick (tested below).
    for (const id of ids('scoring'))
      if (!/^scoring\.(rubric|autoPoints|margin|perAnswer)/.test(id))
        expect(document.querySelector(`[data-control-id="${id}"]`), id).not.toBeNull();
    expect(t.editor).toBeDefined();
  });
});
