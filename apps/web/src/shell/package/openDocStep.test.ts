// ADR 0062 §2d: a step of the package that changes a question open in a tab. The question gets the
// change as a step of its own page; the package step keeps the files of the closed ones and one line
// per open question, and its undo takes each part back only where nothing changed since (§1.4).
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, type PackageData } from '@qti3-editor/platform';
import { beforeEach, describe, expect, it } from 'vitest';
import '../../i18n';
import '../editorTexts';
import { packageEditOf, type PackageEditHost } from './applyEdit';
import { moveFile } from './fixes';
import { stepPackage, type PackageHistoryHost } from './history';
import { usePackageStore, type OpenDocChange } from './state';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (n: number, body: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p>Question ${String(n)}</p>${body}</qti-item-body>
</qti-assessment-item>`);
const IMG = '<p><img src="../images/tide.png" alt="Tide"/></p>';
const text = (b: Uint8Array | null | undefined) => (b ? cp.bytesToText(b) : '');

/** q1 and q2 show images/tide.png. */
function packageData(): PackageData {
  const p = cp.createPackage({ identifier: 'PKG-tides' });
  cp.addItem(p, item(1, IMG), { path: 'items/q1.xml' });
  cp.addItem(p, item(2, IMG), { path: 'items/q2.xml' });
  cp.addFile(p, 'images/tide.png', new Uint8Array([137, 80, 78, 71]));
  cp.finalizePackage(p);
  return createPackageData(cp.toPackageData(p).data.files);
}

/** A controller with q1 open in a tab, where "typed" was typed and not saved. */
function world(opts: { takes?: boolean } = {}) {
  let data = packageData();
  const said: string[] = [];
  let tab = cp.textToBytes(
    text(data.files.find((f) => f.path === 'items/q1.xml')?.bytes).replace(
      'Question 1</p>',
      'Question 1 typed</p>',
    ),
  );
  let mark = {};
  const host: PackageEditHost = {
    packageData: () => data,
    announce: (t) => said.push(t),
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
    openFile: (docId) => (docId === 'items/q1.xml' && opts.takes !== false ? tab : null),
    prepareOpenChange: (docId, bytes) => {
      if (opts.takes === false) return null;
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
    announce: (t) => {
      host.announce(t);
    },
    stepOpenDoc: (change, direction) => {
      const expected = direction === 'undo' ? change.after : change.before;
      if (tab !== expected) return null;
      tab = direction === 'undo' ? change.before : change.after;
      mark = {};
      return { ...change, mark };
    },
    titleOf: () => 'Question 1',
  };
  const docs = [{ id: 'items/q1.xml', attrs: { title: 'Question 1' } }];
  return {
    edit: packageEditOf(host, docs),
    history,
    said,
    file: (path: string) => text(data.files.find((f) => f.path === path)?.bytes),
    tab: () => text(tab),
    type: (more: string) => {
      tab = cp.textToBytes(text(tab).replace('</p>', `${more}</p>`));
    },
  };
}

beforeEach(() => {
  usePackageStore.getState().reset();
});

describe('a package step that changes a question open in a tab (ADR 0062 §2d)', () => {
  it('changes the open question in its tab, from what was typed there, and the closed one in the package', () => {
    const w = world();
    expect(w.edit((pkg) => void moveFile(pkg, 'images/tide.png', 'media'), 'move')).toBe(true);
    // The open question: its tab has the new reference, and keeps what was typed.
    expect(w.tab()).toContain('../media/tide.png');
    expect(w.tab()).toContain('Question 1 typed');
    // Its file in the package is not written: the tab owns it until Save.
    expect(w.file('items/q1.xml')).toContain('../images/tide.png');
    // The closed question is written in the package.
    expect(w.file('items/q2.xml')).toContain('../media/tide.png');
    const [step] = usePackageStore.getState().list.undo;
    expect([...(step?.after.keys() ?? [])]).not.toContain('items/q1.xml');
    expect(step?.docs?.map((d: OpenDocChange) => d.path)).toEqual(['items/q1.xml']);
  });

  it('Ctrl+Z takes back both parts, and Ctrl+Y makes them again', () => {
    const w = world();
    w.edit((pkg) => void moveFile(pkg, 'images/tide.png', 'media'), 'move');
    expect(stepPackage('undo', 'list', 'package:1', w.history)).toBe(true);
    expect(w.said.at(-1)).toBe('Undone.');
    expect(w.tab()).toContain('../images/tide.png');
    expect(w.tab()).toContain('Question 1 typed');
    expect(w.file('items/q2.xml')).toContain('../images/tide.png');
    expect(stepPackage('redo', 'list', 'package:1', w.history)).toBe(true);
    expect(w.tab()).toContain('../media/tide.png');
    expect(w.file('items/q2.xml')).toContain('../media/tide.png');
  });

  it('leaves the open question alone when it changed in its tab since, and says so', () => {
    const w = world();
    w.edit((pkg) => void moveFile(pkg, 'images/tide.png', 'media'), 'move');
    w.type(' more');
    expect(stepPackage('undo', 'list', 'package:1', w.history)).toBe(true);
    expect(w.said.at(-1)).toBe(
      'Undone. Question 1 changed in its tab after this step, so it was left as it is.',
    );
    expect(w.tab()).toContain('../media/tide.png');
    expect(w.tab()).toContain(' more');
    expect(w.file('items/q2.xml')).toContain('../images/tide.png');
  });

  it('a tab that cannot take the change keeps the old rule: nothing is changed, and it says why', () => {
    const w = world({ takes: false });
    expect(w.edit((pkg) => void moveFile(pkg, 'images/tide.png', 'media'), 'move')).toBe(false);
    expect(w.said.at(-1)).toBe(
      'Question 1 is open in a tab that cannot take this change. Close the tab first, or change it there.',
    );
    expect(w.file('items/q2.xml')).toContain('../images/tide.png');
    expect(usePackageStore.getState().list.undo).toHaveLength(0);
  });

  it('a file that is open cannot be renamed, so no undo has to follow a tab to a new path', () => {
    const w = world();
    expect(w.edit((pkg) => void moveFile(pkg, 'items/q1.xml', 'moved'), 'move')).toBe(false);
    expect(w.file('items/q1.xml')).not.toBe('');
    expect(w.said).toHaveLength(1);
    expect(usePackageStore.getState().list.undo).toHaveLength(0);
  });

  it('a step with open questions is never merged with the one before it', () => {
    const w = world();
    w.edit((pkg) => void moveFile(pkg, 'images/tide.png', 'media'), 'move');
    w.edit((pkg) => void moveFile(pkg, 'media/tide.png', 'images'), 'move');
    expect(usePackageStore.getState().list.undo).toHaveLength(2);
  });
});
