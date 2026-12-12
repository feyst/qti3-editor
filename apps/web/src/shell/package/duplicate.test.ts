import { cp, parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { duplicateItem } from './duplicate';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (id: string, title: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p>Capital of France?</p><img src="../media/map.png" alt="A map"/></qti-item-body>
</qti-assessment-item>`);

const make = () => {
  const pkg = cp.createPackage({ identifier: 'PKG' });
  cp.addItem(pkg, item('q1', 'Question 1'), { path: 'items/q1.xml' });
  return pkg;
};

describe('Duplicate an item in the package (ux-jury P2-5)', () => {
  it('writes a copy next to it, with its own identifier and a title that says copy; same pictures', () => {
    const pkg = make();
    const out = duplicateItem(pkg, 'items/q1.xml', 'copy');
    expect(out).toEqual({ ok: true, to: 'items/q1-copy.xml' });
    const text = cp.bytesToText(pkg.files.get('items/q1-copy.xml') ?? new Uint8Array());
    expect(text).toContain('identifier="q1-copy"');
    expect(text).toContain('title="Question 1 copy"');
    expect(text).toContain('src="../media/map.png"');
    expect(cp.bytesToText(pkg.files.get('items/q1.xml') ?? new Uint8Array())).toContain(
      'identifier="q1"',
    );
    expect(cp.getResources(pkg.manifest.root).map((r) => r.href)).toEqual([
      'items/q1.xml',
      'items/q1-copy.xml',
    ]);
  });

  it('a second copy gets the next free name and identifier', () => {
    const pkg = make();
    duplicateItem(pkg, 'items/q1.xml', 'copy');
    expect(duplicateItem(pkg, 'items/q1.xml', 'copy')).toEqual({
      ok: true,
      to: 'items/q1-copy-2.xml',
    });
    expect(cp.bytesToText(pkg.files.get('items/q1-copy-2.xml') ?? new Uint8Array())).toContain(
      'identifier="q1-copy-2"',
    );
  });

  it('refuses what is not an item it can read', () => {
    const pkg = make();
    pkg.files.set('items/broken.xml', new TextEncoder().encode('<nope'));
    expect(duplicateItem(pkg, 'items/broken.xml', 'copy')).toEqual({
      ok: false,
      reason: 'unreadable',
    });
    expect(duplicateItem(pkg, 'items/missing.xml', 'copy').ok).toBe(false);
  });
});
