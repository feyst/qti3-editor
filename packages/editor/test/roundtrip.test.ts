import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { itemToDoc } from '../src/page/mapping';
import { initialDoc, writeItem } from '../src/view/itemBridge';
import { asShown, bodyOf, loadExamples, mergedFingerprint, validateXsd } from './helpers';

const items = loadExamples().filter((e) => e.root === 'qti-assessment-item');

describe('item body <-> ProseMirror document (corpus)', () => {
  it('has the official corpus', () => {
    expect(items.length).toBeGreaterThanOrEqual(300);
    // Kinds that have no open-and-save test of their own (overige.md 11.1).
    for (const name of ['media', 'drawing', 'upload'])
      expect(
        items.some((i) => i.xml.includes(`<qti-${name}-interaction`)),
        name,
      ).toBe(true);
  });

  // The editor writes the item body; everything else of the item stays as it was read.
  const outsideBody = (item: ReturnType<typeof parseItem>): string =>
    JSON.stringify([
      item.root.attributes,
      item.root.children.filter((c) => c.kind !== 'element' || c.name !== 'qti-item-body'),
    ]);

  // Split in chunks so each test stays far inside the time-out, also on a loaded machine.
  const CHUNK = 40;
  const chunks = Array.from({ length: Math.ceil(items.length / CHUNK) }, (_, n) =>
    items.slice(n * CHUNK, (n + 1) * CHUNK),
  );

  it.each(chunks.map((c, n) => [n, c] as const))(
    '[asi-3.0.1] parse, PM, serialize gives the same meaning, a stable document and XSD-valid XML (chunk %i)',
    async (_n, chunk) => {
      const failures: string[] = [];
      const outputs: Record<string, string> = {};
      for (const example of chunk) {
        const original = parseItem(example.xml);
        if (!itemToDoc(original)) continue; // an item without a body has nothing to map
        const pm = initialDoc(original); // as the page opens it, with the keys of the interactions
        pm.check();
        // The Save path of the page: the document written back, declarations kept in step (BIND-01).
        const written = writeItem(original, pm);
        const xml = serializeItem(written, { asiVersion: 'preserve' });

        const before = mergedFingerprint(asShown(bodyOf(original)));
        const after = mergedFingerprint(asShown(bodyOf(written)));
        if (before !== after) {
          const a = before.split('\n');
          const b = after.split('\n');
          const i = a.findIndex((line, n) => line !== b[n]);
          failures.push(
            `${example.name}: body changed at ${String(i)}: ${a[i]?.slice(0, 150) ?? ''} <> ${b[i]?.slice(0, 150) ?? ''}`,
          );
        }

        if (outsideBody(written) !== outsideBody(original))
          failures.push(`${example.name}: changed outside the body`);

        const again = initialDoc(parseItem(xml));
        if (!again.eq(pm)) failures.push(`${example.name}: not stable`);
        outputs[example.name] = xml;
      }
      expect(failures).toEqual([]);
      const results = await validateXsd(outputs);
      const invalid = Object.entries(results)
        .filter(([, r]) => !r.valid)
        .map(([name, r]) => `${name}: ${r.errors[0] ?? ''}`);
      // An item that was already XSD-invalid in the corpus may stay invalid; none may become invalid.
      // Only the sources of invalid outputs are validated: the corpus round trip of
      // packages/conformance checks the sources themselves.
      const invalidNames = new Set(invalid.map((line) => line.split(':')[0] ?? ''));
      const suspects = chunk.filter((e) => invalidNames.has(e.name));
      const originals =
        suspects.length > 0
          ? await validateXsd(Object.fromEntries(suspects.map((e) => [e.name, e.xml])))
          : {};
      const newlyInvalid = invalid.filter(
        (line) => originals[line.split(':')[0] ?? '']?.valid !== false,
      );
      expect(newlyInvalid).toEqual([]);
    },
    300_000,
  );
});
