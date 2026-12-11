import { describe, expect, it } from 'vitest';
import { zipSync } from 'fflate';
import { unzipPackage, zipPackage } from './core/package-data';

describe('zipping a package with many media files', () => {
  const noise = (n: number, seed: number): Uint8Array => {
    const out = new Uint8Array(n);
    let x = seed + 1;
    for (let i = 0; i < n; i++) {
      x = (x * 1664525 + 1013904223) >>> 0;
      out[i] = x >>> 24;
    }
    return out;
  };
  const files = [
    ...Array.from({ length: 150 }, (_, i) => ({
      path: `media/m${String(i)}.png`,
      bytes: noise(30_000, i),
    })),
    ...Array.from({ length: 100 }, (_, i) => ({
      path: `items/q${String(i)}.xml`,
      bytes: new TextEncoder().encode(`<item n="${String(i)}">${'<p>text</p>'.repeat(200)}</item>`),
    })),
  ];

  it('stores what is compressed already: faster than deflating it again, the same files come back', () => {
    const entries: Record<string, Uint8Array> = {};
    for (const f of files) entries[f.path] = f.bytes;
    // measured against deflating everything on the same machine, so a busy machine does not fail it
    const t0 = performance.now();
    zipSync(entries, { level: 6 });
    const deflateAll = performance.now() - t0;
    const t1 = performance.now();
    const zip = zipPackage({ files });
    const mine = performance.now() - t1;
    expect(mine).toBeLessThan(deflateAll * 0.6);
    const back = unzipPackage(zip);
    expect(back.files.length).toBe(files.length);
    for (const f of files) {
      const got = back.files.find((g) => g.path === f.path)?.bytes;
      expect(got && got.length === f.bytes.length && got.every((b, i) => b === f.bytes[i])).toBe(
        true,
      );
    }
  });

  it('still compresses the xml', () => {
    const xml = files.filter((f) => f.path.endsWith('.xml'));
    const raw = xml.reduce((n, f) => n + f.bytes.length, 0);
    expect(zipPackage({ files: xml }).length).toBeLessThan(raw / 4);
  });
});
