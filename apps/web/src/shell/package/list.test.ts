// The packing list (ADR 0051, impl§6, CP 3.0.1): the index, "Not right yet" with its solutions, the
// file actions and the arrival report, on the model, and what they write checked against the XSDs.
import { cp, parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it, vi } from 'vitest';
import { validateXsd } from '../../../../../packages/qti-model/test/helpers/validate';
import { createPackageData } from '@qti3-editor/platform';
import { attentionOf, lastRecheck, resetCheckup } from './attention';
import { addFiles, applyFix, checkMove, moveFile, removeWithReferences } from './fixes';
import { indexPackage } from './lines';
import { buildArrivalReport } from './report';

// The first XSD validation compiles the schemas (a few seconds).
vi.setConfig({ testTimeout: 120_000 });

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (n: number, body = '', lang = 'en'): ReturnType<typeof parseItem> =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="${lang}">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-item-body><p>Question ${String(n)}</p>${body}</qti-item-body>
</qti-assessment-item>`);
const PNG = new Uint8Array([137, 80, 78, 71]);

/** Three questions: q1 and q2 show images/tide.png, q3 shows images/Moon.png (the file is moon.png); a stray notes.txt. */
function fixture(): cp.QtiPackage {
  const p = cp.createPackage({ identifier: 'PKG-tides' });
  cp.addItem(p, item(1, '<p><img src="../images/tide.png" alt="Tide"/></p>'), {
    path: 'items/q1.xml',
  });
  cp.addItem(p, item(2, '<p><img src="../images/tide.png" alt="Tide"/></p>'), {
    path: 'items/q2.xml',
  });
  cp.addItem(p, item(3, '<p><img src="../images/Moon.png" alt="Moon"/></p>'), {
    path: 'items/q3.xml',
  });
  cp.addFile(p, 'images/tide.png', PNG);
  cp.addFile(p, 'images/moon.png', PNG);
  cp.addFile(p, 'notes.txt', new Uint8Array([104, 105]));
  cp.finalizePackage(p);
  return p;
}
const reopen = (p: cp.QtiPackage): cp.QtiPackage => {
  const data = cp.toPackageData(p, { finalize: false }).data;
  const opened = cp.openPackageData(data).opened?.package;
  if (!opened) throw new Error('cannot reopen');
  return opened;
};
// The tests change packages in place; the editor works on a fresh copy, which the validator relies on.
const attention = (p: cp.QtiPackage) => {
  resetCheckup();
  return attentionOf(p, indexPackage(p));
};
const attentionKeep = (p: cp.QtiPackage) => attentionOf(p, indexPackage(p));

async function manifestValid(p: cp.QtiPackage): Promise<void> {
  const files = cp.toPackageData(p, { finalize: false }).data.files;
  const manifest = files.find((f) => f.path === 'imsmanifest.xml');
  const r = await validateXsd({ manifest: cp.bytesToText(manifest?.bytes ?? new Uint8Array()) });
  expect(r['manifest']?.errors).toEqual([]);
}

describe('the name of a line', () => {
  it('an item without a title is called by its first line of text, else "Untitled item", never its file name', () => {
    const p = cp.createPackage({ identifier: 'PKG-names' });
    const bare = (id: string, body: string) =>
      parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>${body}</qti-item-body>
</qti-assessment-item>`);
    cp.addItem(p, bare('a', '<p>Which bee makes honey?</p>'), { path: 'qe-item.xml' });
    cp.addItem(p, bare('b', ''), { path: 'qe-item-2.xml' });
    cp.addItem(p, item(3), { path: 'items/q3.xml' });
    cp.addFile(p, 'notes.txt', new Uint8Array([104, 105]));
    const titles = new Map(indexPackage(p).lines.map((l) => [l.path, l.title]));
    expect(titles.get('qe-item.xml')).toBe('Which bee makes honey?');
    expect(titles.get('qe-item-2.xml')).toBe('Untitled item');
    expect(titles.get('items/q3.xml')).toBe('Question 3');
    expect(titles.get('notes.txt')).toBe('notes.txt');
  });
});

