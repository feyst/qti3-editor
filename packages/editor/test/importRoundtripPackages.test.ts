// Round trip of converted QTI 2.x packages (`convertPackage`, the CAT packages and the package of the items, with its
// shared texts) through the save path of the packages (ADR 0063, 06-teststrategie layer 2): the converted package is
// opened as the editor opens one (`openPackageData`) and saved as the editor saves it (`toPackageData`, which finalises
// the manifest). Saved without a change: the manifest stays XSD-valid and every document stays canonically equal (the
// other files byte for byte). Saved after one edit in one item (written as the page writes it): only that item differs.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cp, parseItem, parseXml, serializeItem } from '@qti3-editor/qti-model';
import { convertPackage } from '@qti3-editor/qti-import';
import { examples2Dir, requireCorpus } from '../../qti-import/test/helpers';
import { canonicalXml } from '../../conformance/src/canonical';
import { initialDoc, writeItem } from '../src/view/itemBridge';
import { validateXsd } from './helpers';

const slash = (p: string): string => p.split('\\').join('/');
const dec = new TextDecoder();
const ws = { ignoreInterElementWhitespace: true } as const;

function listFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? listFiles(p) : [p];
  });
}

/** The 2.x packages of the examples: every directory with an `imsmanifest.xml`, without nested zips and READMEs. */
function packages(): { name: string; files: Map<string, Uint8Array> }[] {
  return (
    listFiles(examples2Dir)
      .filter((f) => f.endsWith('/imsmanifest.xml'))
      .map((f) => f.slice(0, -'/imsmanifest.xml'.length))
      .sort()
      .map((dir) => ({
        name: slash(relative(examples2Dir, dir)),
        files: new Map(
          listFiles(dir)
            .filter((f) => !/\.(zip|DS_Store)$/.test(f) && !/readme/i.test(f))
            .map((f) => [slash(relative(dir, f)), new Uint8Array(readFileSync(f))] as const),
        ),
      }))
      // A package that sits inside another one (the CAT packages hold a copy of their own package) is not read twice.
      .filter((p, i, all) => !all.some((q, j) => j !== i && p.name.startsWith(`${q.name}/`)))
  );
}

const data = (n: string): Uint8Array =>
  new Uint8Array(readFileSync(join(__dirname, '../../qti-import/test/data', n)));
const enc = (t: string): Uint8Array => new TextEncoder().encode(t);
const item2 = (id: string): string => `<?xml version="1.0" encoding="UTF-8"?>
<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2" identifier="${id}" title="${id}" adaptive="false" timeDependent="false">
<responseDeclaration identifier="RESPONSE" cardinality="single" baseType="identifier"><correctResponse><value>A</value></correctResponse></responseDeclaration>
<itemBody><choiceInteraction responseIdentifier="RESPONSE" shuffle="false" maxChoices="1"><prompt>Pick</prompt><simpleChoice identifier="A">a</simpleChoice><simpleChoice identifier="B">b</simpleChoice></choiceInteraction></itemBody>
</assessmentItem>`;
const CP2 = 'http://www.imsglobal.org/xsd/imscp_v1p1';
const res = (id: string, type: string, href: string, deps: string[] = []): string =>
  `<resource identifier="${id}" type="${type}" href="${href}"><file href="${href}"/>${deps.map((d) => `<dependency identifierref="${d}"/>`).join('')}</resource>`;

