import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { convertPackage } from '@qti3-editor/qti-import';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage } from '@qti3-editor/platform';
import { describe, expect, it } from 'vitest';
import { fixText } from '../margin/texts';
import { attentionOf, resetCheckup, type Attention } from './attention';
import { indexPackage } from './lines';

/**
 * Woordenlijst rule 3 and 4 in "Not right yet" after importing the official CAT package (walkthrough
 * NL 26 Dec, M4): a question is named by its title, identifiers and element names only with
 * "Show QTI names".
 */
const DIR = join(import.meta.dirname, '../../../../../spec/examples-qti2/qtiv2p2-examples/CAT');

// The corpus is not committed: get it when this checkout lacks it, never skip.
execFileSync(process.execPath, [join(DIR, '../../../tools/ensure-qti2.mjs')], {
  stdio: 'inherit',
});

function converted(name: string): cp.QtiPackage {
  const zip = join(DIR, name, `${name}.zip`);
  const data = unzipPackage(new Uint8Array(readFileSync(zip)));
  const result = convertPackage(new Map(data.files.map((f) => [f.path, f.bytes])));
  if (!result.files) throw new Error('not converted');
  const opened = cp.openPackageData(
    createPackageData([...result.files].map(([path, bytes]) => ({ path, bytes }))),
  ).opened?.package;
  if (!opened) throw new Error('not opened');
  return opened;
}

const attention = (p: cp.QtiPackage, qti = false) => {
  resetCheckup();
  return attentionOf(p, indexPackage(p), qti).flat;
};

const IDENTIFIER = /i\d{12,}|item-ref|assessment-section/;

const words = (a: Attention): string =>
  [a.text, a.place, ...a.fixes.map((f) => ('label' in f ? f.label : ''))].join(' | ');

describe('[info§4.1.1 | ADR 0051] the warnings of an imported CAT package, in teacher words', () => {
  it('[info§4.1.1] names the item by its title, without identifiers', () => {
    const p = converted('CAT_Test01_Adaptive_CitoCat');
    const list = attention(p).filter((a) => a.severity === 'warning');
    expect(list.length).toBeGreaterThan(0);
    for (const a of list) expect(words(a)).not.toMatch(IDENTIFIER);
    const ref = list.find((a) => a.rule === 'TEST-10');
    expect(ref?.text).toMatch(/item "CAT\d\d"/);
  });

  it('[info§4.1.1] keeps the identifiers with Show QTI names', () => {
    const p = converted('CAT_Test01_Adaptive_CitoCat');
    const ref = attention(p, true).find((a) => a.rule === 'TEST-10');
    expect(ref?.text).toMatch(/i\d{12,}/);
    expect(ref?.place).toMatch(/^item-ref i\d{12,}$/);
  });
});

describe('[md§2.7.1.1] PKG-04, the identifier in the packing list, in teacher words', () => {
  const mismatched = (): cp.QtiPackage => {
    const p = cp.createPackage({ identifier: 'PKG-p4' });
    cp.addItem(
      p,
      parseItem(
        `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="in-the-file" title="Rivers" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p>Q</p></qti-item-body></qti-assessment-item>`,
      ),
      { path: 'items/a.xml' },
    );
    cp.finalizePackage(p);
    const resource = cp.getResources(p.manifest.root).find((r) => r.href === 'items/a.xml');
    if (!resource) throw new Error('no resource');
    cp.setLom(p, { resource: resource.identifier }, { identifiers: [{ entry: 'in-the-list' }] });
    return p;
  };

  it('[md§2.7.1.1] shows neither identifier, in the report or on its button', () => {
    const report = attention(mismatched()).find((a) => a.rule === 'PKG-04');
    expect(report).toBeDefined();
    expect(words(report as Attention)).not.toMatch(/in-the-(file|list)/);
    // Its button is on the page of the item (the margin).
    expect(fixText('fix.PKG-04.use-metadata-identifier', { value: 'in-the-list' })).not.toContain(
      'in-the-list',
    );
  });

  it('[md§2.7.1.1] keeps both with Show QTI names', () => {
    const report = attention(mismatched(), true).find((a) => a.rule === 'PKG-04');
    expect(report?.text).toContain('"in-the-list"');
    expect(report?.text).toContain('"in-the-file"');
  });
});