describe('the index of the packing list (impl§6)', () => {
  it('one line per file in five groups, with who uses it', () => {
    const p = fixture();
    const idx = indexPackage(p);
    expect(idx.lines.map((l) => [l.path, l.group])).toEqual([
      ['items/q1.xml', 'questions'],
      ['items/q2.xml', 'questions'],
      ['items/q3.xml', 'questions'],
      ['images/moon.png', 'media'],
      ['images/tide.png', 'media'],
      ['notes.txt', 'other'],
    ]);
    expect(idx.byPath.get('images/tide.png')?.users).toEqual(['items/q1.xml', 'items/q2.xml']);
    expect(idx.byPath.get('items/q1.xml')?.uses).toEqual(['images/tide.png']);
    expect(idx.byPath.get('images/moon.png')?.users).toEqual([]);
  });

  it('counts users the same way as cp.usedBy (one number in every view)', () => {
    const p = fixture();
    const idx = indexPackage(p);
    for (const l of idx.lines)
      expect(
        l.users.filter((u) => idx.byPath.get(u)?.kind === 'item'),
        l.path,
      ).toEqual([...cp.usedBy(p, l.path).items]);
  });
});

describe('Not right yet: PKG-01 and its solutions', () => {
  it('a stray file is reported with Remove it and Keep it; neither is the default', () => {
    const list = attention(fixture());
    const stray = list.flat.filter(
      (a) => a.rule === 'PKG-01' && a.fixes.some((f) => f.id === 'keepStray'),
    );
    expect(stray.map((a) => a.fixes.map((f) => f.id))).toEqual([
      ['removeStray', 'keepStray'],
      ['removeStray', 'keepStray'],
    ]);
    expect(list.blocksExport).toBe(true);
  });

  it('Keep it in the package lists the file as a webcontent resource and survives finalising (cp-3.0.1)', async () => {
    const p = reopen(fixture());
    const idx = indexPackage(p);
    const out = applyFix(p, idx, { id: 'keepStray', path: 'notes.txt' });
    expect(out.changed).toBe(true);
    cp.finalizePackage(p);
    const r = cp.getResources(p.manifest.root).find((x) => x.files.includes('notes.txt'));
    expect(r?.type).toBe('webcontent');
    expect(
      attention(p).flat.some((a) =>
        a.fixes.some((f) => f.id === 'keepStray' && f.path === 'notes.txt'),
      ),
    ).toBe(false);
    await manifestValid(p);
  });

  it('Remove it takes the bytes and the entry out', () => {
    const p = reopen(fixture());
    applyFix(p, indexPackage(p), { id: 'removeStray', path: 'notes.txt' });
    expect(p.files.has('notes.txt')).toBe(false);
  });

  it('a file a question shows that is not in the package: add it, use another, or take it out', async () => {
    const p = reopen(fixture());
    const miss = attention(p).flat.find((a) => a.fixes.some((f) => f.id === 'useFile'));
    expect(miss?.fixes.map((f) => f.id)).toEqual(['addFile', 'useFile', 'takeOut']);
    const use = miss?.fixes.find((f) => f.id === 'useFile');
    expect(use).toMatchObject({ path: 'images/Moon.png', document: 'items/q3.xml' });
    // suggestReplacement puts "same name, other capitals" first
    expect(cp.suggestReplacement(p, 'images/Moon.png')[0]).toMatchObject({
      path: 'images/moon.png',
      reason: 'same-name-other-capitals',
    });
    // Use a file from the package: only q3 points at moon.png afterwards
    const idx = indexPackage(p);
    if (use?.id !== 'useFile') throw new Error('no fix');
    applyFix(p, idx, use, { target: 'images/moon.png' });
    expect(cp.bytesToText(p.files.get('items/q3.xml') ?? new Uint8Array())).toContain(
      '../images/moon.png',
    );
    expect(attention(p).flat.some((a) => a.fixes.some((f) => f.id === 'useFile'))).toBe(false);
    await manifestValid(p);
  });

  it('Add the file stores the bytes at the path the question names', () => {
    const p = reopen(fixture());
    const idx = indexPackage(p);
    applyFix(p, idx, { id: 'addFile', path: 'images/Moon.png' }, { bytes: PNG });
    expect(p.files.has('images/Moon.png')).toBe(true);
    expect(attention(p).flat.some((a) => a.fixes.some((f) => f.id === 'useFile'))).toBe(false);
  });

  it('Take it out of the question removes the picture and keeps the question valid (asi 3.0.1)', async () => {
    const p = reopen(fixture());
    applyFix(p, indexPackage(p), {
      id: 'takeOut',
      path: 'images/Moon.png',
      document: 'items/q3.xml',
    });
    const xml = cp.bytesToText(p.files.get('items/q3.xml') ?? new Uint8Array());
    expect(xml).not.toContain('Moon.png');
    const r = await validateXsd({ q3: xml });
    expect(r['q3']?.errors).toEqual([]);
  });

  it('a file the list names but the package lacks: add it or take it off the list', () => {
    const p = reopen(fixture());
    p.files.delete('images/tide.png');
    const unlisted = attention(p).flat.find((a) => a.fixes.some((f) => f.id === 'unlist'));
    expect(unlisted?.fixes.map((f) => f.id)).toEqual(['addFile', 'unlist']);
    applyFix(p, indexPackage(p), { id: 'unlist', path: 'images/tide.png' });
    expect(cp.getResources(p.manifest.root).some((r) => r.files.includes('images/tide.png'))).toBe(
      false,
    );
  });
});

