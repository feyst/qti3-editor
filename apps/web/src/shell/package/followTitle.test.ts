import { describe, expect, it } from 'vitest';
import { createPackageData, textFile } from '@qti3-editor/platform';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { followAllTitles } from './followTitle';

const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';
const xml = (id: string, title: string): string =>
  `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item ${NS} identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`;

const build = () => {
  const pkg = cp.createPackage({ identifier: 'P' });
  cp.addItem(pkg, parseItem(xml('q1', 'Tides')), { path: 'items/q1.xml' });
  cp.addItem(pkg, parseItem(xml('q2', 'Waves')), { path: 'items/q2.xml' });
  return createPackageData(cp.toPackageData(pkg).data.files);
};

/** The LOM titles in the manifest, in order of the resources. */
const labels = (data: ReturnType<typeof build>): string[] => {
  const manifest = data.files.find((f) => f.path === 'imsmanifest.xml');
  const text = manifest ? cp.bytesToText(manifest.bytes) : '';
  return [...text.matchAll(/<lom:string[^>]*>([^<]*)<\/lom:string>/g)].map((m) => m[1] ?? '');
};

describe('[ADR 0013] followAllTitles keeps the label of every item in step with its title', () => {
  it('renames the label of each item whose file got another title, however it got it (Replace all, another tab)', () => {
    const before = build();
    const after = createPackageData(
      before.files.map((f) =>
        f.path === 'items/q1.xml'
          ? textFile(f.path, xml('q1', 'Currents'))
          : f.path === 'items/q2.xml'
            ? textFile(f.path, xml('q2', 'Breakers'))
            : f,
      ),
    );
    const out = followAllTitles(before, after);
    expect(labels(out)).toEqual(['Currents', 'Breakers']);
    expect(labels(before)).toEqual(['Tides', 'Waves']);
  });

  it('leaves a package alone when no title changed, and a label of its own', () => {
    const before = build();
    expect(followAllTitles(before, before)).toBe(before);
    expect(followAllTitles(null, before)).toBe(before);
  });
});

describe('[ADR 0013] a change of the language of an item moves its label along', () => {
  it('tags the label title with the new language', () => {
    const tagged = build();
    const before = createPackageData(
      tagged.files.map((f) =>
        f.path === 'imsmanifest.xml'
          ? textFile(
              f.path,
              cp.bytesToText(f.bytes).replaceAll('<lom:string>', '<lom:string language="en">'),
            )
          : f,
      ),
    );
    const after = createPackageData(
      before.files.map((f) =>
        f.path === 'items/q1.xml'
          ? textFile(f.path, xml('q1', 'Tides').replace('xml:lang="en"', 'xml:lang="nl"'))
          : f,
      ),
    );
    const manifest = followAllTitles(before, after).files.find((f) => f.path === 'imsmanifest.xml');
    const text = manifest ? cp.bytesToText(manifest.bytes) : '';
    expect(text).toContain('<lom:string language="nl">Tides</lom:string>');
    expect(text).toContain('<lom:string language="en">Waves</lom:string>');
  });
});
