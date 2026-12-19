import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import { bodyOf, loadExamples, mergedFingerprint, validateXsd } from '../helpers';

const NAMES = ['qti-media-interaction', 'qti-drawing-interaction', 'qti-upload-interaction'];
const items = loadExamples().filter(
  (e) => e.root === 'qti-assessment-item' && NAMES.some((n) => e.xml.includes(`<${n}`)),
);

describe('official items with media, drawing or upload (overige.md 11.1)', () => {
  it('has them in the corpus', () => {
    for (const name of NAMES)
      expect(
        items.some((i) => i.xml.includes(`<${name}`)),
        name,
      ).toBe(true);
  });

  it('[asi-3.0.1] open and save without a change gives the same item, still XSD-valid', async () => {
    const out: Record<string, string> = {};
    for (const example of items) {
      const original = parseItem(example.xml);
      const item = writeItem(original, initialDoc(original));
      // The body is what the page writes (blanks between elements aside); the rest is untouched.
      expect(mergedFingerprint(bodyOf(item)), example.name).toBe(
        mergedFingerprint(bodyOf(original)),
      );
      const rest = (i: typeof item) =>
        JSON.stringify(
          i.root.children.filter((c) => c.kind !== 'element' || c.name !== 'qti-item-body'),
        );
      expect(rest(item), example.name).toBe(rest(original));
      out[example.name] = serializeItem(item, { asiVersion: 'preserve' });
    }
    const before = await validateXsd(Object.fromEntries(items.map((e) => [e.name, e.xml])));
    const after = await validateXsd(out);
    for (const [name, r] of Object.entries(after))
      if (before[name]?.valid !== false) expect(r.valid, `${name}: ${r.errors.join()}`).toBe(true);
  });
});
