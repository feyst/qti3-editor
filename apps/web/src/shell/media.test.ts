// @vitest-environment jsdom
import { createPackageData, textFile } from '@qti3-editor/platform';
import { cp } from '@qti3-editor/qti-model';
import { describe, expect, it, vi } from 'vitest';
import {
  createMediaResolver,
  createMediaShelf,
  mediaPathFor,
  packageDataWithMedia,
  previewMedia,
  readablePath,
  safeFileName,
  withResolvedMedia,
} from './media';

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q1" title="Plant" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p><img src="images/plant.png" alt="A plant" width="600" height="380"/></p></qti-item-body>
</qti-assessment-item>`;
const PNG = new Uint8Array([137, 80, 78, 71]);

describe('a chosen picture becomes a file of the package (user test #6)', () => {
  it('goes to images/ next to the item, with a relative src', () => {
    expect(mediaPathFor([], 'qe-item.xml', 'plant.png')).toEqual({
      path: 'images/plant.png',
      href: 'images/plant.png',
    });
    expect(mediaPathFor([], 'items/q1.xml', 'plant.png')).toEqual({
      path: 'items/images/plant.png',
      href: 'images/plant.png',
    });
  });

  it('never overwrites: a taken name gets -2, -3, also when only the capitals differ', () => {
    expect(mediaPathFor(['images/plant.png'], 'q.xml', 'plant.png').path).toBe(
      'images/plant-2.png',
    );
    expect(
      mediaPathFor(['images/Plant.PNG', 'images/plant-2.png'], 'q.xml', 'plant.png').path,
    ).toBe('images/plant-3.png');
    const shelf = createMediaShelf();
    expect(shelf.add('d', 'q.xml', 'plant.png', PNG, [])).toBe('images/plant.png');
    expect(shelf.add('d', 'q.xml', 'plant.png', PNG, [])).toBe('images/plant-2.png');
    expect([...shelf.files('d').keys()]).toEqual(['images/plant.png', 'images/plant-2.png']);
  });

  it('keeps a space in the name and writes it as %20; folders and odd characters go', () => {
    expect(mediaPathFor([], 'q.xml', 'my plant.png').href).toBe('images/my%20plant.png');
    expect(safeFileName('C:\\pictures\\a:b?.png')).toBe('a-b-.png');
    expect(safeFileName('...')).toBe('picture');
  });

  it('on save the manifest lists the picture with the item; a replaced one is left out', () => {
    const data = createPackageData([textFile('qe-item.xml', ITEM)]);
    const { data: out } = packageDataWithMedia(
      data,
      'qe-item.xml',
      new Map([
        ['images/plant.png', PNG],
        ['images/replaced.png', PNG],
      ]),
    );
    const paths = out.files.map((f) => f.path).sort();
    expect(paths).toEqual(['images/plant.png', 'imsmanifest.xml', 'qe-item.xml']);
    const manifest = new TextDecoder().decode(
      out.files.find((f) => f.path === 'imsmanifest.xml')?.bytes,
    );
    expect(manifest).toMatch(/<file href="images\/plant.png"\s*\/>/);
    expect(manifest).toMatch(/href="qe-item.xml"/);
  });

  it('without pictures the files stay as they are', () => {
    const data = createPackageData([textFile('qe-item.xml', ITEM)]);
    expect(packageDataWithMedia(data, 'qe-item.xml', new Map()).data).toBe(data);
  });
});

const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="exam" title="Exam">
  <qti-test-part identifier="p1" navigation-mode="nonlinear" submission-mode="individual">
    <qti-assessment-section identifier="s1" title="S" visible="true">
      <qti-rubric-block view="candidate"><p><img src="../images/plant.png" alt="A plant"/></p></qti-rubric-block>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;

describe('Save never drops a file (impl§6.2): a package whose manifest lacks the resource of the test', () => {
  const shelf = new Map([['images/plant.png', PNG]]);
  const manifestOf = (files: readonly { path: string; bytes: Uint8Array }[]) =>
    new TextDecoder().decode(files.find((f) => f.path === 'imsmanifest.xml')?.bytes);

  it('[impl§6.2] a bare <manifest/> keeps the picture of the test among the files', () => {
    const data = createPackageData([
      textFile('imsmanifest.xml', '<manifest/>'),
      textFile('tests/exam.xml', TEST),
    ]);
    const { data: out } = packageDataWithMedia(data, 'tests/exam.xml', shelf);
    expect(out.files.map((f) => f.path).sort()).toEqual([
      'images/plant.png',
      'imsmanifest.xml',
      'tests/exam.xml',
    ]);
  });

  it('[impl§6.2.1] a manifest without the resource of the test gets one, with the picture as its file', () => {
    const empty = cp.toPackageData(cp.createPackage({ identifier: 'P' })).data.files;
    const data = createPackageData([...empty, textFile('tests/exam.xml', TEST)]);
    const { data: out } = packageDataWithMedia(data, 'tests/exam.xml', shelf);
    const manifest = manifestOf(out.files);
    expect(manifest).toMatch(/type="imsqti_test_xmlv3p0"/);
    expect(manifest).toMatch(/href="tests\/exam.xml"/);
    expect(manifest).toMatch(/<file href="images\/plant.png"\s*\/>/);
    expect(out.files.some((f) => f.path === 'images/plant.png')).toBe(true);
  });
});

describe('one resolver for what the screen loads (user test #6, step 2)', () => {
  const files = new Map([['items/images/plant.png', PNG]]);
  const revoked: string[] = [];
  const make = () => {
    let n = 0;
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:test/${String((n += 1))}`);
    revoked.length = 0;
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation((url) => {
      revoked.push(url);
    });
    return createMediaResolver(() => ({ itemPath: 'items/q1.xml', file: (p) => files.get(p) }));
  };

  it('a package file becomes one blob URL; a URL or a missing file stays as it is', () => {
    const resolve = make();
    expect(resolve('images/plant.png')).toBe('blob:test/1');
    expect(resolve('images/plant.png')).toBe('blob:test/1');
    expect(resolve('https://example.org/plant.png')).toBe('https://example.org/plant.png');
    expect(resolve('images/gone.png')).toBe('images/gone.png');
  });

  it('new bytes for the same path get a new URL and the old one is revoked', () => {
    const resolve = make();
    expect(resolve('images/plant.png')).toBe('blob:test/1');
    files.set('items/images/plant.png', new Uint8Array([1]));
    expect(resolve('images/plant.png')).toBe('blob:test/2');
    expect(revoked).toEqual(['blob:test/1']);
  });

  it('the XML for the preview gets the blob URLs; the item keeps its paths', () => {
    const xml = withResolvedMedia(ITEM, (src) => (src === 'images/plant.png' ? 'blob:x' : src));
    expect(xml).toContain('src="blob:x"');
    expect(ITEM).toContain('src="images/plant.png"');
    expect(withResolvedMedia(ITEM, (src) => src)).toBe(ITEM);
  });
});