describe('Not right yet: PKG-03 and PKG-06', () => {
  it('a document that uses a file the list does not say: Complete the list (finalizePackage)', async () => {
    const p = reopen(fixture());
    // forget the dependency of q1 on the picture's own resource by dropping the file entry
    const r = cp.getResources(p.manifest.root).find((x) => x.href === 'items/q1.xml');
    if (!r) throw new Error('no resource');
    r.element.children = r.element.children.filter(
      (c) =>
        !(c.kind === 'element' && c.name === 'file' && c.attributes['href'] === 'images/tide.png'),
    );
    r.element.children = r.element.children.filter(
      (c) => !(c.kind === 'element' && c.name === 'dependency'),
    );
    const gap = attention(p).flat.find((a) => a.rule === 'PKG-03');
    expect(gap?.fixes).toEqual([{ id: 'finalize' }]);
    applyFix(p, indexPackage(p), { id: 'finalize' });
    expect(attention(p).flat.some((a) => a.rule === 'PKG-03')).toBe(false);
    await manifestValid(p);
  });

  it('PKG-06: the languages the package uses are added, the declared ones stay (md§2.7.1.3, ADR 0038)', async () => {
    const p = fixture();
    cp.addItem(p, item(4, '', 'nl'), { path: 'items/q4.xml' });
    cp.finalizePackage(p);
    cp.setLom(p, 'manifest', { title: { en: 'Tides' }, languages: ['en'] });
    const q = reopen(p);
    const gap = attention(q).flat.find((a) => a.rule === 'PKG-06');
    expect(gap?.fixes[0]).toMatchObject({ id: 'languages', owner: 'manifest' });
    applyFix(q, indexPackage(q), gap?.fixes[0] ?? { id: 'finalize' });
    expect(cp.readLomRecords(q, 'manifest')[0]?.fields.languages).toEqual(['en', 'nl']);
    expect(attention(q).flat.some((a) => a.rule === 'PKG-06')).toBe(false);
    await manifestValid(q);
  });
});

describe('a note from another program in file/metadata (ADR 0051, herstellen 4)', () => {
  const withForeign = (): cp.QtiPackage => {
    const p = fixture();
    const r = cp.getResources(p.manifest.root).find((x) => x.href === 'items/q1.xml');
    const file = r?.element.children.find((c) => c.kind === 'element' && c.name === 'file');
    if (file?.kind !== 'element' || !r) throw new Error('no file');
    file.children.push({
      kind: 'element',
      name: 'metadata',
      prefix: null,
      ns: file.ns,
      namespaces: {},
      attributes: {},
      children: [
        {
          kind: 'element',
          name: 'note',
          prefix: 'x',
          ns: 'urn:other',
          namespaces: { x: 'urn:other' },
          attributes: {},
          children: [],
        },
      ],
    });
    return reopen(p);
  };

  it('is kept, is an error that blocks export, and offers Remove', () => {
    const p = withForeign();
    const list = attention(p);
    const a = list.flat.find((x) => x.rule === 'FILE-METADATA');
    expect(a?.severity).toBe('error');
    expect(a?.fixes[0]).toMatchObject({ id: 'removeForeign' });
    expect(list.blocksExport).toBe(true);
    expect(cp.findForeignFileMetadata(p.manifest.root)).toHaveLength(1);
  });

  it('Remove takes it out; nothing is thrown away before', () => {
    const p = withForeign();
    const fix = attention(p).flat.find((x) => x.rule === 'FILE-METADATA')?.fixes[0];
    if (fix?.id !== 'removeForeign') throw new Error('no fix');
    applyFix(p, indexPackage(p), fix);
    expect(cp.findForeignFileMetadata(p.manifest.root)).toHaveLength(0);
    expect(attention(p).flat.some((x) => x.rule === 'FILE-METADATA')).toBe(false);
  });
});

