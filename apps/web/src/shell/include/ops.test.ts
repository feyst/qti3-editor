import { cp, parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { fragmentFiles, importFragment, relativeHref, targetOf } from './ops';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const bytes = (xml: string) => new TextEncoder().encode(xml);

function pkg(): cp.QtiPackage {
  const p = cp.createPackage({ identifier: 'PKG' });
  cp.addItem(
    p,
    parseItem(
      `<qti-assessment-item xmlns="${NS}" identifier="q1" title="Q" adaptive="false" time-dependent="false"><qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`,
    ),
    { path: 'items/q1.xml' },
  );
  return p;
}

describe('include operations (ADR 0019)', () => {
  it('writes the href relative to the document, with %20 for a space', () => {
    expect(relativeHref('items/q1.xml', 'fragments/a b.xml')).toBe('../fragments/a%20b.xml');
    expect(relativeHref('items/q1.xml', 'items/part.xml')).toBe('part.xml');
    expect(relativeHref('q1.xml', 'fragments/a.xml')).toBe('fragments/a.xml');
    expect(targetOf('items/q1.xml', '../fragments/a%20b.xml')).toBe('fragments/a b.xml');
  });

  it('imports a fragment as a resource and a dependency of the document', () => {
    const p = pkg();
    const done = importFragment(
      p,
      'items/q1.xml',
      'fragments/n.xml',
      bytes(`<p xmlns="${NS}">n</p>`),
    );
    expect(done.ok).toBe(true);
    expect([...done.files.keys()].sort()).toEqual(['fragments/n.xml', 'imsmanifest.xml']);
    expect(fragmentFiles(p).map((f) => f.path)).toEqual(['fragments/n.xml']);
    const q1 = cp.getResources(p.manifest.root).find((r) => r.href === 'items/q1.xml');
    expect(q1?.dependencies).toHaveLength(1);
  });

  it('refuses a file that is not a fragment', () => {
    const p = pkg();
    const done = importFragment(p, 'items/q1.xml', 'x.xml', bytes('<note/>'));
    expect(done.ok).toBe(false);
    expect(done.messages[0]?.code).toBe('include.not-fragment');
    expect(fragmentFiles(p)).toHaveLength(0);
  });
});
