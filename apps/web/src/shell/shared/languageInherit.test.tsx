// @vitest-environment jsdom
// The language of a paragraph in a shared text inherits from the shared text (info§4.3 xml:lang on
// qti-assessment-stimulus), not from an item: Properties names what it inherits from (walkthrough
// 2026-12-26c, L4).
import '../editorTexts';
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, expect, it } from 'vitest';
import { useShellState } from '../context';
import { flowPlane } from '../flowPlane';
import { PageProperties } from '../PageProperties';
import { SharedTextView } from './SharedTextView';
import { createTestRuntime } from '../testing';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(cleanup);

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const FILE = 'stimuli/rivers.xml';

it('[info§4.3] the language of a paragraph in a shared text is "Same as the shared text"', async () => {
  const { runtime, controller, wrapper } = createTestRuntime();
  const p = cp.createPackage({ identifier: 'PKG' });
  cp.addItem(
    p,
    parseItem(
      `<qti-assessment-item xmlns="${NS}" identifier="q" title="Q" adaptive="false" time-dependent="false"><qti-item-body><p>Q</p></qti-item-body></qti-assessment-item>`,
    ),
    { path: 'items/q.xml' },
  );
  cp.addStimulus(
    p,
    parseStimulus(`<qti-assessment-stimulus xmlns="${NS}" identifier="s1" title="Rivers" xml:lang="en">
  <qti-stimulus-body><p>A river runs to the sea.</p></qti-stimulus-body>
</qti-assessment-stimulus>`),
    { path: FILE },
  );
  cp.finalizePackage(p);
  controller.disk.set('/D/p.zip', zipPackage(createPackageData(cp.toPackageData(p).data.files)));
  controller.nextPick('/D/p.zip');
  await runtime.controller.openPackage('file');
  runtime.controller.openItem({
    id: FILE,
    title: 'Rivers',
    folder: '',
    draft: false,
    kind: 'stimulus',
  });
  function Tab() {
    const doc = useShellState((s) => s.docs.find((d) => d.id === FILE));
    return doc ? (
      <>
        <SharedTextView doc={doc} />
        <PageProperties doc={doc} />
      </>
    ) : null;
  }
  render(<Tab />, { wrapper });
  const plane = flowPlane.current();
  if (!plane) throw new Error('no shared text page');
  const { view } = plane.editor;
  act(() => {
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 3)));
  });
  const lang = document.querySelector<HTMLSelectElement>('[data-control-id="page.lang"]');
  expect(lang?.options[0]?.textContent).toBe('Same as the shared text');
});
