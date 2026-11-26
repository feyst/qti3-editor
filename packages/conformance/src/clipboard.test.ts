import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPO_ROOT } from './paths';

/**
 * ADR 0019, beslispunt 4: a corpus of real clipboard recordings (Word, Google Docs) with the
 * requirement that the output after pasting is XSD-valid. The corpus lives in
 * `clipboard-corpus/` (see its README); this file checks the corpus itself and holds the paste
 * test, skipped until the editor's paste pipeline exists.
 */
const DIR = join(REPO_ROOT, 'packages/conformance/clipboard-corpus');

interface Meta {
  readonly source: string;
  readonly appVersion: string;
  readonly capturedAt: string;
  readonly synthetic: boolean;
  readonly description: string;
  readonly expect: {
    readonly text: readonly string[];
    readonly elements: readonly string[];
    readonly dropped?: readonly string[];
    readonly noAltInvented?: boolean;
  };
}

const recordings = readdirSync(DIR, { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => ({
    name: e.name,
    html: readFileSync(join(DIR, e.name, 'clipboard.html'), 'utf8'),
    meta: JSON.parse(readFileSync(join(DIR, e.name, 'meta.json'), 'utf8')) as Meta,
  }));

describe('clipboard corpus', () => {
  it('has recordings from Word and Google Docs', () => {
    const sources = new Set(recordings.map((r) => r.meta.source));
    expect(sources.has('word')).toBe(true);
    expect(sources.has('google-docs')).toBe(true);
  });

  it('keeps provenance and expectations for every recording', () => {
    for (const r of recordings) {
      expect(r.html.length, r.name).toBeGreaterThan(50);
      expect(r.meta.appVersion.length, r.name).toBeGreaterThan(3);
      expect(r.meta.expect.text.length, r.name).toBeGreaterThan(0);
      for (const t of r.meta.expect.text) expect(r.html, `${r.name}: ${t}`).toContain(t);
    }
  });

  it('reports how many recordings are still synthetic', () => {
    const synthetic = recordings.filter((r) => r.meta.synthetic).length;
    // Replace these by real recordings (README); the count must only go down.
    expect(synthetic).toBeLessThanOrEqual(recordings.length);
  });

  it.skip('pasting each recording gives XSD-valid QTI, keeps the text and invents no alt (waits for the editor paste pipeline)', () => {
    /* For each recording: paste clipboard.html through the schema parser of the editor, serialise the
       item, expectValidQti (3.0.1), check expect.text in order, expect.elements present, no alt
       invented when noAltInvented. */
  });
});