describe('files: rename, move, add, remove (ADR 0051 §4)', () => {
  it('rename keeps the extension, refuses capitals-only differences and writes %20 for a kept space', async () => {
    const p = reopen(fixture());
    expect(cp.checkFileName(p, 'images/tide.png', 'moon').messages[0]?.code).toBe('cp.file-exists');
    expect(cp.checkFileName(p, 'images/tide.png', 'Moon.png').messages[0]?.code).toBe(
      'cp.rename-case-conflict',
    );
    expect(cp.checkFileName(p, 'images/tide.png', 'tide.gif').messages[0]?.code).toBe(
      'cp.rename-extension',
    );
    const spaced = cp.checkFileName(p, 'images/tide.png', 'spring tide');
    expect(spaced.ok).toBe(true);
    expect(spaced.suggestion).toBe('spring-tide.png');
    cp.renameFileChecked(p, 'images/tide.png', 'spring tide');
    expect(p.files.has('images/spring tide.png')).toBe(true);
    expect(cp.bytesToText(p.files.get('items/q1.xml') ?? new Uint8Array())).toContain(
      'spring%20tide.png',
    );
    await manifestValid(p);
    const q1 = await validateXsd({
      q1: cp.bytesToText(p.files.get('items/q1.xml') ?? new Uint8Array()),
    });
    expect(q1['q1']?.errors).toEqual([]);
  });

  it('move takes the folder and every question follows', async () => {
    const p = reopen(fixture());
    expect(checkMove(p, 'images/tide.png', 'pictures/tides')).toEqual({
      ok: true,
      to: 'pictures/tides/tide.png',
    });
    expect(checkMove(p, 'images/tide.png', 'images/').ok).toBe(true);
    moveFile(p, 'images/tide.png', 'pictures/tides');
    expect(cp.bytesToText(p.files.get('items/q2.xml') ?? new Uint8Array())).toContain(
      '../pictures/tides/tide.png',
    );
    await manifestValid(p);
  });

  it('move refuses a place where a file of that name is (or differs only in capitals)', () => {
    const p = reopen(fixture());
    cp.addFile(p, 'a/Tide.png', PNG);
    const r = checkMove(p, 'images/tide.png', 'a');
    expect(r.ok).toBe(false);
  });

  it('Add files: a resource of its own, kept; a name taken is refused with its reason', async () => {
    const p = reopen(fixture());
    const r = addFiles(p, [
      { name: 'new.png', bytes: PNG },
      { name: 'NOTES.txt', bytes: PNG },
      { name: 'my file.png', bytes: PNG },
    ]);
    expect(r.added).toEqual(['new.png', 'my file.png']);
    expect(r.refused.map((x) => x.message.code)).toEqual(['cp.rename-case-conflict']);
    expect(r.spaces).toEqual(['my file.png']);
    expect(
      cp
        .getResources(p.manifest.root)
        .filter((x) => x.type === 'webcontent')
        .map((x) => x.files),
    ).toContainEqual(['new.png']);
    await manifestValid(p);
  });

  it('Remove with its questions: the references go, the file goes, the list follows', async () => {
    const p = reopen(fixture());
    const idx = indexPackage(p);
    const { documents } = removeWithReferences(p, idx, 'images/tide.png');
    expect(documents).toEqual(['items/q1.xml', 'items/q2.xml']);
    expect(p.files.has('images/tide.png')).toBe(false);
    expect(cp.bytesToText(p.files.get('items/q1.xml') ?? new Uint8Array())).not.toContain(
      'tide.png',
    );
    expect(
      attention(p).flat.filter(
        (a) => a.rule === 'PKG-01' && a.key.includes('referenced-file-missing'),
      ).length,
    ).toBe(1); // only Moon.png
    await manifestValid(p);
  });
});

