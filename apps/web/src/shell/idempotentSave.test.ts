import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import {
  canonicalForm,
  cp,
  parseItem,
  parseXml,
  serializeXml,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { flowItem, flowNodes, initialDoc, writeItem } from '@qti3-editor/editor';
import { convertPackage, convertQti2 } from '@qti3-editor/qti-import';
import { describe, expect, it } from 'vitest';
import { asShown, mergedFingerprint } from '../../../../packages/editor/test/helpers';
import { examplesDir, loadExamples } from '../../../../packages/qti-model/test/helpers/examples';
import {
  examples2Dir,
  loadItems2,
  loadItems21,
  requireCorpus,
} from '../../../../packages/qti-import/test/helpers';
import { applyAttrs, attrsFromItem, itemToXml } from './itemModel';

/** What File > Save writes for an item that was opened and not touched. */
const saveItem = (xml: string): string => {
  const item = parseItem(xml);
  const written = writeItem(item, initialDoc(item));
  return itemToXml(applyAttrs(written, attrsFromItem(item) as never));
};

const diff = (a: string, b: string): string => {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return `at ${String(i)}: ${JSON.stringify(a.slice(Math.max(0, i - 100), i + 120))} <> ${JSON.stringify(b.slice(Math.max(0, i - 100), i + 120))}`;
};

/** Everything but the body, without what writing an ASI 3.0.1 item adds. */
const outside = (xml: string): string => {
  const doc = parseXml(xml);
  const root = doc.root;
  const attributes = Object.fromEntries(
    Object.entries(root.attributes).filter(
      ([k, v]) =>
        !k.startsWith('xmlns') &&
        !k.startsWith('xsi:') &&
        !((k === 'adaptive' || k === 'time-dependent') && v === 'false'),
    ),
  );
  const children = root.children.filter((c) => c.kind !== 'element' || c.name !== 'qti-item-body');
  return canonicalForm(
    { ...doc, prolog: [], epilog: [], root: { ...root, attributes, children } } as never,
    {
      ignoreInsignificantWhitespace: true,
    },
  );
};

const PAGES = ['qti-stimulus-body', 'qti-content-body'];

/** The same for the pages of a test, section or shared text: each body is edited as a page. */
const savePages = (xml: string): string => {
  const doc = parseXml(xml);
  const visit = (el: XmlElement): XmlElement => {
    if (PAGES.includes(el.name)) {
      const item = flowItem(el.children);
      return { ...el, children: flowNodes(writeItem(item, initialDoc(item))) };
    }
    return { ...el, children: el.children.map((c) => (c.kind === 'element' ? visit(c) : c)) };
  };
  return serializeXml({ ...doc, root: visit(doc.root) });
};

/**
 * The meaning of every page body of a document. The layout of the source inside text is not kept
 * (packages/editor/test/whitespace.test.ts), so the bodies are compared as a player shows them.
 */
const pages = (xml: string): string[] => {
  const found: string[] = [];
  const visit = (el: XmlElement): void => {
    if (PAGES.includes(el.name)) found.push(mergedFingerprint(asShown(el)));
    else for (const c of el.children) if (c.kind === 'element') visit(c);
  };
  visit(parseXml(xml).root);
  return found;
};

const list = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? list(p) : [p];
  });

/** Directories with a manifest, with their files. */
const packagesIn = (dir: string) =>
  list(dir)
    .filter((f) => f.endsWith('/imsmanifest.xml'))
    .map((f) => f.slice(0, -'/imsmanifest.xml'.length))
    .map((root) => ({
      name: relative(dir, root),
      files: new Map(
        list(root)
          .filter((f) => !f.endsWith('.zip'))
          .map((f) => [relative(root, f), new Uint8Array(readFileSync(f))] as const),
      ),
    }));

type Files = Parameters<typeof cp.openPackageData>[0]['files'];

const savePackage = (files: Files): Files | null => {
  const pkg = cp.openPackageData({ files }).opened?.package;
  return pkg ? [...cp.toPackageData(pkg).data.files] : null;
};

/** Differences between saving an opened package once and twice; `null` when it does not open. */
function unstable(name: string, files: Files): string[] | null {
  const first = savePackage(files);
  if (!first) return null;
  const second = savePackage(first) ?? [];
  const bytes = new Map(second.map((f) => [f.path, f.bytes]));
  const bad = first.flatMap((f) => {
    const other = bytes.get(f.path);
    if (other && Buffer.compare(f.bytes, other) === 0) return [];
    return [
      `${name} ${f.path}: ${diff(String(Buffer.from(f.bytes)), String(Buffer.from(other ?? [])))}`,
    ];
  });
  if (first.length !== second.length) bad.push(`${name}: other files the second time`);
  const kept = new Set(first.map((f) => f.path));
  return [...bad, ...files.filter((f) => !kept.has(f.path)).map((f) => `${name}: lost ${f.path}`)];
}

// Opening and saving again must not move a byte (impl§6.2 for packages, info§4 for documents).
describe('save, open, save gives the same bytes (official examples)', () => {
  const examples = loadExamples();
  it('items', () => {
    const bad: string[] = [];
    for (const e of examples.filter((x) => x.root === 'qti-assessment-item')) {
      const first = saveItem(e.xml);
      const second = saveItem(first);
      if (first !== second) bad.push(`${e.name} second: ${diff(first, second)}`);
      const a = outside(e.xml);
      const b = outside(first);
      if (a !== b) bad.push(`${e.name} outside: ${diff(a, b)}`);
    }
    expect(bad).toEqual([]);
  });

  it('pages of tests, sections and shared texts', () => {
    const bad: string[] = [];
    for (const e of examples.filter((x) => x.root !== 'qti-assessment-item')) {
      const first = savePages(e.xml);
      const second = savePages(first);
      if (first !== second) bad.push(`${e.name} second: ${diff(first, second)}`);
      const a = pages(e.xml).join('\n');
      const b = pages(first).join('\n');
      if (a !== b) bad.push(`${e.name} page: ${diff(a, b)}`);
    }
    expect(bad).toEqual([]);
  });

  it('packages', () => {
    let opened = 0;
    const bad = packagesIn(examplesDir).flatMap((p) => {
      const found = unstable(
        p.name,
        [...p.files].map(([path, bytes]) => ({ path, bytes })),
      );
      if (found) opened++;
      return found ?? [];
    });
    expect(opened).toBeGreaterThan(20);
    expect(bad).toEqual([]);
  });
});

describe.skipIf(!requireCorpus(examples2Dir))('save, open, save after importing QTI 2.x', () => {
  it('items', () => {
    const bad: string[] = [];
    let converted = 0;
    for (const source of [...loadItems2(), ...loadItems21()]) {
      const output = convertQti2(source.xml).output;
      if (output === null) continue;
      converted++;
      const first = saveItem(output);
      const second = saveItem(first);
      if (first !== second) bad.push(`${source.name}: ${diff(first, second)}`);
    }
    expect(converted).toBeGreaterThan(100);
    expect(bad).toEqual([]);
  });

  it('packages', () => {
    let opened = 0;
    const bad = packagesIn(examples2Dir).flatMap((p) => {
      const out = convertPackage(p.files).files;
      if (!out) return [];
      const found = unstable(
        p.name,
        [...out].map(([path, bytes]) => ({ path, bytes })),
      );
      if (found) opened++;
      return found ?? [];
    });
    expect(opened).toBeGreaterThan(0);
    expect(bad).toEqual([]);
  });
});
