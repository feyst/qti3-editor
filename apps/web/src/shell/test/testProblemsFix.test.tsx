// @vitest-environment jsdom
// TEST-10 in the test view offers the same package fix as the packing list (info§4.1.1, ADR 0069).
import '../editorTexts';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestRuntime } from '../testing';
import { TestProblems } from './TestProblems';

afterEach(cleanup);

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const TEST = `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-test xmlns="${NS}" identifier="t1" title="Test"><qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="A" title="A" visible="true"><qti-assessment-item-ref identifier="q1" href="../items/a.xml"/></qti-assessment-section></qti-test-part></qti-assessment-test>`;

describe('[info§4.1.1] TEST-10 in the test view', () => {
  it('gives the item the identifier of its reference', async () => {
    const made = createTestRuntime();
    const p = cp.createPackage({ identifier: 'PKG-t10' });
    cp.addItem(
      p,
      parseItem(
        `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="${NS}" identifier="A" title="Question" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p>Q</p></qti-item-body></qti-assessment-item>`,
      ),
      { path: 'items/a.xml' },
    );
    cp.addTest(p, TEST, { path: 'tests/t1.xml', identifier: 't1' });
    cp.finalizePackage(p);
    made.controller.disk.set(
      '/Documents/T10.zip',
      zipPackage(createPackageData(cp.toPackageData(p).data.files)),
    );
    made.controller.nextPick('/Documents/T10.zip');
    await made.runtime.controller.openPackage('file');
    act(() => {
      made.runtime.controller.openItem({
        id: 'tests/t1.xml',
        title: 'Test',
        folder: 'tests',
        draft: false,
      });
    });
    const state = made.runtime.store.getState();
    const doc = state.docs.find((d) => d.id === state.activeId);
    if (!doc) throw new Error('no test tab');
    render(<TestProblems doc={doc} />, { wrapper: made.wrapper });
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Give each question the identifier of its reference',
        }),
      );
      await Promise.resolve();
    });
    expect(screen.queryByText(/but the item calls itself/)).toBeNull();
  });
});
