// @vitest-environment jsdom
// The card of a shared text in the packing list opens it, as the tree does (ADR 0051).
import '../editorTexts';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestRuntime } from '../testing';
import { PackageList } from './PackageList';
import { usePackageStore } from './state';

beforeAll(() => {
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(cleanup);

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

describe('a shared text in the packing list', () => {
  it('has "Open the shared text" on its card', async () => {
    const made = createTestRuntime();
    const p = cp.createPackage({ identifier: 'PKG-open' });
    cp.addItem(
      p,
      parseItem(
        `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="${NS}" identifier="q1" title="Q1" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p>Q</p></qti-item-body></qti-assessment-item>`,
      ),
      { path: 'items/q1.xml' },
    );
    p.files.set(
      'texts/s1.xml',
      cp.textToBytes(
        `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-stimulus xmlns="${NS}" identifier="s1" title="The river" xml:lang="en"><qti-stimulus-body><p>Water.</p></qti-stimulus-body></qti-assessment-stimulus>`,
      ),
    );
    cp.addResource(p.manifest.root, {
      identifier: 'RES-s1',
      type: 'imsqti_stimulus_xmlv3p0',
      href: 'texts/s1.xml',
      files: ['texts/s1.xml'],
    });
    made.controller.disk.set(
      '/Documents/Open.zip',
      zipPackage(createPackageData(cp.toPackageData(p).data.files)),
    );
    made.controller.nextPick('/Documents/Open.zip');
    await made.runtime.controller.openPackage('file');
    usePackageStore.getState().patch({ open: { 'texts/s1.xml': true } });
    render(<PackageList />, { wrapper: made.wrapper });
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: /^Open the shared text/ }));
    });
    const state = made.runtime.store.getState();
    expect(state.docs.find((d) => d.id === state.activeId)?.view).toBe('sharedText');
  });
});
