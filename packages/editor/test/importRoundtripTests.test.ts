// Round trip of converted QTI 2.x tests (also the CAT ones) through the save path of the test outline (ADR 0063,
// 06-teststrategie layer 2): the test is read as the outline reads it (`readTestDocument`), written back
// (`writeTestDocument`, what Save does) and written again after one edit (the title of a section). Without the
// edit the output must be XSD-valid and canonically equal to what was opened; with it only that title differs.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { convertTest2 } from '@qti3-editor/qti-import';
import { examples2Dir, examples21Dir, requireCorpus } from '../../qti-import/test/helpers';
import { canonicalXml } from '../../conformance/src/canonical';
import {
  elementAt,
  kindOf,
  readTestDocument,
  setNodeAttribute,
  writeTestDocument,
  type NodePath,
  type TestDocument,
} from '../src/test-outline';
import { validateXsd } from './helpers';

const DATA = join(import.meta.dirname, '../../qti-import/test/data');

function files(dir: string): string[] {
  try {
    return readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? files(p) : p.endsWith('.xml') ? [p] : [];
    });
  } catch {
    return [];
  }
}

/** Every 2.x test of the corpus: the official examples (the CAT tests) and the hand-made ones of qti-import. */
const sources = [
  ...[examples2Dir, examples21Dir]
    .flatMap(files)
    .map((f) => ({ name: relative(join(examples2Dir, '../..'), f), xml: readFileSync(f, 'utf8') }))
    .filter((s) => /<assessmentTest[\s>]/.test(s.xml)),
  ...files(DATA)
    .filter((f) => /\/test22-/.test(f))
    .map((f) => ({ name: `data/${relative(DATA, f)}`, xml: readFileSync(f, 'utf8') })),
];
const converted = sources
  .map((s) => ({ name: s.name, output: convertTest2(s.xml).output }))
  .filter((c): c is { name: string; output: string } => c.output !== null);

const ws = { ignoreInterElementWhitespace: true } as const;

/** Path of the first section, and its title. */
function firstSection(doc: TestDocument): NodePath | null {
  const walk = (el: TestDocument['root'], path: NodePath): NodePath | null => {
    for (const [i, c] of el.children.entries()) {
      if (c.kind !== 'element') continue;
      if (kindOf(c) === 'section') return [...path, i];
      const found = walk(c, [...path, i]);
      if (found) return found;
    }
    return null;
  };
  return walk(doc.root, []);
}

const MARK = 'Edited section title §';

const haveCorpus = requireCorpus(examples2Dir);
const suite = describe.skipIf(!haveCorpus);

suite('converted QTI 2.x tests through the save path of the test outline', () => {
  it('has the corpus, with the CAT tests', () => {
    expect(converted.length).toBeGreaterThanOrEqual(5);
    expect(converted.some((c) => /CAT/.test(c.name))).toBe(true);
  });

  it('[info§4.1] saves every test without a change as XSD-valid QTI 3.0.1', async () => {
    const outputs: Record<string, string> = {};
    for (const c of converted) outputs[c.name] = writeTestDocument(readTestDocument(c.output));
    const results = await validateXsd(outputs, 'asi-3.0.1');
    expect(
      Object.entries(results)
        .filter(([, r]) => !r.valid)
        .map(([n, r]) => `${n}: ${r.errors[0] ?? ''}`),
    ).toEqual([]);
  });

  it('[info§4.1] saves every test without a change canonically equal to what was opened', async () => {
    const different: string[] = [];
    for (const c of converted) {
      const saved = writeTestDocument(readTestDocument(c.output));
      if ((await canonicalXml(saved, ws)) !== (await canonicalXml(c.output, ws)))
        different.push(c.name);
    }
    expect(different).toEqual([]);
  });

  it('[info§5.152] after changing the title of a section only that title differs, and the test stays valid', async () => {
    const outputs: Record<string, string> = {};
    const bad: string[] = [];
    let edited = 0;
    for (const c of converted) {
      const doc = readTestDocument(c.output);
      const at = firstSection(doc);
      if (!at) continue;
      const result = setNodeAttribute(doc, at, 'title', MARK);
      const before = elementAt(doc, at)?.attributes['title'];
      const xml = writeTestDocument(result.doc);
      edited += 1;
      outputs[c.name] = xml;
      if (!xml.includes(MARK)) {
        bad.push(`${c.name}: the title is not in the output`);
        continue;
      }
      const plain = writeTestDocument(doc);
      const back = xml.replace(MARK, before ?? '');
      if ((await canonicalXml(back, ws)) !== (await canonicalXml(plain, ws)))
        bad.push(`${c.name}: more than the title changed`);
    }
    expect(edited).toBeGreaterThanOrEqual(3);
    const results = await validateXsd(outputs, 'asi-3.0.1');
    for (const [n, r] of Object.entries(results))
      if (!r.valid) bad.push(`${n}: ${r.errors[0] ?? ''}`);
    expect(bad).toEqual([]);
  });
});
