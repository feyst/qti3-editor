/**
 * Paths of PCI modules (impl§3.7.12.2): "QTI content package relative", without a file extension.
 * Packages that write them relative to the item, or with `.js`, keep working.
 */
import { describe, expect, it } from 'vitest';
import { cp, createItem, parseDocument, serializeXml, writePackage } from '../src';
import { validateXsd } from './helpers/validate';

const dec = (b: Uint8Array | undefined): string => cp.bytesToText(b as Uint8Array);

const itemXml = (path: string, attributes = ''): string =>
  `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q1" title="q" time-dependent="false" xml:lang="en"><qti-response-declaration identifier="R" cardinality="single" base-type="string"/><qti-item-body><qti-portable-custom-interaction response-identifier="R" custom-interaction-type-identifier="urn:x:y" module="likert"><qti-interaction-modules><qti-interaction-module id="likert" primary-path="${path}"${attributes}/></qti-interaction-modules><qti-interaction-markup/></qti-portable-custom-interaction></qti-item-body></qti-assessment-item>`;

const refs = (xml: string, has: string[]): string[] =>
  cp.documentReferences(parseDocument(xml), 'items/q1.xml', (p) => has.includes(p)).media;

function build(path: string, file: string): cp.QtiPackage {
  const pkg = cp.createPackage({ identifier: 'PKG' });
  cp.addFile(pkg, file, new Uint8Array([1]));
  cp.addItem(pkg, createItem({ identifier: 'q1', title: 'q', lang: 'en' }), {
    path: 'items/q1.xml',
  });
  pkg.files.set('items/q1.xml', new TextEncoder().encode(itemXml(path)));
  cp.finalizePackage(pkg);
  return pkg;
}

describe('PCI module paths (impl§3.7.12.2)', () => {
  it('[impl§3.7.12.2] resolves a package-relative path without extension to the .js file', () => {
    expect(refs(itemXml('modules/likert'), ['modules/likert.js'])).toEqual(['modules/likert.js']);
    expect(refs(itemXml('modules/likert.js'), ['modules/likert.js'])).toEqual([
      'modules/likert.js',
    ]);
  });

  it('reads a path relative to the item when only that file exists', () => {
    expect(refs(itemXml('modules/likert'), ['items/modules/likert.js'])).toEqual([
      'items/modules/likert.js',
    ]);
    expect(refs(itemXml('../modules/likert.js'), ['modules/likert.js'])).toEqual([
      'modules/likert.js',
    ]);
  });

  it('leaves an address on the internet alone', () => {
    expect(refs(itemXml('https://example.com/likert'), [])).toEqual([]);
  });

  it('[impl§6.2.10] a module gets a webcontent resource the item depends on', async () => {
    const pkg = build('modules/likert', 'modules/likert.js');
    const resources = cp.getResources(pkg.manifest.root);
    const module = resources.find((r) => r.files.includes('modules/likert.js'));
    const item = resources.find((r) => r.files.includes('items/q1.xml'));
    expect(module?.type).toBe('webcontent');
    expect(item?.files).toEqual(['items/q1.xml']);
    expect(item?.dependencies).toContain(module?.identifier);
    cp.finalizePackage(pkg);
    expect(cp.getResources(pkg.manifest.root)).toHaveLength(resources.length);
    const out = writePackage(pkg);
    const results = await validateXsd({
      manifest: dec(out.files.get('imsmanifest.xml')),
      item: dec(out.files.get('items/q1.xml')),
    });
    expect([results['manifest']?.valid, results['item']?.valid]).toEqual([true, true]);
  });

  it('keeps the way a path is written when the file moves', () => {
    const pkg = build('modules/likert', 'modules/likert.js');
    cp.renameFile(pkg, 'modules/likert.js', 'modules/scale.js');
    expect(dec(pkg.files.get('items/q1.xml'))).toContain('primary-path="modules/scale"');
    const own = build('modules/likert.js', 'items/modules/likert.js');
    cp.renameFile(own, 'items/modules/likert.js', 'items/modules/scale.js');
    expect(dec(own.files.get('items/q1.xml'))).toContain('primary-path="modules/scale.js"');
  });

  it('takes a reference without extension out with its file', () => {
    const doc = parseDocument(itemXml('modules/likert'));
    expect(cp.removeReferences(doc, 'items/q1.xml', 'modules/likert.js')).toBe(1);
    expect(serializeXml(doc)).not.toContain('qti-interaction-modules');
  });
});