/** A 2.x package with a test, a section in a file of its own, a stimulus with a stylesheet and the items they refer to. */
function testPackage(): Map<string, Uint8Array> {
  const files = new Map<string, Uint8Array>();
  const items = ['i1', 'i2', 'i3', 'i4', 'j1'];
  for (const i of items) files.set(`items/${i}.xml`, enc(item2(i)));
  files.set('tests/t1.xml', data('test22-full.xml'));
  files.set('sections/s2.xml', data('section22.xml'));
  files.set('stimuli/st1.xml', data('stimulus22.xml'));
  files.set('style/s.css', enc('p { color: red }'));
  files.set(
    'imsmanifest.xml',
    enc(`<?xml version="1.0" encoding="UTF-8"?>
<manifest xmlns="${CP2}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" identifier="M1"><metadata><schema>QTIv2.2 Package</schema><schemaversion>1.0.0</schemaversion></metadata><organizations/><resources>
${res('t1', 'imsqti_test_xmlv2p2', 'tests/t1.xml', ['i1', 'i2', 'i3', 'i4', 's2'])}
${res('s2', 'imsqti_section_xmlv2p2', 'sections/s2.xml', ['j1'])}
${res('st1', 'imsqti_stimulus_xmlv2p2', 'stimuli/st1.xml', ['css'])}
${items.map((i) => res(i, 'imsqti_item_xmlv2p2', `items/${i}.xml`)).join('\n')}
<resource identifier="css" type="webcontent" href="style/s.css"><file href="style/s.css"/></resource>
</resources></manifest>`),
  );
  return files;
}

const converted = [
  ...packages(),
  { name: 'synthetic: test, section file and stimulus', files: testPackage() },
]
  .map((p) => ({ name: p.name, result: convertPackage(p.files) }))
  .filter(
    (c): c is { name: string; result: typeof c.result & { files: Map<string, Uint8Array> } } =>
      c.result.files !== null,
  );

/** Opens and saves like the editor; `edit` replaces the bytes of one document before the save. */
function save(files: Map<string, Uint8Array>, edit?: { path: string; bytes: Uint8Array }) {
  const read = cp.openPackageData({
    files: [...files].map(([path, bytes]) => ({ path, bytes })),
  });
  const pkg = read.opened?.package;
  if (!pkg) throw new Error('the package does not open');
  if (edit) pkg.files.set(edit.path, edit.bytes);
  const out = cp.toPackageData(pkg).data.files;
  return new Map(out.map((f) => [f.path, f.bytes] as const));
}

const same = (a: Uint8Array | undefined, b: Uint8Array | undefined): boolean =>
  a !== undefined && b !== undefined && a.length === b.length && a.every((x, i) => x === b[i]);

/** The item as the page writes it after a small edit: the title of the item changed, read, written and serialised. */
function editedItem(bytes: Uint8Array): Uint8Array {
  const item = parseItem(dec.decode(bytes));
  item.root.attributes['title'] = `${item.root.attributes['title'] ?? ''} §`;
  const written = writeItem(item, initialDoc(item));
  return new TextEncoder().encode(serializeItem(written, { asiVersion: 'preserve' }));
}

const isXml = (p: string): boolean => p.endsWith('.xml');

const haveCorpus = requireCorpus(examples2Dir);
const suite = describe.skipIf(!haveCorpus);

