// PKG-08 fix (ADR 0069) with a question open in a tab and not saved (ADR 0062 §2d): the tab gets the
// new identifier and keeps what was typed; Ctrl+Z takes both back; after the save nothing is left of PKG-08.
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, type PackageData } from '@qti3-editor/platform';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n';
import '../editorTexts';
import { attentionOf, resetCheckup } from './attention';
import { packageEditOf, type PackageEditHost } from './applyEdit';
import { applyFix } from './fixes';
import { stepPackage, type PackageHistoryHost } from './history';
import { indexPackage } from './lines';
import { usePackageStore } from './state';

vi.setConfig({ testTimeout: 120_000 });

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (n: number) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="dup" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p>Question ${String(n)}</p></qti-item-body>
</qti-assessment-item>`);
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="t1" title="Test">
  <qti-test-part identifier="part-1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="s1" title="S" visible="true">
      <qti-assessment-item-ref identifier="r1" href="../items/q1.xml"/>
      <qti-assessment-item-ref identifier="r2" href="../items/q2.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;
const text = (b: Uint8Array | null | undefined) => (b ? cp.bytesToText(b) : '');

function packageData(): PackageData {
  const p = cp.createPackage({ identifier: 'PKG-dup' });
  cp.addItem(p, item(1), { path: 'items/q1.xml' });
  cp.addItem(p, item(2), { path: 'items/q2.xml' });
  cp.addTest(p, TEST, { path: 'tests/t1.xml', identifier: 't1' });
  cp.finalizePackage(p);
  return createPackageData(cp.toPackageData(p).data.files);
}

function world() {
  let data = packageData();
  let tab = cp.textToBytes(
    text(data.files.find((f) => f.path === 'items/q1.xml')?.bytes).replace(
      'Question 1</p>',
      'Question 1 typed</p>',
    ),
  );
  let mark = {};
  const host: PackageEditHost = {
    packageData: () => data,
    announce: () => undefined,
    setPackageFiles: (files) => {
      const map = new Map(data.files.map((f) => [f.path, f.bytes]));
      for (const [path, bytes] of files) {
        if (bytes) map.set(path, bytes);
        else map.delete(path);
      }
      data = createPackageData([...map].map(([path, bytes]) => ({ path, bytes })));
    },
    inOpenPackage: () => true,
    pathOfDoc: (docId) => docId,
    packageTabId: () => 'package:1',
    openFile: (docId) => (docId === 'items/q1.xml' ? tab : null),
    prepareOpenChange: (docId, bytes) => {
      const before = tab;
      return () => {
        tab = bytes;
        mark = {};
        return { docId, path: docId, before, after: bytes, mark };
      };
    },
  };
  const history: PackageHistoryHost = {
    fileNow: (path) => data.files.find((f) => f.path === path)?.bytes ?? null,
    openTabOf: () => null,
    write: (files) => {
      host.setPackageFiles(files, 'package:1', 'k');
    },
    announce: () => undefined,
    stepOpenDoc: (change, direction) => {
      const expected = direction === 'undo' ? change.after : change.before;
      if (tab !== expected) return null;
      tab = direction === 'undo' ? change.before : change.after;
      mark = {};
      return { ...change, mark };
    },
    titleOf: () => 'Question 1',
  };
  return {
    host,
    history,
    edit: packageEditOf(host, [{ id: 'items/q1.xml', attrs: { title: 'Question 1' } }]),
    open: () => {
      const pkg = cp.openPackageData(data).opened?.package;
      if (!pkg) throw new Error('not opened');
      return pkg;
    },
    file: (path: string) => text(data.files.find((f) => f.path === path)?.bytes),
    tab: () => text(tab),
    /** Save: the tab's file goes into the package. */
    save: () => {
      host.setPackageFiles(new Map([['items/q1.xml', tab]]), 'items/q1.xml', 'save');
    },
  };
}

beforeEach(() => {
  usePackageStore.getState().reset();
  resetCheckup();
});

describe('[info§2.2] the PKG-08 fix with a question open in a tab', () => {
  it('the tab takes the new identifier and keeps what was typed; Ctrl+Z takes both back; Save leaves no PKG-08', () => {
    const w = world();
    const saved = w.open();
    const index = indexPackage(saved);
    const note = attentionOf(saved, index).flat.find((a) => a.rule === 'PKG-08');
    const fix = note?.fixes.find((f) => f.id === 'rule');
    expect(fix, 'the fix is offered').toBeDefined();
    if (!fix) return;
    expect(w.edit((pkg) => void applyFix(pkg, index, fix), 'pkg08')).toBe(true);
    // The open question: new identifier, typed text kept; its file in the package is the tab's to write.
    expect(w.tab()).toContain('identifier="r1"');
    expect(w.tab()).toContain('Question 1 typed');
    expect(w.file('items/q1.xml')).toContain('identifier="dup"');
    // The closed one is written.
    expect(w.file('items/q2.xml')).toContain('identifier="r2"');
    // Ctrl+Z: both back, the typed text stays.
    expect(stepPackage('undo', 'list', 'package:1', w.history)).toBe(true);
    expect(w.tab()).toContain('identifier="dup"');
    expect(w.tab()).toContain('Question 1 typed');
    expect(w.file('items/q2.xml')).toContain('identifier="dup"');
    // Redo, then Save: the package says nothing about PKG-08.
    expect(stepPackage('redo', 'list', 'package:1', w.history)).toBe(true);
    w.save();
    resetCheckup();
    const after = w.open();
    expect(attentionOf(after, indexPackage(after)).flat.map((a) => a.rule)).not.toContain('PKG-08');
    expect(w.file('items/q1.xml')).toContain('Question 1 typed');
  });
});
