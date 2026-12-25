import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { indexPackage } from './lines';
import { copiedClip, copyQuestions, pasteQuestions } from './paste';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const OTHER = new Uint8Array([1, 2, 3]);
const item = (id: string, title: string, body = '') =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p>Capital of France?</p>${body}</qti-item-body>
</qti-assessment-item>`);
const text = (pkg: cp.QtiPackage, path: string) =>
  cp.bytesToText(pkg.files.get(path) ?? new Uint8Array());

const source = () => {
  const pkg = cp.createPackage({ identifier: 'SRC' });
  cp.addFile(pkg, 'images/map.png', PNG);
  cp.addItem(pkg, item('q1', 'One', '<img src="../images/map.png" alt="A map"/>'), {
    path: 'items/q1.xml',
  });
  cp.addItem(pkg, item('q2', 'Two'), { path: 'items/q2.xml' });
  cp.finalizePackage(pkg, { prune: false });
  return pkg;
};
const copyOf = (pkg: cp.QtiPackage, paths: string[]) => {
  copyQuestions(pkg, indexPackage(pkg), paths);
  const clip = copiedClip();
  if (!clip) throw new Error('nothing copied');
  return clip;
};

describe('Copy and Paste of questions in the packing list (ADR 0051)', () => {
  it('[asi-3.0.1:qti-assessment-item] in the same package: a copy next to each question, own identifier, same picture', () => {
    const pkg = source();
    const clip = copyOf(pkg, ['items/q1.xml', 'items/q2.xml']);
    expect([...clip.files.keys()].sort()).toEqual([
      'images/map.png',
      'items/q1.xml',
      'items/q2.xml',
    ]);
    const out = pasteQuestions(pkg, clip, 'copy');
    expect(out.made).toEqual(['items/q1-copy.xml', 'items/q2-copy.xml']);
    expect(out.renamed).toBe(0);
    expect(text(pkg, 'items/q1-copy.xml')).toContain('identifier="q1-copy"');
    expect(text(pkg, 'items/q1-copy.xml')).toContain('title="One copy"');
    expect(text(pkg, 'items/q1-copy.xml')).toContain('src="../images/map.png"');
    expect([...pkg.files.keys()].filter((p) => p.startsWith('images/'))).toEqual([
      'images/map.png',
    ]);
    expect(pasteQuestions(pkg, clip, 'copy').made).toEqual([
      'items/q1-copy-2.xml',
      'items/q2-copy-2.xml',
    ]);
  });

  it('[cp-3.0.1:imscp:resource] in another package: the question comes with its picture, unchanged, as a resource of its own', () => {
    const clip = copyOf(source(), ['items/q1.xml']);
    const target = cp.createPackage({ identifier: 'DST' });
    const out = pasteQuestions(target, clip, 'copy');
    expect(out).toMatchObject({ made: ['items/q1.xml'], renamed: 0, added: 1 });
    expect(target.files.get('images/map.png')).toEqual(PNG);
    expect(text(target, 'items/q1.xml')).toContain('identifier="q1"');
    expect(text(target, 'items/q1.xml')).toContain('title="One"');
    const hrefs = cp.getResources(target.manifest.root).map((r) => r.href);
    expect(hrefs).toContain('items/q1.xml');
  });

  it('[cp-3.0.1:imscp:resource] a name or identifier that is taken by something else gets a new one; the question follows', () => {
    const clip = copyOf(source(), ['items/q1.xml']);
    const target = cp.createPackage({ identifier: 'DST' });
    cp.addFile(target, 'images/map.png', OTHER);
    cp.addItem(target, item('q1', 'Mine'), { path: 'elsewhere/q1.xml' });
    const out = pasteQuestions(target, clip, 'copy');
    expect(out.renamed).toBe(1);
    expect(target.files.get('images/map.png')).toEqual(OTHER);
    expect(target.files.get('images/map-copy.png')).toEqual(PNG);
    expect(out.made).toEqual(['items/q1-copy.xml']);
    expect(text(target, 'items/q1-copy.xml')).toContain('identifier="q1-copy"');
    expect(text(target, 'items/q1-copy.xml')).toContain('title="One copy"');
    expect(text(target, 'items/q1-copy.xml')).toContain('src="../images/map-copy.png"');
    expect(text(target, 'elsewhere/q1.xml')).toContain('title="Mine"');
  });

  it('[cp-3.0.1:imscp:resource] a shared text comes along and keeps pointing at its own files', () => {
    const pkg = cp.createPackage({ identifier: 'SRC' });
    cp.addFile(pkg, 'images/tide.png', PNG);
    cp.addStimulus(
      pkg,
      parseStimulus(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="tide" title="The tide" xml:lang="en">
  <qti-stimulus-body><p>The tide.</p><img src="../images/tide.png" alt="Tide"/></qti-stimulus-body>
</qti-assessment-stimulus>`),
      { path: 'stimuli/tide.xml' },
    );
    cp.addItem(
      pkg,
      item(
        'q1',
        'One',
        '<qti-assessment-stimulus-ref identifier="tide" href="../stimuli/tide.xml"/>',
      ),
      { path: 'items/q1.xml' },
    );
    cp.finalizePackage(pkg, { prune: false });
    const clip = copyOf(pkg, ['items/q1.xml']);
    expect(clip.files.has('stimuli/tide.xml')).toBe(true);
    const target = cp.createPackage({ identifier: 'DST' });
    cp.addFile(target, 'images/tide.png', OTHER);
    const out = pasteQuestions(target, clip, 'copy');
    expect(out.renamed).toBe(1);
    expect(text(target, 'stimuli/tide.xml')).toContain('src="../images/tide-copy.png"');
    expect(text(target, 'items/q1.xml')).toContain('stimuli/tide.xml');
  });

  it('[asi-3.0.1:qti-assessment-item] for a test: a question that is there unchanged is used as it is, a new one is written', () => {
    const src = source();
    const clip = copyOf(src, ['items/q1.xml', 'items/q2.xml']);
    const target = cp.createPackage({ identifier: 'DST' });
    cp.addFile(target, 'images/map.png', PNG);
    cp.addItem(target, parseItem(text(src, 'items/q1.xml')), { path: 'items/q1.xml' });
    const before = [...target.files.keys()].length;
    const out = pasteQuestions(target, clip, 'copy', true);
    expect(out.made).toEqual(['items/q1.xml', 'items/q2.xml']);
    expect([...target.files.keys()].length).toBe(before + 1);
    expect(cp.getResources(target.manifest.root).map((r) => r.href)).toContain('items/q2.xml');
  });
});
