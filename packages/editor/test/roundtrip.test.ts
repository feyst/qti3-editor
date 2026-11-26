import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { itemToDoc } from '../src/page/mapping';
import { initialDoc, writeItem } from '../src/view/itemBridge';
import { bodyOf, loadExamples, mergedFingerprint, validateXsd } from './helpers';

const items = loadExamples().filter((e) => e.root === 'qti-assessment-item');

describe('item body <-> ProseMirror document (corpus)', () => {
  it('has the official corpus', () => {
    expect(items.length).toBeGreaterThanOrEqual(300);
  });

  const failures: string[] = [];
  const outputs: Record<string, string> = {};

  it('parse, PM, serialize gives the same meaning, a stable document and XSD-valid XML for every item', async () => {
    for (const example of items) {
      const original = parseItem(example.xml);
      const pm = itemToDoc(original);
      if (!pm) continue; // an item without a body has nothing to map
      pm.check();
      // The Save path of the page: the document written back, declarations kept in step (BIND-01).
      expect(initialDoc(original).eq(pm), `${example.name}: initial document`).toBe(true);
      const written = writeItem(original, pm);
      const xml = serializeItem(written, { asiVersion: 'preserve' });

      const before = mergedFingerprint(bodyOf(original));
      const after = mergedFingerprint(bodyOf(written));
      if (before !== after) {
        const a = before.split('\n');
        const b = after.split('\n');
        const i = a.findIndex((line, n) => line !== b[n]);
        failures.push(
          `${example.name}: body changed at ${String(i)}: ${a[i]?.slice(0, 150) ?? ''} <> ${b[i]?.slice(0, 150) ?? ''}`,
        );
      }

      const again = itemToDoc(parseItem(xml));
      if (!again?.eq(pm)) failures.push(`${example.name}: not stable`);
      outputs[example.name] = xml;
    }
    expect(failures).toEqual([]);
    const results = await validateXsd(outputs);
    const invalid = Object.entries(results)
      .filter(([, r]) => !r.valid)
      .map(([name, r]) => `${name}: ${r.errors[0] ?? ''}`);
    // An item that was already XSD-invalid in the corpus may stay invalid; none may become invalid.
    const originals = await validateXsd(Object.fromEntries(items.map((e) => [e.name, e.xml])));
    const newlyInvalid = invalid.filter(
      (line) => originals[line.split(':')[0] ?? '']?.valid !== false,
    );
    expect(newlyInvalid).toEqual([]);
  });
});
