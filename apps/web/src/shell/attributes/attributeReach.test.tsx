// @vitest-environment jsdom
import {
  createPageEditor,
  graphic,
  selectionInfo,
  testOutline,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { parseItem, parseXml, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { undo } from '@tiptap/pm/history';
import { NodeSelection, TextSelection, type Selection } from '@tiptap/pm/state';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ShellContextProvider } from '../context';
import { CONTROLS } from '../controls';
import { editorT } from '../editorTexts';
import { PageAccessibility, PageProperties } from '../PageProperties';
import { activeDoc } from '../store';
import { InstructionsProperties } from '../test/InstructionsProperties';
import { useTestStore } from '../test/state';
import { createTestRuntime } from '../testing';
import { stubLayout } from '../testingPage';
import { XmlAttributes } from './SharedAttributes';

/**
 * Which elements the shared attributes can really be set on (ADR 0008, addition 2026-12-26). The matrix
 * covers an inherited attribute with one control for all elements; that only holds for an element an
 * author can reach. This test walks through sample items as an author does: every object, the caret in
 * every kind of text, and every entry of "Set attributes of". For each it writes an `id` through the
 * control, looks in the saved XML which element got it, and notes the attributes that had a control.
 * `spec/coverage/reach.json` lists the elements with a control for all of theirs; the coverage report
 * counts a shared coverage only for those. After a change: `UPDATE_REACH=1 pnpm exec vitest run attributeReach`.
 */
const COVERAGE = resolve(process.cwd(), '../../spec/coverage');
const REACH = resolve(COVERAGE, 'reach.json');
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const response = (id: string, cardinality = 'single', type = 'identifier') =>
  `<qti-response-declaration identifier="${id}" cardinality="${cardinality}" base-type="${type}"/>`;
const wrap = (body: string, declarations = '') =>
  `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" adaptive="false" time-dependent="false" xml:lang="en">${declarations}
<qti-item-body>${body}</qti-item-body></qti-assessment-item>`;

const IMG = '<img src="a.png" alt="A" width="100" height="100"/>';
const RECT = 'shape="rect" coords="0,0,50,50"';
const MARKS =
  'strong em b i sub sup code kbd samp tt var cite dfn abbr acronym q small big span bdi label';

const SAMPLES: Record<string, string> = {
  text: wrap(
    MARKS.split(' ')
      .map((m) => `<p>x <${m}>w${m}</${m}> y</p>`)
      .join('') +
      '<p><a href="https://example.org/">link</a> <bdo dir="rtl">bdo</bdo></p><p>one<br/>two</p>' +
      `<p>x ${IMG} <picture><source srcset="b.png"/><img src="a.png" alt="A"/></picture></p>` +
      '<p>x <ruby><rb>b</rb><rp>(</rp><rt>t</rt><rp>)</rp><rtc>c</rtc></ruby></p>',
  ),
  blocks: wrap(
    [1, 2, 3, 4, 5, 6].map((n) => `<h${String(n)}>h</h${String(n)}>`).join('') +
      '<pre>pre</pre><address>ad</address><blockquote><p>q</p></blockquote><div><p>d</p></div>' +
      '<ul><li><p>li</p></li></ul><ol><li><p>li</p></li></ol><dl><dt>dt</dt><dd>dd</dd></dl>' +
      ['article', 'aside', 'footer', 'header', 'nav', 'section']
        .map((s) => `<${s}><p>${s}</p></${s}>`)
        .join('') +
      '<figure><img src="a.png" alt="A"/><figcaption>fc</figcaption></figure>' +
      '<div><details><summary>sm</summary><p>d</p></details></div><hr/>' +
      '<table><caption>cap</caption><thead><tr><th>th</th></tr></thead><tbody><tr><td>td</td></tr></tbody><tfoot><tr><td>tf</td></tr></tfoot></table>' +
      '<audio src="a.mp3"/><video src="v.mp4"/><p>o <object data="x.svg" type="image/svg+xml"/></p>',
  ),
  conditions: wrap(
    `<qti-rubric-block use="instructions" view="candidate"><qti-content-body><p>rub</p></qti-content-body></qti-rubric-block>
<qti-feedback-block outcome-identifier="F" identifier="a" show-hide="show"><qti-content-body><p>fb</p></qti-content-body></qti-feedback-block>
<p>x <qti-feedback-inline outcome-identifier="F" identifier="a" show-hide="show">fi</qti-feedback-inline> <qti-template-inline template-identifier="T" identifier="a" show-hide="show">ti</qti-template-inline></p>
<qti-template-block template-identifier="T" identifier="a" show-hide="show"><qti-content-body><p>tb</p></qti-content-body></qti-template-block>`,
    '<qti-outcome-declaration identifier="F" cardinality="single" base-type="identifier"/><qti-template-declaration identifier="T" cardinality="single" base-type="identifier"/>',
  ),
  choices: wrap(
    `<qti-choice-interaction response-identifier="R1" max-choices="1"><qti-prompt>Q?</qti-prompt><qti-simple-choice identifier="A">aa</qti-simple-choice></qti-choice-interaction>
<qti-order-interaction response-identifier="R2"><qti-simple-choice identifier="A">aa</qti-simple-choice></qti-order-interaction>
<qti-associate-interaction response-identifier="R3" max-associations="1"><qti-simple-associable-choice identifier="A" match-max="1">sa</qti-simple-associable-choice></qti-associate-interaction>
<qti-match-interaction response-identifier="R4" max-associations="1"><qti-simple-match-set><qti-simple-associable-choice identifier="A" match-max="1">sa</qti-simple-associable-choice></qti-simple-match-set><qti-simple-match-set><qti-simple-associable-choice identifier="B" match-max="1">sb</qti-simple-associable-choice></qti-simple-match-set></qti-match-interaction>
<p><qti-inline-choice-interaction response-identifier="R5"><qti-label>lb</qti-label><qti-inline-choice identifier="A">ic</qti-inline-choice></qti-inline-choice-interaction> <qti-text-entry-interaction response-identifier="R6"/> <qti-end-attempt-interaction response-identifier="R7" title="Hint"/></p>
<qti-extended-text-interaction response-identifier="R8"/>
<qti-slider-interaction response-identifier="R9" lower-bound="0" upper-bound="10"/>`,
    response('R1') +
      response('R2', 'ordered') +
      response('R3', 'multiple', 'pair') +
      response('R4', 'multiple', 'directedPair') +
      response('R5') +
      response('R6', 'single', 'string') +
      response('R7', 'single', 'boolean') +
      response('R8', 'single', 'string') +
      response('R9', 'single', 'integer'),
  ),
  sentences: wrap(
    `<qti-gap-match-interaction response-identifier="R1"><qti-prompt>gm</qti-prompt><qti-gap-text identifier="W" match-max="1">word</qti-gap-text><qti-gap-img identifier="I" match-max="1"><img src="b.png" alt="b"/></qti-gap-img><p>x <qti-gap identifier="G"/> y</p></qti-gap-match-interaction>
<qti-hottext-interaction response-identifier="R2" max-choices="1"><qti-prompt>ht</qti-prompt><p>x <qti-hottext identifier="H">hot</qti-hottext> y</p></qti-hottext-interaction>`,
    response('R1', 'multiple', 'directedPair') + response('R2'),
  ),
  pictures: wrap(
    `<qti-hotspot-interaction response-identifier="R1" max-choices="1">${IMG}<qti-hotspot-choice identifier="A" ${RECT}/></qti-hotspot-interaction>
<qti-graphic-order-interaction response-identifier="R2">${IMG}<qti-hotspot-choice identifier="A" ${RECT}/></qti-graphic-order-interaction>
<qti-graphic-associate-interaction response-identifier="R3" max-associations="1">${IMG}<qti-associable-hotspot identifier="A" match-max="1" ${RECT}/></qti-graphic-associate-interaction>
<qti-graphic-gap-match-interaction response-identifier="R4">${IMG}<qti-gap-img identifier="A" match-max="1"><img src="b.png" alt="b"/></qti-gap-img><qti-associable-hotspot identifier="B" match-max="1" ${RECT}/></qti-graphic-gap-match-interaction>
<qti-select-point-interaction response-identifier="R5" max-choices="1">${IMG}</qti-select-point-interaction>
<qti-position-object-stage>${IMG}<qti-position-object-interaction response-identifier="R6" max-choices="1"><img src="b.png" alt="b"/></qti-position-object-interaction></qti-position-object-stage>`,
    response('R1') +
      response('R2', 'ordered') +
      response('R3', 'multiple', 'pair') +
      response('R4', 'multiple', 'directedPair') +
      response('R5', 'single', 'point') +
      response('R6', 'single', 'point'),
  ),
  files: wrap(
    `<qti-media-interaction response-identifier="R1" autostart="false"><video><source src="v.mp4" type="video/mp4"/><track src="t.vtt" kind="captions" srclang="en"/></video></qti-media-interaction>
<qti-drawing-interaction response-identifier="R2">${IMG}</qti-drawing-interaction>
<qti-upload-interaction response-identifier="R3"/>
<qti-custom-interaction response-identifier="R4"/>
<qti-portable-custom-interaction response-identifier="R5" custom-interaction-type-identifier="urn:x" module="m"><qti-interaction-markup/></qti-portable-custom-interaction>`,
    response('R1', 'single', 'integer') +
      response('R2', 'single', 'file') +
      response('R3', 'single', 'file') +
      response('R4', 'single', 'string') +
      response('R5', 'single', 'string'),
  ),
};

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

beforeAll(stubLayout);
afterEach(cleanup);

const PROBE = 'reach-probe';
const reached = new Map<string, Set<string>>();
const note = (element: string, names: Iterable<string>): void => {
  const have = reached.get(element) ?? new Set<string>();
  for (const n of names) have.add(n);
  reached.set(element, have);
};

/** The element of `xml` that carries the probe id. */
function probed(xml: string): string | undefined {
  const walk = (el: XmlElement): string | undefined => {
    if (el.attributes['id'] === PROBE) return el.name;
    for (const c of el.children) {
      const found = c.kind === 'element' ? walk(c) : undefined;
      if (found) return found;
    }
    return undefined;
  };
  return walk(parseXml(xml).root);
}

const ids = (root: ParentNode): string[] =>
  [...root.querySelectorAll<HTMLElement>('[data-control-id]')].map(
    (e) => e.dataset['controlId'] ?? '',
  );
/** The attribute a control writes, from its path in the matrix. */
const attributeOf = (id: string): string | undefined =>
  id === 'page.attr.data-name'
    ? 'data-*'
    : /@([^/@]+)$/.exec((CONTROLS as Record<string, { xsdPath: string }>)[id]?.xsdPath ?? '')?.[1];
const namesOf = (controls: readonly string[]): string[] =>
  controls.map(attributeOf).filter((n): n is string => n !== undefined && n !== '*');
const field = (root: ParentNode, id: string) =>
  root.querySelector<HTMLInputElement>(`[data-control-id="${id}"]`);

function type(input: HTMLInputElement, value: string): void {
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
}

function walkSample(source: string): void {
  const mount = document.createElement('div');
  document.body.append(mount);
  const editor = createPageEditor(mount, {
    item: parseItem(source),
    t: editorT,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  const { runtime, wrapper: Runtime } = createTestRuntime();
  const id = runtime.store.getState().newItem();
  const controller = {
    ...runtime.context.controller,
    page: { ...runtime.context.controller.page, editor: () => editor },
  };
  const context = { ...runtime.context, controller } as typeof runtime.context;
  const doc = () => {
    runtime.store.getState().update(id, (d) => {
      d.page.selection = selectionInfo(editor.view.state);
    });
    const found = activeDoc(runtime.store.getState());
    if (!found) throw new Error('no doc');
    return found;
  };
  const show = (what: 'properties' | 'accessibility') => {
    const Panel = what === 'properties' ? PageProperties : PageAccessibility;
    return render(
      <Runtime>
        <ShellContextProvider value={context}>
          <Panel doc={doc()} />
        </ShellContextProvider>
      </Runtime>,
    ).container;
  };
  const xml = () => serializeItem(editor.currentItem());
  /** Writes the probe with `input`, notes `names` for the element that got it, and takes it back. */
  const probe = (input: HTMLInputElement, names: readonly string[]) => {
    act(() => {
      type(input, PROBE);
    });
    const element = probed(xml());
    if (element === undefined) return;
    note(element, names);
    act(() => {
      undo(editor.view.state, editor.view.dispatch);
    });
    expect(xml(), `${element}: undo takes the id back`).not.toContain(PROBE);
  };

  const seen = new Set<string>();
  const places: Array<() => Selection> = [];
  editor.view.state.doc.descendants((node, pos) => {
    const xmlName = (node.attrs['xml'] as XmlElement | null | undefined)?.name ?? '';
    const key = `${node.type.name}|${xmlName}|${String(node.attrs['level'] ?? '')}|${String(node.attrs['tag'] ?? '')}|${node.marks.map((m) => m.type.name).join()}`;
    if (seen.has(key)) return true;
    seen.add(key);
    if (node.isText || node.type.name === 'hard_break')
      places.push(() => TextSelection.create(editor.view.state.doc, pos + 1));
    else if (NodeSelection.isSelectable(node))
      places.push(() => NodeSelection.create(editor.view.state.doc, pos));
    return true;
  });
  const options = (root: ParentNode) =>
    [
      ...((field(root, 'page.attr.scope') as unknown as HTMLSelectElement | null)?.options ?? []),
    ].map((o) => o.value);
  const done = new Set<string>();
  for (const place of places) {
    const select = () => {
      editor.view.dispatch(editor.view.state.tr.setSelection(place()));
      // The object of Position object is chosen on the picture; Properties then shows it.
      const { from } = editor.view.state.selection;
      const xmlHere = editor.view.state.doc.nodeAt(from)?.attrs['xml'] as XmlElement | null;
      const frame = editor.view.nodeDOM(from);
      if (xmlHere?.name === 'qti-position-object-stage' && frame instanceof HTMLElement)
        graphic.setSelectedArea(frame, 'R6');
    };
    select();
    const tab = show('accessibility');
    const aria = namesOf(ids(tab));
    // Alternatives makes a catalog entry for the text and writes the reference to it.
    if (tab.querySelector('[data-a11y-alternatives]')) aria.push('data-catalog-idref');
    cleanup();
    // The scope of the lists of Match stands in its own block; the first one is the object's.
    let root = show('properties');
    const parts = [...root.querySelectorAll('[data-attributes-of]')].length;
    const own = [...root.querySelectorAll('[data-attributes-of] [data-control-id]')];
    const object = [...root.querySelectorAll<HTMLElement>('[data-control-id]')]
      .filter((e) => !own.includes(e))
      .map((e) => e.dataset['controlId'] ?? '');
    const input =
      [...root.querySelectorAll<HTMLInputElement>('[data-control-id="page.attr.id"]')].find(
        (e) => !own.includes(e),
      ) ?? field(root, 'page.id');
    if (input) probe(input, [...namesOf(object), ...aria]);
    cleanup();
    for (let i = 0; i < parts; i += 1) {
      select();
      root = show('properties');
      const block = root.querySelectorAll('[data-attributes-of]')[i];
      const at = block ? field(block, 'page.attr.id') : null;
      if (block && at) probe(at, namesOf(ids(block)));
      cleanup();
    }
    select();
    root = show('properties');
    const scopes = [...root.querySelectorAll('[data-control-id="page.attr.scope"]')].some(
      (e) => !e.closest('[data-attributes-of]'),
    )
      ? options(
          [...root.querySelectorAll('[data-control-id="page.attr.scope"]')]
            .filter((e) => !e.closest('[data-attributes-of]'))
            .map((e) => e.parentElement as HTMLElement)[0] as HTMLElement,
        )
      : [];
    cleanup();
    for (const scope of scopes.slice(1)) {
      if (done.has(scope)) continue;
      done.add(scope);
      select();
      root = show('properties');
      const list = [
        ...root.querySelectorAll<HTMLSelectElement>('[data-control-id="page.attr.scope"]'),
      ].find((e) => !e.closest('[data-attributes-of]'));
      if (!list) throw new Error('no "Set attributes of"');
      fireEvent.change(list, { target: { value: scope } });
      const at = [...root.querySelectorAll<HTMLInputElement>('[data-control-id="page.attr.id"]')]
        .filter((e) => !e.closest('[data-attributes-of]'))
        .at(-1);
      if (at)
        probe(
          at,
          namesOf(
            [...root.querySelectorAll<HTMLElement>('[data-control-id^="page.attr."]')]
              .filter((e) => !e.closest('[data-attributes-of]'))
              .map((e) => e.dataset['controlId'] ?? ''),
          ),
        );
      cleanup();
    }
  }
  editor.destroy();
  mount.remove();
}

interface Row {
  readonly kind: string;
  readonly element: string;
  readonly attribute: string;
  readonly uiLocation?: string | null;
  readonly exception?: unknown;
}

/** The attributes the matrix covers with a shared control, per element. */
function sharedRows(): Map<string, string[]> {
  const index = JSON.parse(readFileSync(resolve(COVERAGE, 'index.json'), 'utf8')) as {
    files: { file: string }[];
  };
  const out = new Map<string, string[]>();
  for (const { file } of index.files)
    for (const r of (
      JSON.parse(readFileSync(resolve(COVERAGE, file), 'utf8')) as { entries: Row[] }
    ).entries)
      if (r.kind === 'attribute' && !r.uiLocation && !r.exception)
        out.set(r.element, [...(out.get(r.element) ?? []), r.attribute]);
  return out;
}

const RUBRIC_OF_TEST = 'qti-rubric-block[TestRubricBlockDType]';

describe('the elements the shared attributes can be set on (ADR 0008)', () => {
  it.each(Object.keys(SAMPLES))(
    'walk through the sample "%s"',
    (name) => {
      walkSample(SAMPLES[name] as string);
    },
    120_000,
  );

  it('instructions of a test: the attributes go to the rubric block of the test', () => {
    const { runtime, wrapper } = createTestRuntime();
    const id = runtime.controller.newTest();
    const open = useTestStore.getState().docs[id];
    if (!open) throw new Error('no test');
    const added = testOutline.addInstructions(open.doc, []);
    useTestStore.getState().commit(id, added.doc, open.selected, 'add');
    const now = () => useTestStore.getState().docs[id]?.doc ?? added.doc;
    const info = testOutline.instructionsAt(added.doc, added.selected);
    const doc = activeDoc(runtime.store.getState());
    if (!info || !doc) throw new Error('no instructions');
    const { container } = render(<InstructionsProperties doc={doc} info={info} />, { wrapper });
    const block = container.querySelector('[data-attributes-of="qti-rubric-block"]');
    const input = block ? field(block, 'page.attr.id') : null;
    if (!block || !input) throw new Error('no attributes');
    type(input, PROBE);
    expect(probed(testOutline.writeTestDocument(now()))).toBe('qti-rubric-block');
    note(RUBRIC_OF_TEST, namesOf(ids(block)));
  });

  it('body of a shared text: the section StimulusProperties shows for it (ADR 0057)', () => {
    const { wrapper } = createTestRuntime();
    const element = parseXml(`<qti-stimulus-body xmlns="${NS}"/>`).root;
    let next = element;
    const { container } = render(
      <XmlAttributes
        element={element}
        apply={(e) => {
          next = e;
        }}
      />,
      { wrapper },
    );
    type(field(container, 'page.attr.id') as HTMLInputElement, PROBE);
    expect(next.attributes['id']).toBe(PROBE);
    note('qti-stimulus-body', namesOf(ids(container)));
  });

  it('spec/coverage/reach.json lists the elements with a control for every shared attribute', () => {
    const missing: Record<string, string[]> = {};
    const elements: string[] = [];
    for (const [element, attributes] of [...sharedRows()].sort(([a], [b]) => (a < b ? -1 : 1))) {
      // Two types of one element (a feedback block in the text or in a template block) share the panel.
      const have =
        reached.get(element) ??
        (element === RUBRIC_OF_TEST ? undefined : reached.get(element.replace(/\[.*/, '')));
      const without = attributes.filter((a) => !have?.has(a));
      if (without.length === 0) elements.push(element);
      else missing[element] = have ? without : ['(all)'];
    }
    if (process.env['UPDATE_REACH'] === '1')
      writeFileSync(
        REACH,
        `${JSON.stringify(
          {
            about:
              'Written by apps/web/src/shell/attributes/attributeReach.test.tsx (UPDATE_REACH=1); do not edit. Elements on which an author can set every shared attribute (ADR 0008).',
            elements,
          },
          null,
          2,
        )}\n`,
      );
    const listed = (JSON.parse(readFileSync(REACH, 'utf8')) as { elements: string[] }).elements;
    expect(missing).toEqual({});
    expect(elements).toEqual(listed);
  });
});
