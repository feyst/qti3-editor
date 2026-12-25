// @vitest-environment jsdom
// Copy in the packing list and the system clipboard (open points 2026-12-25, A2): Copy also puts the
// names of the questions on the clipboard of the computer, so they can be pasted into a mail or a
// document; and when the teacher copies something else afterwards, Paste in the list no longer
// pastes the old questions, as in Word: the clipboard holds one thing.
import { cp, parseItem } from '@qti3-editor/qti-model';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PackageEditHost } from './applyEdit';
import { canPasteIntoList, copyFromList } from './listClipboard';
import { forgetClip } from './paste';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (id: string, title: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p>Capital?</p></qti-item-body>
</qti-assessment-item>`);

function host(): PackageEditHost & { said: string[] } {
  const pkg = cp.createPackage({ identifier: 'P' });
  cp.addItem(pkg, item('q1', 'Rivers of the Netherlands'), { path: 'items/q1.xml' });
  cp.addItem(pkg, item('q2', 'Short answer 1'), { path: 'items/q2.xml' });
  cp.finalizePackage(pkg, { prune: false });
  const data = cp.toPackageData(pkg).data;
  const said: string[] = [];
  return {
    said,
    packageData: () => data,
    announce: (text) => said.push(text),
    setPackageFiles: () => undefined,
    inOpenPackage: () => true,
    pathOfDoc: (id) => id,
    packageTabId: () => 'package',
  };
}

afterEach(() => {
  forgetClip();
  vi.unstubAllGlobals();
});

describe('Copy in the packing list and the system clipboard', () => {
  it('puts the names of the questions on the clipboard of the computer, one per line', async () => {
    const written: string[] = [];
    vi.stubGlobal('navigator', {
      clipboard: { writeText: (text: string) => (written.push(text), Promise.resolve()) },
    });
    expect(copyFromList(host(), ['items/q1.xml', 'items/q2.xml'])).toBe(2);
    await Promise.resolve();
    expect(written).toEqual(['Rivers of the Netherlands\nShort answer 1']);
  });

  it('still copies when the browser does not let it write the clipboard', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.reject(new Error('no')) } });
    expect(copyFromList(host(), ['items/q1.xml'])).toBe(1);
    await Promise.resolve();
    expect(canPasteIntoList()).toBe(true);
  });

  it('forgets the questions when something else is copied or cut afterwards', () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.resolve() } });
    copyFromList(host(), ['items/q1.xml']);
    expect(canPasteIntoList()).toBe(true);
    document.dispatchEvent(new Event('copy', { bubbles: true }));
    expect(canPasteIntoList()).toBe(false);
    copyFromList(host(), ['items/q1.xml']);
    document.dispatchEvent(new Event('cut', { bubbles: true }));
    expect(canPasteIntoList()).toBe(false);
  });
});
