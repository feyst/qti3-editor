import { describe, expect, it } from 'vitest';
import { cp, parseXml } from '../src';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const XI = 'http://www.w3.org/2001/XInclude';
const bytes = (s: string): Uint8Array => cp.textToBytes(s);
const item = (body: string): string =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item xmlns="${NS}" xmlns:xi="${XI}" identifier="q1" title="Q" adaptive="false" time-dependent="false"><qti-item-body>${body}</qti-item-body></qti-assessment-item>`;
const resource = (pkg: cp.QtiPackage, path: string) =>
  cp.getResources(pkg.manifest.root).find((r) => r.href === path);

describe('xi:include as a reference of a document (info§2.12, impl§6.2)', () => {
  it('documentReferences lists the href of an xi:include, relative to the document', () => {
    const doc = parseXml(
      item('<xi:include href="../fragments/f%201.xml"/><p><xi:include href="g.xml"/></p>'),
    );
    expect(cp.documentReferences(doc, 'items/q1.xml').documents).toEqual([
      'fragments/f 1.xml',
      'items/g.xml',
    ]);
  });

  it('an include without href, in another namespace, or on a URL is no reference', () => {
    const doc = parseXml(
      item(
        '<xi:include/><xi:include href="https://example.org/f.xml"/><include xmlns="urn:other" href="x.xml"/>',
      ),
    );
    expect(cp.documentReferences(doc, 'items/q1.xml').documents).toEqual([]);
  });

  it('finalizePackage gives the document a dependency on the fragment resource, and keeps it', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    cp.importFile(pkg, {
      path: 'items/q1.xml',
      bytes: bytes(item('<xi:include href="../fragments/f1.xml"/>')),
    });
    const f = cp.importFile(pkg, {
      path: 'fragments/f1.xml',
      bytes: bytes(`<div xmlns="${NS}"><p>shared</p></div>`),
    });
    expect(f.ok).toBe(true);
    const messages = cp.finalizePackage(pkg);
    expect(resource(pkg, 'items/q1.xml')?.dependencies).toEqual([f.identifier]);
    expect(messages.some((m) => m.code === 'cp.reference-unresolved')).toBe(false);
    // a second save changes nothing
    expect(cp.finalizePackage(pkg).filter((m) => m.code === 'cp.dependency-added')).toEqual([]);
    expect(resource(pkg, 'items/q1.xml')?.dependencies).toEqual([f.identifier]);
  });

  it('an include in a fragment gives the fragment a dependency on the other fragment', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    const inner = cp.importFile(pkg, {
      path: 'fragments/inner.xml',
      bytes: bytes(`<p xmlns="${NS}">inner</p>`),
    });
    const outer = cp.importFile(pkg, {
      path: 'fragments/outer.xml',
      bytes: bytes(`<div xmlns="${NS}" xmlns:xi="${XI}"><xi:include href="inner.xml"/></div>`),
    });
    cp.finalizePackage(pkg);
    expect(resource(pkg, 'fragments/outer.xml')?.dependencies).toEqual([inner.identifier]);
    expect(outer.ok).toBe(true);
  });

  it('an include of a file that is no resource is reported', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    cp.importFile(pkg, {
      path: 'items/q1.xml',
      bytes: bytes(item('<xi:include href="nowhere.xml"/>')),
    });
    expect(cp.finalizePackage(pkg).some((m) => m.code === 'cp.reference-unresolved')).toBe(true);
  });

  it('a dependency on a fragment goes at save when the include is gone, and stays while it is there', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    const body = '<xi:include href="../fragments/f1.xml"/>';
    cp.importFile(pkg, { path: 'items/q1.xml', bytes: bytes(item(body)) });
    const f = cp.importFile(pkg, {
      path: 'fragments/f1.xml',
      bytes: bytes(`<div xmlns="${NS}"><p>shared</p></div>`),
    });
    cp.finalizePackage(pkg);
    expect(resource(pkg, 'items/q1.xml')?.dependencies).toEqual([f.identifier]);
    // the author removes the include
    pkg.files.set('items/q1.xml', bytes(item('<p>no include</p>')));
    const messages = cp.finalizePackage(pkg);
    expect(resource(pkg, 'items/q1.xml')?.dependencies).toEqual([]);
    expect(messages.find((m) => m.code === 'cp.dependency-removed')?.params).toMatchObject({
      on: f.identifier,
      reason: 'unreferenced',
    });
    // and when the include comes back, so does the dependency
    pkg.files.set('items/q1.xml', bytes(item(body)));
    cp.finalizePackage(pkg);
    expect(resource(pkg, 'items/q1.xml')?.dependencies).toEqual([f.identifier]);
  });

  it('importFile keeps the dependency it was asked for, although the include is not written yet', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    cp.importFile(pkg, { path: 'items/q1.xml', bytes: bytes(item('<p>x</p>')) });
    const owner = resource(pkg, 'items/q1.xml')?.identifier as string;
    const f = cp.importFile(pkg, {
      path: 'fragments/f1.xml',
      bytes: bytes(`<div xmlns="${NS}"><p>shared</p></div>`),
      dependencyOf: owner,
    });
    expect(resource(pkg, 'items/q1.xml')?.dependencies).toEqual([f.identifier]);
    // the next save, before the include is there, drops it: nothing says the document needs it
    cp.finalizePackage(pkg);
    expect(resource(pkg, 'items/q1.xml')?.dependencies).toEqual([]);
  });
});
