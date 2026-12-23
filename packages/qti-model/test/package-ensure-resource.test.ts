import { describe, expect, it } from 'vitest';
import { cp, serializeXml, type XmlElement } from '../src';

/**
 * `cp.ensureResource` (impl§6.2: the `href` of a resource names a QTI document): a document that
 * is in the package without a resource gets one, of the type its content says; the bytes stay.
 */
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="exam" title="Exam"><qti-test-part identifier="p" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="s" title="S" visible="true"><qti-rubric-block view="candidate"><p><img src="../images/a.png" alt="x"/></p></qti-rubric-block></qti-assessment-section></qti-test-part></qti-assessment-test>`;

describe('cp.ensureResource', () => {
  it('[impl§6.2] a test without a resource gets one of its type; finalize lists its picture as a file', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    cp.addFile(pkg, 'tests/exam.xml', cp.textToBytes(TEST));
    cp.addFile(pkg, 'images/a.png', new Uint8Array([1]));
    const id = cp.ensureResource(pkg, 'tests/exam.xml');
    expect(id).toBe('RES-exam');
    cp.finalizePackage(pkg);
    const resource = cp.getResources(pkg.manifest.root).find((r) => r.identifier === id);
    expect(resource?.type).toBe('imsqti_test_xmlv3p0');
    expect(resource?.href).toBe('tests/exam.xml');
    expect(resource?.files).toContain('images/a.png');
    expect(cp.bytesToText(pkg.files.get('tests/exam.xml') as Uint8Array)).toBe(TEST);
  });

  it('[impl§6.2] a document that has its resource already keeps it; a file that is no QTI document gets none', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    cp.addTest(pkg, TEST, { path: 'tests/exam.xml' });
    const before = cp.getResources(pkg.manifest.root).length;
    expect(cp.ensureResource(pkg, 'tests/exam.xml')).toBeDefined();
    expect(cp.getResources(pkg.manifest.root)).toHaveLength(before);
    cp.addFile(pkg, 'images/a.png', new Uint8Array([1]));
    expect(cp.ensureResource(pkg, 'images/a.png')).toBeUndefined();
    expect(cp.ensureResource(pkg, 'nothing.xml')).toBeUndefined();
  });

  it('[impl§6.2] with xml:base on the manifest or the resources, two saves in a row give the same manifest', () => {
    for (const where of ['manifest', 'resources'] as const) {
      const pkg = cp.createPackage({ identifier: 'P' });
      const holder =
        where === 'manifest'
          ? pkg.manifest.root
          : (pkg.manifest.root.children.find(
              (c): c is XmlElement => c.kind === 'element' && c.name === 'resources',
            ) as XmlElement);
      holder.attributes['xml:base'] = 'pack/';
      cp.addFile(pkg, 'pack/tests/exam.xml', cp.textToBytes(TEST));
      cp.addFile(pkg, 'pack/images/a.png', new Uint8Array([1]));
      const first = cp.ensureResource(pkg, 'pack/tests/exam.xml');
      cp.finalizePackage(pkg);
      const once = serializeXml(pkg.manifest);
      const second = cp.ensureResource(pkg, 'pack/tests/exam.xml');
      cp.finalizePackage(pkg);
      expect(second, where).toBe(first);
      expect(cp.getResources(pkg.manifest.root), where).toHaveLength(1);
      expect(serializeXml(pkg.manifest), where).toBe(once);
      const resource = cp.getResources(pkg.manifest.root)[0];
      expect(resource?.href, where).toBe('tests/exam.xml');
      expect(cp.resourceFilePaths(pkg.manifest.root, resource as cp.ResourceInfo)).toContain(
        'pack/images/a.png',
      );
    }
  });
});
