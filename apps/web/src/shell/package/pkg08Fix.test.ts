import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { convertPackage } from '@qti3-editor/qti-import';
import { cp } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage } from '@qti3-editor/platform';
import { describe, expect, it } from 'vitest';
import { attentionOf, resetCheckup } from './attention';
import { applyFix } from './fixes';
import { indexPackage } from './lines';

/**
 * PKG-08 (ADR 0069) in "Not right yet": the official CAT packages have nine questions with one
 * identifier. "Give each question the identifier of its reference" changes the question files and
 * the manifest in one go, and afterwards the package says nothing about PKG-08 or TEST-10.
 */
const DIR = join(import.meta.dirname, '../../../../../spec/examples-qti2/qtiv2p2-examples/CAT');
const PACKAGES = ['CAT_Test01_Adaptive_CitoCat', 'CAT_Test01_Adaptive_EchoAdapt'];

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

const attention = (p: cp.QtiPackage) => {
  resetCheckup();
  return attentionOf(p, indexPackage(p));
};

describe('[info§2.2 | info§4.1.1] the CAT packages: one step for the shared identifiers', () => {
  it.each(PACKAGES)('%s: after the fix no PKG-08 and no TEST-10 are left', (name) => {
    const p = converted(name);
    const before = attention(p).flat;
    const note = before.find((a) => a.rule === 'PKG-08');
    expect(note, 'a PKG-08 note').toBeDefined();
    const fix = note?.fixes.find((f) => f.id === 'rule' && f.fixId === 'use-ref-identifiers');
    expect(fix, 'the fix is offered').toBeDefined();
    if (!fix) return;
    const before_ = new Map(p.files);
    const changed = applyFix(p, indexPackage(p), fix);
    // Per question file only the identifier attribute differs (round trip); nothing else is touched.
    for (const [path, bytes] of p.files) {
      const old = before_.get(path);
      if (!old || cp.bytesToText(old) === cp.bytesToText(bytes) || path === 'imsmanifest.xml')
        continue;
      const strip = (b: Uint8Array) =>
        cp.bytesToText(b).replace(/(<qti-assessment-item\b[^>]*?\sidentifier=")[^"]*"/, '$1"');
      expect(strip(bytes), path).toBe(strip(old));
    }
    expect(changed.changed).toBe(true);
    const rules = attention(p).flat.map((a) => a.rule);
    expect(rules).not.toContain('PKG-08');
    expect(rules).not.toContain('TEST-10');
    expect(rules).not.toContain('PKG-04');
  });
});