describe('an object of the package in the preview (ADR 0071)', () => {
  const withBody = (body: string) =>
    ITEM.replace(/<qti-item-body>.*<\/qti-item-body>/, `<qti-item-body>${body}</qti-item-body>`);
  const resolve = (src: string) => (src.startsWith('media/') ? `blob:${src}` : src);

  it('[asi-3.0.1:img | asi-3.0.1:object] a picture as object becomes an img with its fallback text as alt (info§5.68.5)', () => {
    const xml = withResolvedMedia(
      withBody(
        '<p><object data="media/leaf.png" type="image/png" width="20" xml:lang="nl">A  leaf</object></p>',
      ),
      resolve,
    );
    const img = new DOMParser()
      .parseFromString(xml, 'application/xml')
      .getElementsByTagName('img')[0];
    expect(img?.namespaceURI).toBe('http://www.imsglobal.org/xsd/imsqtiasi_v3p0');
    expect(img?.getAttribute('src')).toBe('blob:media/leaf.png');
    expect(img?.getAttribute('alt')).toBe('A leaf');
    expect(img?.getAttribute('width')).toBe('20');
    expect(img?.getAttributeNS('http://www.w3.org/XML/1998/namespace', 'lang')).toBe('nl');
    expect(xml).not.toContain('<object');
  });

  it('[asi-3.0.1:object] the preview hears which pictures it shows as img; an object that only loses its data is not one', () => {
    const { pictures } = previewMedia(
      withBody(
        '<p><object data="media/leaf.png" type="image/png">A leaf</object><object data="media/page.html" type="text/html">A page</object></p>',
      ),
      resolve,
    );
    expect(pictures).toEqual(['media/leaf.png']);
    expect(previewMedia(ITEM, (src) => src).pictures).toEqual([]);
  });

  it('[asi-3.0.1:object] the preview hears which objects of the package it does not show; a picture or an address outside is not one', () => {
    const { objects } = previewMedia(
      withBody(
        '<p><object data="media/leaf.png" type="image/png">A leaf</object><object data="media/page.html" type="text/html">A page</object><object data="https://example.org/a.html" type="text/html">Away</object></p>',
      ),
      resolve,
    );
    expect(objects).toEqual(['media/page.html']);
    expect(previewMedia(ITEM, (src) => src).objects).toEqual([]);
  });

  it('[asi-3.0.1:object] any other object of the package does not load: no data, the fallback shows', () => {
    for (const object of [
      '<object data="media/page.html" type="text/html">A page</object>',
      '<object data="media/leaf.png" type="image/png"><img src="media/leaf.png" alt="A leaf"/></object>',
    ]) {
      const xml = withResolvedMedia(withBody(`<p>${object}</p>`), resolve);
      expect(xml).toContain('<object');
      expect(xml).not.toContain('data="');
    }
  });

  it('[asi-3.0.1:object] an object from outside the package stays as it was', () => {
    const item = withBody(
      '<p><object data="https://example.org/a.png" type="image/png">A</object></p>',
    );
    expect(withResolvedMedia(item, resolve)).toBe(item);
  });
});

describe('a package address as the author reads it (desktop walkthrough L6)', () => {
  it('decodes each part; a part that is no valid escape or holds an escaped slash stays', () => {
    expect(readablePath('images/river%20map%20%C3%A9.png')).toBe('images/river map é.png');
    expect(readablePath('images/100%.png')).toBe('images/100%.png');
    expect(readablePath('a%2Fb/c.png')).toBe('a%2Fb/c.png');
  });
});