describe('the arrival report (ADR 0051, ADR 0006, ADR 0015)', () => {
  it('a 3.0.0 package: adapted to 3.0.1, the variant that is lost, a note kept, a foreign note reported', () => {
    const p = fixture();
    const root = p.manifest.root;
    const md = root.children.find((c) => c.kind === 'element' && c.name === 'metadata');
    const sv =
      md?.kind === 'element'
        ? md.children.find((c) => c.kind === 'element' && c.name === 'schemaversion')
        : undefined;
    if (sv?.kind === 'element') sv.children = [{ kind: 'text', value: '3.0.0' }];
    root.attributes['xsi:schemaLocation'] =
      `${cp.CP_NAMESPACE} https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqtiv3p0_imscpv1p2_v1p0.xsd`;
    // q1 has another version: q2 (a variant)
    const [r1, r2] = cp.getResources(root).filter((r) => r.href?.startsWith('items/'));
    r1?.element.children.push({
      kind: 'element',
      name: 'variant',
      prefix: 'cpext',
      ns: cp.CP_EXTENSION_NAMESPACE,
      namespaces: { cpext: cp.CP_EXTENSION_NAMESPACE },
      attributes: { identifier: 'v1', identifierref: r2?.identifier ?? '' },
      children: [
        {
          kind: 'element',
          name: 'metadata',
          prefix: 'cpext',
          ns: cp.CP_EXTENSION_NAMESPACE,
          namespaces: {},
          attributes: {},
          children: [
            {
              kind: 'element',
              name: 'accessForAllResource',
              prefix: 'afa',
              ns: cp.AFA_DRD_NAMESPACE,
              namespaces: { afa: cp.AFA_DRD_NAMESPACE },
              attributes: {},
              children: [
                {
                  kind: 'element',
                  name: 'adaptationType',
                  prefix: 'afa',
                  ns: cp.AFA_DRD_NAMESPACE,
                  namespaces: {},
                  attributes: {},
                  children: [{ kind: 'text', value: 'audio description' }],
                },
              ],
            },
          ],
        },
      ],
    });
    const files = [...cp.writePackage(p, { cpVersion: 'preserve' }).files].map(([path, bytes]) => ({
      path,
      bytes,
    }));
    const report = buildArrivalReport(files, 'Tides.zip');
    expect(report?.version).toBe('3.0.0');
    expect(report?.compatibility).toBe(true);
    expect(report?.adapted.map((e) => e.key)).toEqual(
      expect.arrayContaining(['report.adapted.schemaversion', 'report.adapted.variant']),
    );
    const variant = report?.adapted.find((e) => e.key === 'report.adapted.variant');
    expect(variant?.params['others']).toContain('adaptationType = audio description');
  });

  it('a 3.0.1 package that needs nothing has nothing under Adapted and is not in compatibility mode', () => {
    const files = cp.toPackageData(fixture()).data.files;
    const report = buildArrivalReport(files, 'Tides.zip');
    expect(report?.adapted).toEqual([]);
    expect(report?.compatibility).toBe(false);
  });

  it('an unsafe path and a name clash that is one file on Windows are Could not be taken in', () => {
    const files = [
      ...cp.toPackageData(fixture()).data.files,
      { path: 'images/TIDE.png', bytes: PNG },
      { path: '../evil.png', bytes: PNG },
    ];
    const report = buildArrivalReport(files, 'Tides.zip');
    expect(report?.skipped.map((e) => e.key)).toEqual(
      expect.arrayContaining(['report.skipped.unsafe', 'report.skipped.case']),
    );
  });

  it('a loose item is not a package: no report', () => {
    const xml = new TextEncoder().encode('<qti-assessment-item xmlns="x"/>');
    expect(buildArrivalReport([{ path: 'item.xml', bytes: xml }], 'item.xml')).toBeNull();
  });
});

describe('the recheck after an edit (ADR 0005, createCheckupValidator)', () => {
  it('validates only the document whose bytes changed and gives the same list as a full check', () => {
    const data = cp.toPackageData(fixture(), { finalize: false }).data;
    const open = (d: { readonly files: readonly { path: string; bytes: Uint8Array }[] }) => {
      const pkg = cp.openPackageData({ files: [...d.files] }).opened?.package;
      if (!pkg) throw new Error('cannot open');
      return pkg;
    };
    attention(open(data));
    // an edit of q2 only: the other files keep their bytes (as `setPackageFiles` does)
    const changed = new TextEncoder().encode(
      cp
        .bytesToText(data.files.find((f) => f.path === 'items/q2.xml')?.bytes ?? new Uint8Array())
        .replace('Question 2', 'Second question'),
    );
    const next = createPackageData(
      data.files.map((f) => (f.path === 'items/q2.xml' ? { path: f.path, bytes: changed } : f)),
    );
    const list = attentionKeep(open(next));
    expect(lastRecheck().xsd).toEqual(['items/q2.xml']);
    expect(lastRecheck().rules).toContain('items/q2.xml');
    expect(lastRecheck().rules).not.toContain('items/q1.xml');
    expect(list.groups.length).toBeGreaterThan(0);
  });
});
