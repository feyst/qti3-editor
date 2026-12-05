import { describe, expect, it } from 'vitest';
import { cp } from '../src';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (id: string, extra = '', body = '<p>x</p>'): Uint8Array =>
  cp.textToBytes(
    `<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${id}" adaptive="false" time-dependent="false">${extra}<qti-item-body>${body}</qti-item-body></qti-assessment-item>`,
  );

function make(): cp.QtiPackage {
  const pkg = cp.createPackage({ identifier: 'P' });
  cp.addFile(
    pkg,
    'stim.xml',
    cp.textToBytes(
      `<qti-assessment-stimulus xmlns="${NS}" identifier="s" title="s"><qti-stimulus-body><img src="pic.png" alt=""/></qti-stimulus-body></qti-assessment-stimulus>`,
    ),
  );
  cp.addFile(
    pkg,
    'a.xml',
    item('a', '<qti-assessment-stimulus-ref identifier="s" href="stim.xml"/>'),
  );
  cp.addFile(
    pkg,
    'b.xml',
    item(
      'b',
      '<qti-companion-materials-info><qti-calculator><qti-calculator-type>basic</qti-calculator-type></qti-calculator></qti-companion-materials-info>',
    ),
  );
  cp.addFile(pkg, 'c.xml', item('c', '', '<p><img src="own.png" alt=""/></p>'));
  return pkg;
}

describe('itemsUsing and usageViews (ADR 0050, ADR 0051)', () => {
  it('itemsUsing gives the items that use a target and those that do not, in package order', () => {
    const r = cp.itemsUsing(make(), 'stim.xml');
    expect(r).toEqual({ items: ['a.xml'], count: 1, without: ['b.xml', 'c.xml'], withoutCount: 2 });
    expect(cp.itemsUsing(make(), { material: 'qti-calculator' }).items).toEqual(['b.xml']);
  });

  it('usageViews counts every view from one parse, and agrees with usedBy', () => {
    const pkg = make();
    const views = cp.usageViews(pkg);
    const byId = Object.fromEntries(views.map((v) => [v.id, v.count]));
    expect(byId).toEqual({
      all: 3,
      'no-shared-text': 2,
      'shared-text:stim.xml': 1,
      'material:qti-calculator': 1,
      'media:pic.png': 1,
      'media:own.png': 1,
    });
    for (const v of views.filter((x) => x.target !== undefined && x.kind !== 'material'))
      expect(cp.usedBy(pkg, v.target as string).count).toBe(v.count);
  });

  it('an empty package has only the all view, with 0', () => {
    expect(cp.usageViews(cp.createPackage({ identifier: 'P' }))).toEqual([
      { id: 'all', kind: 'all', items: [], count: 0 },
    ]);
  });
});

describe('parsedDocuments (a file is parsed once while its bytes stay the same)', () => {
  it('returns the same document for the same bytes, and a new one for new bytes', () => {
    const pkg = make();
    const a = cp.parsedDocuments(pkg).get('a.xml');
    expect(a).toBeDefined();
    expect(cp.parsedDocuments(pkg).get('a.xml')).toBe(a);
    cp.usageViews(pkg);
    expect(cp.parsedDocuments(pkg).get('a.xml')).toBe(a);
    pkg.files.set('a.xml', item('a2'));
    const b = cp.parsedDocuments(pkg).get('a.xml');
    expect(b).not.toBe(a);
    expect(b?.root.attributes['identifier']).toBe('a2');
    // the counts follow the edit
    expect(cp.itemsUsing(pkg, 'stim.xml').count).toBe(0);
  });

  it('a package of 1500 files answers the views from one parse', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    for (let i = 0; i < 1500; i++)
      cp.addFile(pkg, `i${String(i)}.xml`, item(`q${String(i)}`, '', '<p>x</p>'));
    const t0 = performance.now();
    cp.usageViews(pkg);
    const first = performance.now() - t0;
    const t1 = performance.now();
    for (let i = 0; i < 10; i++) cp.usageViews(pkg);
    const again = (performance.now() - t1) / 10;
    expect(cp.usageViews(pkg)[0]?.count).toBe(1500);
    // generous: a repeat is far cheaper than the first call
    expect(again).toBeLessThan(first);
  });
});
