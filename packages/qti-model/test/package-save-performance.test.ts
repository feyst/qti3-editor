/* eslint-disable @typescript-eslint/restrict-template-expressions -- numbers in generated test XML */
import { describe, expect, it, vi } from 'vitest';
import { cp, parseDocument } from '../src';
import { loadFactor } from './helpers/load-factor';

const ITEMS = 500;
const MEDIA = 400;
const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';
const itemXml = (n: number): string =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item ${NS} identifier="q${n}" title="Question ${n}" adaptive="false" time-dependent="false" xml:lang="nl"><qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration><qti-item-body><p>Question ${n} <img src="../media/m${n % MEDIA}.png" alt="figure"/></p><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-prompt>Pick one</qti-prompt><qti-simple-choice identifier="A">One</qti-simple-choice><qti-simple-choice identifier="B">Two</qti-simple-choice></qti-choice-interaction></qti-item-body><qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/></qti-assessment-item>`;

/** Pseudo-random bytes: they do not compress, like a png or a jpg. */
function noise(n: number, seed: number): Uint8Array {
  const out = new Uint8Array(n);
  let x = seed * 2654435761 + 1;
  for (let i = 0; i < n; i++) {
    x = (x * 1664525 + 1013904223) >>> 0;
    out[i] = x >>> 24;
  }
  return out;
}

export function bigPackage(): cp.QtiPackage {
  const pkg = cp.createPackage({ identifier: 'BIG' });
  for (let n = 0; n < ITEMS; n++)
    cp.addItem(pkg, parseDocument(itemXml(n)) as never, { path: `items/q${n}.xml` });
  for (let m = 0; m < MEDIA; m++) cp.addFile(pkg, `media/m${m}.png`, noise(30_000, m));
  cp.finalizePackage(pkg);
  return pkg;
}

const equal = (a: Uint8Array, b: Uint8Array): boolean =>
  a.length === b.length && a.every((x, i) => x === b[i]);

describe('a package of 500 items and 400 media files (save and open)', () => {
  const pkg = bigPackage();

  it('saves in a time that does not grow with the media, and gives the same bytes every time', () => {
    const load = loadFactor();
    cp.toPackageData(pkg); // the first save reads every document once
    const s = performance.now();
    const again = cp.toPackageData(pkg);
    const ms = performance.now() - s;
    // 1.2 s before documents were kept, media was decoded as text and every media file was looked up in every resource; about 0.15 s after
    expect(ms).toBeLessThan(250 * load);
    const first = cp.toPackageData(pkg);
    expect(again.data.files.map((f) => f.path)).toEqual(first.data.files.map((f) => f.path));
    for (const [i, f] of again.data.files.entries())
      expect(equal(f.bytes, (first.data.files[i] as { bytes: Uint8Array }).bytes)).toBe(true);
  });

  it('does not read media as text, nor read a document that did not change, when it saves', () => {
    cp.toPackageData(pkg);
    const xmlBytes = [...pkg.files]
      .filter(([p]) => p.endsWith('.xml'))
      .reduce((n, [, b]) => n + b.length, 0);
    const decode = vi.spyOn(TextDecoder.prototype, 'decode');
    try {
      cp.toPackageData(pkg);
      const decoded = decode.mock.calls.reduce(
        (n, [input]) => n + ((input as Uint8Array | undefined)?.length ?? 0),
        0,
      );
      // the xml documents once (the schema location check); media (12 MB) never
      expect(decoded).toBeLessThan(xmlBytes * 1.5);
    } finally {
      decode.mockRestore();
    }
  });

  it('writes the same bytes as a package that was opened from the same files (no stale cache)', () => {
    const saved = cp.toPackageData(pkg).data;
    const reopened = cp.openPackageData(saved).opened?.package as cp.QtiPackage;
    const resaved = cp.toPackageData(reopened).data;
    const byPath = new Map(resaved.files.map((f) => [f.path, f.bytes]));
    expect(byPath.size).toBe(saved.files.length);
    for (const f of saved.files)
      expect(equal(f.bytes, byPath.get(f.path) as Uint8Array)).toBe(true);
  });

  it('a changed document is read again, not taken from the cache', () => {
    const copy: cp.QtiPackage = { manifest: pkg.manifest, files: new Map(pkg.files) };
    cp.finalizePackage(copy);
    const path = 'items/q3.xml';
    const text = cp.bytesToText(copy.files.get(path) as Uint8Array);
    copy.files.set(path, cp.textToBytes(text.replace('../media/m3.png', '../media/m17.png')));
    const messages = cp.finalizePackage(copy);
    const deps = cp.getResources(copy.manifest.root).find((r) => r.identifier.endsWith('q3'));
    expect(deps?.dependencies.length).toBeGreaterThan(0);
    expect(messages.length).toBeGreaterThan(0);
  });

  it('a document changed in place (against the rule) is still read again', () => {
    const copy: cp.QtiPackage = { manifest: pkg.manifest, files: new Map(pkg.files) };
    cp.finalizePackage(copy);
    const path = 'items/q5.xml';
    const own = new Uint8Array(copy.files.get(path) as Uint8Array); // our own array: the shared one is not touched
    copy.files.set(path, own);
    cp.finalizePackage(copy); // cached under `own`
    const text = cp.bytesToText(own);
    const edited = cp.textToBytes(text.replace('m5.png', 'm6.png')); // same length
    expect(edited.length).toBe(own.length);
    own.set(edited);
    cp.finalizePackage(copy);
    const all = cp.getResources(copy.manifest.root);
    const q5 = all.find((x) => x.identifier.endsWith('q5'));
    const media = new Set(
      (q5?.dependencies ?? []).flatMap((d) => all.find((x) => x.identifier === d)?.files ?? []),
    );
    expect(media.has('media/m6.png')).toBe(true);
  });

  it('opens in a time that stays low', () => {
    const load = loadFactor();
    const data = cp.toPackageData(pkg).data;
    const s = performance.now();
    expect(cp.openPackageData(data).opened).toBeDefined();
    expect(performance.now() - s).toBeLessThan(600 * load);
  });
});