suite('converted QTI 2.x packages through the save path of the packages', () => {
  it('has the packages, with the CAT ones and the items with shared texts', () => {
    const names = converted.map((c) => c.name);
    expect(names.some((n) => n.startsWith('CAT/CAT_Test01_Adaptive_CitoCat'))).toBe(true);
    expect(names.some((n) => n.startsWith('CAT/CAT_Test01_Adaptive_EchoAdapt'))).toBe(true);
    expect(names).toContain('items');
    const stimuli = converted.flatMap((c) =>
      [...c.result.files.keys()].filter((p) =>
        dec.decode(c.result.files.get(p)).includes('<qti-assessment-stimulus'),
      ),
    );
    expect(stimuli.length).toBeGreaterThan(0);
  });

  it('[CP 3.0.1] saves every package without a change with a valid manifest and every file kept', async () => {
    const manifests: Record<string, string> = {};
    const lost: string[] = [];
    for (const c of converted) {
      const saved = save(c.result.files);
      manifests[c.name] = dec.decode(saved.get(cp.MANIFEST_PATH));
      for (const [path, bytes] of c.result.files) {
        if (path === cp.MANIFEST_PATH) continue;
        const after = saved.get(path);
        if (!after) {
          lost.push(`${c.name}: ${path} is gone`);
        } else if (!same(bytes, after)) {
          if (!isXml(path)) lost.push(`${c.name}: ${path} changed`);
          else if (
            (await canonicalXml(dec.decode(after), ws)) !==
            (await canonicalXml(dec.decode(bytes), ws))
          )
            lost.push(`${c.name}: ${path} differs canonically`);
        }
      }
    }
    expect(lost).toEqual([]);
    const results = await validateXsd(manifests, 'cp-3.0.1');
    expect(
      Object.entries(results)
        .filter(([, r]) => !r.valid)
        .map(([n, r]) => `${n}: ${r.errors[0] ?? ''}`),
    ).toEqual([]);
  });

  it('[CP 3.0.1] the save only adds to the manifest: every resource and file stays reachable, a second save changes nothing more', () => {
    const bad: string[] = [];
    for (const c of converted) {
      const once = save(c.result.files);
      const twice = save(once);
      const before = cp.getResources(
        parseXml(dec.decode(c.result.files.get(cp.MANIFEST_PATH))).root,
      );
      const after = new Map(
        cp
          .getResources(parseXml(dec.decode(once.get(cp.MANIFEST_PATH))).root)
          .map((r) => [r.identifier, r] as const),
      );
      const reach = (id: string, seen = new Set<string>()): Set<string> => {
        const r = after.get(id);
        if (r && !seen.has(id)) {
          seen.add(id);
          for (const d of r.dependencies) reach(d, seen);
        }
        return seen;
      };
      for (const r of before) {
        const a = after.get(r.identifier);
        // A shared webcontent resource may be merged into the one the save made for the file; its users keep the file.
        if (!a) {
          if (r.type !== 'webcontent') bad.push(`${c.name}: resource ${r.identifier} is gone`);
        } else {
          if (a.type !== r.type || a.href !== r.href)
            bad.push(`${c.name}: ${r.identifier} type or href changed`);
          const files = new Set([...reach(r.identifier)].flatMap((i) => after.get(i)?.files ?? []));
          for (const f of r.files)
            if (!files.has(f)) bad.push(`${c.name}: ${r.identifier} lost file ${f}`);
        }
      }
      if (dec.decode(once.get(cp.MANIFEST_PATH)) !== dec.decode(twice.get(cp.MANIFEST_PATH)))
        bad.push(`${c.name}: a second save changes the manifest again`);
    }
    expect(bad).toEqual([]);
  });

  it('[info§4.1] after one edit in one item only that item changes, and the package stays valid', async () => {
    const bad: string[] = [];
    let edited = 0;
    for (const c of converted) {
      const itemPath = [...c.result.files.keys()].find(
        (p) => isXml(p) && dec.decode(c.result.files.get(p)).includes('<qti-assessment-item'),
      );
      if (!itemPath) continue;
      const plain = save(c.result.files);
      const edit = {
        path: itemPath,
        bytes: editedItem(c.result.files.get(itemPath) as Uint8Array),
      };
      const after = save(c.result.files, edit);
      edited += 1;
      for (const [path, bytes] of plain)
        if (path !== itemPath && !same(bytes, after.get(path)))
          bad.push(`${c.name}: ${path} changed besides the item`);
      const item = dec.decode(after.get(itemPath));
      if (!item.includes('§')) bad.push(`${c.name}: the edit is not in ${itemPath}`);
      else if (
        (await canonicalXml(item.replace(' §', ''), ws)) !==
        (await canonicalXml(dec.decode(plain.get(itemPath)), ws))
      )
        bad.push(`${c.name}: more than the title of ${itemPath} changed`);
      const valid = await validateXsd(
        { 'imsmanifest.xml': dec.decode(after.get(cp.MANIFEST_PATH)) },
        'cp-3.0.1',
      );
      for (const [n, r] of Object.entries(valid))
        if (!r.valid) bad.push(`${c.name}: ${n} is not XSD-valid after the edit`);
      const itemValid = await validateXsd({ [itemPath]: item }, 'asi-3.0.1');
      for (const [n, r] of Object.entries(itemValid))
        if (!r.valid) bad.push(`${c.name}: ${n} is not XSD-valid after the edit`);
    }
    expect(edited).toBe(converted.length);
    expect(bad).toEqual([]);
  });
});
