import { describe, expect, it } from 'vitest';
import { cp, createElement, createItem, text, writePackage, type QtiPackage } from '../src';
import { validateXsd } from './helpers/validate';

/**
 * `imscp:dependency` and its `@identifierref` (impl§6, CP 3.0.1 `DependencyDType`: IDREF to a
 * resource of the manifest; PKG-03: an item depends on the media it shares).
 */
const dec = (b: Uint8Array | undefined): string => cp.bytesToText(b as Uint8Array);
const item = (id: string, src: string) => {
  const doc = createItem({ identifier: id, title: id, lang: 'en' });
  doc.root.children.push(
    createElement('qti-item-body', {}, [
      createElement('p', {}, [text('x '), createElement('img', { src, alt: 'a' })]),
    ]),
  );
  return doc;
};
function build(): QtiPackage {
  const pkg = cp.createPackage({ identifier: 'PKG' });
  cp.addFile(pkg, 'media/shared.png', new Uint8Array([1]));
  cp.addItem(pkg, item('q1', '../media/shared.png'), { path: 'items/q1.xml' });
  cp.addItem(pkg, item('q2', '../media/shared.png'), { path: 'items/q2.xml' });
  cp.finalizePackage(pkg);
  return pkg;
}
const dependencies = (pkg: QtiPackage): Record<string, string[]> =>
  Object.fromEntries(
    cp.getResources(pkg.manifest.root).map((r) => [r.files[0] ?? r.identifier, r.dependencies]),
  );
async function valid(pkg: QtiPackage): Promise<void> {
  const xml = dec(writePackage(pkg).files.get('imsmanifest.xml'));
  expect((await validateXsd({ m: xml })).m).toMatchObject({ valid: true, schema: 'cp-3.0.1' });
}

describe('dependencies of a resource (impl§6, CP 3.0.1)', () => {
  it('[cp-3.0.1:imscp:dependency | cp-3.0.1:imscp:dependency/@identifierref] impl§6: a file two items use becomes a webcontent resource both depend on, XSD-valid (the IDREF is checked)', async () => {
    const pkg = build();
    const media = cp.getResources(pkg.manifest.root).find((r) => r.type === 'webcontent');
    expect(media?.files).toEqual(['media/shared.png']);
    const d = dependencies(pkg);
    expect(d['items/q1.xml']).toEqual([media?.identifier]);
    expect(d['items/q2.xml']).toEqual([media?.identifier]);
    expect(cp.checkPackage(pkg).filter((m) => m.severity === 'error')).toEqual([]);
    await valid(pkg);
  });

  it('[cp-3.0.1:imscp:dependency | cp-3.0.1:imscp:dependency/@identifierref] impl§6: renaming the file of a dependency keeps the dependency and its target, XSD-valid', async () => {
    const pkg = build();
    const before = dependencies(pkg);
    cp.renameFile(pkg, 'media/shared.png', 'images/shared one.png');
    const after = dependencies(pkg);
    expect(after['items/q1.xml']).toEqual(before['items/q1.xml']);
    expect(after['items/q2.xml']).toEqual(before['items/q2.xml']);
    expect(cp.getResources(pkg.manifest.root).find((r) => r.type === 'webcontent')?.files).toEqual([
      'images/shared%20one.png',
    ]);
    expect(cp.checkPackage(pkg).filter((m) => m.severity === 'error')).toEqual([]);
    await valid(pkg);
  });

  it('[cp-3.0.1:imscp:dependency | cp-3.0.1:imscp:dependency/@identifierref] impl§6: removing the file takes the resource and every dependency on it along, XSD-valid', async () => {
    const pkg = build();
    const media = cp.getResources(pkg.manifest.root).find((r) => r.type === 'webcontent');
    const removed = cp.removeFile(pkg, 'media/shared.png');
    expect(removed.resources).toEqual([media?.identifier]);
    expect(dependencies(pkg)).toEqual({ 'items/q1.xml': [], 'items/q2.xml': [] });
    expect(dec(writePackage(pkg).files.get('imsmanifest.xml'))).not.toContain('<dependency');
    await valid(pkg);
  });

  it('[cp-3.0.1:imscp:dependency/@identifierref] impl§6 (PKG-03): a dependency that names no resource is an error, and finalizePackage prunes it', () => {
    const pkg = build();
    const q1 = cp.getResources(pkg.manifest.root).find((r) => r.files.includes('items/q1.xml'));
    const dep = q1?.element.children.find((c) => c.kind === 'element' && c.name === 'dependency');
    (dep as { attributes: Record<string, string> }).attributes['identifierref'] = 'NOPE';
    expect(cp.checkPackage(pkg).map((m) => m.code)).toContain('cp.dependency-unknown');
    cp.finalizePackage(pkg);
    expect(cp.checkPackage(pkg).map((m) => m.code)).not.toContain('cp.dependency-unknown');
  });

  it('[cp-3.0.1:imscp:dependency | cp-3.0.1:imscp:dependency/@identifierref] impl§6 (managed by the editor): the dependency follows the references of the document, and goes when the reference goes, XSD-valid', async () => {
    const pkg = cp.createPackage({ identifier: 'PKG' });
    cp.addItem(pkg, item('q1', '../media/a.png'), { path: 'items/q1.xml' });
    cp.addFile(pkg, 'media/a.png', new Uint8Array([1]));
    cp.addFile(pkg, 'media/b.png', new Uint8Array([2]));
    cp.finalizePackage(pkg);
    // a picture used by one item is a file of that item, not a dependency
    expect(dependencies(pkg)['items/q1.xml']).toEqual([]);
    // a second item with the same picture: both depend on a resource of the picture
    cp.addItem(pkg, item('q2', '../media/a.png'), { path: 'items/q2.xml' });
    cp.finalizePackage(pkg);
    const [first] = dependencies(pkg)['items/q1.xml'] ?? [];
    expect(first).toBeDefined();
    expect(dependencies(pkg)['items/q2.xml']).toEqual([first]);
    await valid(pkg);
    // the second item now shows another picture: its dependency goes, the first item keeps its own
    pkg.files.set(
      'items/q2.xml',
      cp.textToBytes(
        dec(pkg.files.get('items/q2.xml')).replace('../media/a.png', '../media/b.png'),
      ),
    );
    cp.finalizePackage(pkg);
    expect(dependencies(pkg)['items/q2.xml']).not.toContain(first);
    await valid(pkg);
    // and what is written equals what is read back
    const out = writePackage(pkg);
    const again = cp.readPackage(out.files).package as QtiPackage;
    expect(dependencies(again)).toEqual(dependencies(pkg));
  });
});
