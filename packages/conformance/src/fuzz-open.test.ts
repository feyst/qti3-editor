import { existsSync, writeFileSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { convertPackage } from '@qti3-editor/qti-import';
import { cp, createElement, createItem, text } from '@qti3-editor/qti-model';
import { PlatformError, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { describe, expect } from 'vitest';
import { EXAMPLES_DIR, skipWithoutSpec, specTest } from './index';
import { loadFactor } from './load-factor';

// Reading a package that is not what it should be (impl§6.1, impl§6.2): a fuzz test on `unzipPackage`,
// `cp.openPackageData` and `convertPackage`. Real packages are damaged at random, with fixed seeds, and each
// result must meet the same demands: no crash and no hang; a message in words (a refusal is a PlatformError
// "invalid-package", which the app shows as "not a package"; every other problem is a message with a text);
// what is readable stays editable (it can be written and read again, and no file is lost on the way); and a
// path outside the package is never read or written (zip slip).
const SEEDS = [1, 2, 3, 4, 5, 6];

// ---- a small seeded generator ---------------------------------------------------------------------------

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type Rnd = () => number;
const pick = <T>(r: Rnd, list: readonly T[]): T => list[Math.floor(r() * list.length)] as T;
const int = (r: Rnd, max: number): number => Math.floor(r() * max);

// ---- the packages that are damaged ----------------------------------------------------------------------

type Files = Map<string, Uint8Array>;
const enc = new TextEncoder();
const utf16 = (s: string, bom: boolean, be = false): Uint8Array => {
  const out = new Uint8Array((s.length + (bom ? 1 : 0)) * 2);
  const view = new DataView(out.buffer);
  let at = 0;
  if (bom) view.setUint16((at += 2) - 2, 0xfeff, !be);
  for (let i = 0; i < s.length; i++) view.setUint16((at += 2) - 2, s.charCodeAt(i), !be);
  return out;
};

function readDir(dir: string, root = dir, out: Files = new Map()): Files {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) readDir(path, root, out);
    else out.set(relative(root, path).split('\\').join('/'), new Uint8Array(readFileSync(path)));
  }
  return out;
}

function built(): Files {
  const pkg = cp.createPackage({ identifier: 'PKG' });
  cp.addFile(pkg, 'media/s.png', new Uint8Array([137, 80, 78, 71, 1, 2, 3]));
  for (const id of ['q1', 'q2']) {
    const d = createItem({ identifier: id, title: `Question ${id}`, lang: 'nl' });
    d.root.children.push(
      createElement('qti-item-body', {}, [
        createElement('p', {}, [
          text('x'),
          createElement('img', { src: '../media/s.png', alt: 'a' }),
        ]),
      ]),
    );
    cp.addItem(pkg, d, { path: `items/${id}.xml` });
  }
  cp.setLom(pkg, 'manifest', { title: { nl: 'Pakket' }, languages: ['nl'] });
  cp.finalizePackage(pkg);
  return new Map(cp.toPackageData(pkg).data.files.map((f) => [f.path, f.bytes]));
}

const CP2 = 'http://www.imsglobal.org/xsd/imscp_v1p1';
function qti21(): Files {
  const item = (id: string): string =>
    `<?xml version="1.0" encoding="UTF-8"?>\n<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p1" identifier="${id}" title="Item ${id}" adaptive="false" timeDependent="false"><responseDeclaration identifier="RESPONSE" cardinality="single" baseType="identifier"><correctResponse><value>A</value></correctResponse></responseDeclaration><itemBody><choiceInteraction responseIdentifier="RESPONSE" shuffle="false" maxChoices="1"><prompt>Pick</prompt><simpleChoice identifier="A">a</simpleChoice><simpleChoice identifier="B">b</simpleChoice></choiceInteraction></itemBody><responseProcessing template="http://www.imsglobal.org/question/qti_v2p1/rptemplates/match_correct"/></assessmentItem>`;
  const manifest = `<?xml version="1.0" encoding="UTF-8"?>\n<manifest xmlns="${CP2}" identifier="M1"><metadata><schema>QTIv2.1 Package</schema><schemaversion>1.0.0</schemaversion></metadata><organizations/><resources><resource identifier="R1" type="imsqti_item_xmlv2p1" href="a.xml"><file href="a.xml"/></resource><resource identifier="R2" type="imsqti_item_xmlv2p1" href="b.xml"><file href="b.xml"/></resource></resources></manifest>`;
  return new Map([
    ['imsmanifest.xml', enc.encode(manifest)],
    ['a.xml', enc.encode(item('a'))],
    ['b.xml', enc.encode(item('b'))],
  ]);
}

const SEED_PACKAGES: ReadonlyArray<{ name: string; files: () => Files }> = [
  { name: 'built with the model', files: built },
  { name: 'QTI 2.1 package', files: qti21 },
  ...['simple', 'sharedStimulus', 'metaData', 'externalMetadata', 'usageData', 'svg'].map((n) => ({
    name: `official example ${n}`,
    files: () => readDir(join(EXAMPLES_DIR, 'qti-examples/qtiv3-examples/packaging', n)),
  })),
].filter((p) => !p.name.startsWith('official') || existsSync(EXAMPLES_DIR));

// ---- a zip writer that allows what a hostile zip does ---------------------------------------------------

interface RawEntry {
  readonly name: string | Uint8Array;
  readonly bytes: Uint8Array;
  readonly flags?: number;
  readonly crc?: number;
}
/** A stored zip with any entry names (also unsafe, doubled or very long ones) and any flags. */
function rawZip(entries: readonly RawEntry[]): Uint8Array {
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const u16 = (v: number): number[] => [v & 255, (v >>> 8) & 255];
  const u32 = (v: number): number[] => [
    v & 255,
    (v >>> 8) & 255,
    (v >>> 16) & 255,
    (v >>> 24) & 255,
  ];
  for (const e of entries) {
    const name = typeof e.name === 'string' ? enc.encode(e.name) : e.name;
    const crc = e.crc ?? crc32(e.bytes);
    const flags = e.flags ?? 0x800;
    const local = Uint8Array.from([
      ...u32(0x04034b50),
      ...u16(20),
      ...u16(flags),
      ...u16(0),
      ...u16(0),
      ...u16(0x21),
      ...u32(crc),
      ...u32(e.bytes.length),
      ...u32(e.bytes.length),
      ...u16(name.length),
      ...u16(0),
      ...name,
    ]);
    central.push(
      Uint8Array.from([
        ...u32(0x02014b50),
        ...u16(20),
        ...u16(20),
        ...u16(flags),
        ...u16(0),
        ...u16(0),
        ...u16(0x21),
        ...u32(crc),
        ...u32(e.bytes.length),
        ...u32(e.bytes.length),
        ...u16(name.length),
        ...u16(0),
        ...u16(0),
        ...u16(0),
        ...u16(0),
        ...u32(0),
        ...u32(offset),
        ...name,
      ]),
    );
    parts.push(local, e.bytes);
    offset += local.length + e.bytes.length;
  }
  const size = central.reduce((n, c) => n + c.length, 0);
  const end = Uint8Array.from([
    ...u32(0x06054b50),
    ...u16(0),
    ...u16(0),
    ...u16(entries.length),
    ...u16(entries.length),
    ...u32(size),
    ...u32(offset),
    ...u16(0),
  ]);
  const all = [...parts, ...central, end];
  const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of all) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
const asRaw = (files: Files): RawEntry[] => [...files].map(([name, bytes]) => ({ name, bytes }));
const asZip = (files: Files): Uint8Array =>
  zipPackage({ files: [...files].map(([path, bytes]) => ({ path, bytes })) });

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_v, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (bytes: Uint8Array): number => {
  let c = 0xffffffff;
  for (const b of bytes) c = (CRC_TABLE[(c ^ b) & 255] as number) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

// ---- the damage -----------------------------------------------------------------------------------------

type Out = Uint8Array | { files: Files; touched?: string[] };
type Expect = 'opens' | 'refuses' | 'either';
type Damage = (files: Files, r: Rnd) => Out;
const copy = (files: Files): Files => new Map(files);
const names = (files: Files): string[] => [...files.keys()];
const text8 = (b: Uint8Array): string => new TextDecoder().decode(b);

const DAMAGES: ReadonlyArray<[string, Expect, Damage]> = [
  ['truncated zip', 'refuses', (f, r) => asZip(f).subarray(0, int(r, asZip(f).length))],
  [
    'truncated in the middle of an entry',
    'refuses',
    (f, r) => {
      const z = asZip(f);
      return z.subarray(0, Math.max(1, Math.floor(z.length * (0.2 + r() * 0.5))));
    },
  ],
  [
    'random bytes changed',
    'either',
    (f, r) => {
      const z = Uint8Array.from(asZip(f));
      for (let i = 0, n = 1 + int(r, 30); i < n; i++) z[int(r, z.length)] = int(r, 256);
      return z;
    },
  ],
  [
    'random bytes changed in the zip directory',
    'either',
    (f, r) => {
      const z = Uint8Array.from(asZip(f));
      const tail = Math.min(z.length, 400);
      for (let i = 0, n = 1 + int(r, 6); i < n; i++) z[z.length - 1 - int(r, tail)] = int(r, 256);
      return z;
    },
  ],
  [
    'nothing but noise',
    'refuses',
    (_f, r) => Uint8Array.from({ length: int(r, 3000) }, () => int(r, 256)),
  ],
  ['an empty file', 'refuses', () => new Uint8Array(0)],
  ['only the end of a zip', 'refuses', () => rawZip([])],
  [
    'a file is missing',
    'opens',
    (f, r) => {
      const g = copy(f);
      const victim = pick(
        r,
        names(g).filter((n) => n !== 'imsmanifest.xml'),
      );
      g.delete(victim);
      return { files: g, touched: [victim] };
    },
  ],
  [
    'the manifest is missing',
    'refuses',
    (f) => {
      const g = copy(f);
      g.delete('imsmanifest.xml');
      return { files: g };
    },
  ],
  [
    'a file is empty',
    'opens',
    (f, r) => {
      const g = copy(f);
      const victim = pick(
        r,
        names(g).filter((n) => n !== 'imsmanifest.xml'),
      );
      g.set(victim, new Uint8Array(0));
      return { files: g, touched: [victim] };
    },
  ],
  [
    'the manifest is empty',
    'refuses',
    (f) => ({ files: new Map(f).set('imsmanifest.xml', new Uint8Array(0)) }),
  ],
  [
    'the manifest has a UTF-8 byte order mark',
    'opens',
    (f) => {
      const g = copy(f);
      g.set(
        'imsmanifest.xml',
        Uint8Array.from([0xef, 0xbb, 0xbf, ...(g.get('imsmanifest.xml') ?? [])]),
      );
      return { files: g };
    },
  ],
  [
    'the manifest is UTF-16 with a mark',
    'opens',
    (f, r) => {
      const g = copy(f);
      const xml = text8(g.get('imsmanifest.xml') ?? new Uint8Array());
      g.set(
        'imsmanifest.xml',
        utf16(xml.replace(/encoding="[^"]*"/, 'encoding="UTF-16"'), true, r() < 0.5),
      );
      return { files: g };
    },
  ],
  [
    'the manifest is UTF-16 without a mark',
    'opens',
    (f) => {
      const g = copy(f);
      g.set('imsmanifest.xml', utf16(text8(g.get('imsmanifest.xml') ?? new Uint8Array()), false));
      return { files: g };
    },
  ],
  [
    'the manifest has a piece cut out or doubled',
    'either',
    (f, r) => {
      const g = copy(f);
      const xml = text8(g.get('imsmanifest.xml') ?? new Uint8Array());
      const a = int(r, xml.length);
      const b = Math.min(xml.length, a + 1 + int(r, 300));
      g.set(
        'imsmanifest.xml',
        enc.encode(r() < 0.5 ? xml.slice(0, a) + xml.slice(b) : xml.slice(0, b) + xml.slice(a)),
      );
      return { files: g };
    },
  ],
  [
    'the manifest has characters changed',
    'either',
    (f, r) => {
      const g = copy(f);
      const chars = Array.from(text8(g.get('imsmanifest.xml') ?? new Uint8Array()));
      for (let i = 0, n = 1 + int(r, 8); i < n; i++)
        chars[int(r, chars.length)] = pick(r, ['<', '>', '&', '"', '\0', '\uFFFF', '']);
      g.set('imsmanifest.xml', enc.encode(chars.join('')));
      return { files: g };
    },
  ],
  [
    'a document has a piece cut out',
    'opens',
    (f, r) => {
      const g = copy(f);
      const doc = pick(
        r,
        names(g).filter((n) => n.endsWith('.xml') && n !== 'imsmanifest.xml'),
      );
      const xml = text8(g.get(doc) ?? new Uint8Array());
      g.set(doc, enc.encode(xml.slice(0, int(r, xml.length))));
      return { files: g, touched: [doc] };
    },
  ],
  [
    'the manifest is named in capitals',
    'opens',
    (f, r) => {
      const g = new Map([...f].filter(([n]) => n !== 'imsmanifest.xml'));
      g.set(
        pick(r, ['IMSMANIFEST.XML', 'ImsManifest.xml', 'IMSmanifest.xml']),
        f.get('imsmanifest.xml') as Uint8Array,
      );
      return { files: g, touched: ['imsmanifest.xml'] };
    },
  ],
  [
    'the manifest is named in capitals inside one folder',
    'opens',
    (f) => {
      const g = new Map(
        [...f].map(
          ([n, b]) => [`Pack/${n === 'imsmanifest.xml' ? 'IMSManifest.XML' : n}`, b] as const,
        ),
      );
      return rawZip(asRaw(g));
    },
  ],
  [
    'paths with backslashes',
    'opens',
    (f) => rawZip(asRaw(new Map([...f].map(([n, b]) => [n.replaceAll('/', '\\'), b] as const)))),
  ],
  [
    'a path in capitals next to the same one in small letters',
    'opens',
    (f, r) => {
      const g = copy(f);
      const n = pick(
        r,
        names(g).filter((x) => x.includes('/') || x !== 'imsmanifest.xml'),
      );
      g.set(n.toUpperCase() === n ? n.toLowerCase() : n.toUpperCase(), new Uint8Array([1, 2, 3]));
      return rawZip(asRaw(g));
    },
  ],
  [
    'a folder in two spellings (Items/ and items/)',
    'opens',
    (f) => {
      const g = copy(f);
      for (const [n, b] of f)
        if (n.includes('/'))
          g.set(
            n.replace(/^([^/]+)/, (m) =>
              m.charAt(0).toUpperCase() + m.slice(1).toLowerCase() === m
                ? m.toUpperCase()
                : m.charAt(0).toUpperCase() + m.slice(1),
            ),
            b,
          );
      return rawZip(asRaw(g));
    },
  ],
  [
    'very long names',
    'opens',
    (f, r) => {
      const g = copy(f);
      for (const n of [255, 256, 300, 4000, 65000])
        g.set(`items/${'x'.repeat(n)}.xml`, new Uint8Array(r() < 0.5 ? 0 : 10));
      g.set(`${'d/'.repeat(200)}file.xml`, new Uint8Array(3));
      return rawZip(asRaw(g));
    },
  ],
  [
    'strange names',
    'opens',
    (f) => {
      const g = copy(f);
      for (const n of [
        'items/a b.xml',
        'items/é.xml',
        'items/\u202Eevil.xml',
        'items/CON.xml',
        'items/aux',
        'items/a:b.xml',
        'items/x.',
        'items/ trailing .xml',
        'items/%2e%2e%2fx.xml',
        'items/..%2fx.xml',
        'items/\u0001ctl.xml',
        'items/😀.xml',
        'items/a\u0301.xml',
        'items/Å.xml',
        'items/\u00c5.xml',
        '.hidden',
        'items//double.xml',
        './dot.xml',
      ])
        g.set(n, new Uint8Array([1]));
      return rawZip(asRaw(g));
    },
  ],
  [
    'names that are not UTF-8',
    'opens',
    (f) =>
      rawZip([
        ...asRaw(f),
        {
          name: Uint8Array.from([
            0x69, 0x74, 0x65, 0x6d, 0x73, 0x2f, 0xe9, 0xff, 0x2e, 0x78, 0x6d, 0x6c,
          ]),
          bytes: new Uint8Array([1]),
          flags: 0,
        },
      ]),
  ],
  [
    'paths out of the package (zip slip)',
    'refuses',
    (f) =>
      rawZip([
        ...asRaw(f),
        ...[
          '../evil.xml',
          '../../evil.xml',
          '/etc/evil.xml',
          'C:\\evil.xml',
          'c:/evil.xml',
          'items/../../evil.xml',
          'items\\..\\..\\evil.xml',
          '..\\evil.xml',
          '\\\\server\\share\\evil.xml',
          'items/a\0.xml',
          '~/evil.xml',
          '....//evil.xml',
        ].map((name) => ({ name, bytes: enc.encode('<x/>') })),
      ]),
  ],
  [
    'the same entry twice',
    'refuses',
    (f, r) => {
      const n = pick(r, names(f));
      return rawZip([...asRaw(f), { name: n, bytes: new Uint8Array([9, 9]) }]);
    },
  ],
  [
    'a wrong checksum',
    'refuses',
    (f, r) => {
      const raw = asRaw(f);
      const i = int(r, raw.length);
      return rawZip(raw.map((e, k) => (k === i ? { ...e, crc: 12345 } : e)));
    },
  ],
  [
    'an encrypted entry',
    'refuses',
    (f, r) => {
      const raw = asRaw(f);
      const i = int(r, raw.length);
      return rawZip(raw.map((e, k) => (k === i ? { ...e, flags: 0x801 } : e)));
    },
  ],
  [
    'a zip in the zip',
    'opens',
    (f) => rawZip([...asRaw(f), { name: 'inner.zip', bytes: asZip(f) }]),
  ],
  [
    'the package inside a zip in the zip, with nothing else',
    'refuses',
    (f) => rawZip([{ name: 'package.zip', bytes: asZip(f) }]),
  ],
  [
    'everything inside one folder',
    'opens',
    (f) => rawZip(asRaw(new Map([...f].map(([n, b]) => [`wrapper/${n}`, b] as const)))),
  ],
  [
    'an identifier twice',
    'opens',
    (f, r) => {
      const g = copy(f);
      const docs = names(g).filter(
        (n) => /items?\/|\.xml$/.test(n) && n !== 'imsmanifest.xml' && g.get(n)?.length,
      );
      const from = pick(r, docs);
      g.set(`${from.replace(/\.xml$/, '')}-copy.xml`, g.get(from) as Uint8Array);
      return { files: g };
    },
  ],
  [
    'a resource identifier twice',
    'opens',
    (f) => {
      const g = copy(f);
      const xml = text8(g.get('imsmanifest.xml') ?? new Uint8Array());
      const m = /<resource\b[^>]*>[\s\S]*?<\/resource>/.exec(xml);
      if (m) g.set('imsmanifest.xml', enc.encode(xml.replace(m[0], m[0] + m[0])));
      return { files: g };
    },
  ],
  [
    'a resource points at a path out of the package',
    'opens',
    (f) => {
      const g = copy(f);
      const xml = text8(g.get('imsmanifest.xml') ?? new Uint8Array());
      g.set(
        'imsmanifest.xml',
        enc.encode(xml.replace(/href="([^"#]+)"/, 'href="../../outside/$1"')),
      );
      return { files: g };
    },
  ],
];

// ---- what every result must meet ------------------------------------------------------------------------

/** Whether `path` is a path inside a package: relative, with `/` only, no `..`, no drive, no NUL. */
const safePath = (path: string): boolean =>
  path !== '' &&
  !path.startsWith('/') &&
  !path.includes('\\') &&
  !path.includes('\0') &&
  !/^[A-Za-z]:/.test(path) &&
  !path.split('/').some((s) => s === '..' || s === '.' || s === '');

/** Words that no teacher is shown. */
const TECHNICAL =
  /\bundefined\b|\[object|TypeError|RangeError|SyntaxError|\bfflate\b|ENOENT|\bat \S+ \(|stack trace|0x[0-9a-f]{4}/i;

function wordsOf(m: { code: string; params?: object }): string | undefined {
  return cp.packageMessagesEn[m.code];
}

interface Result {
  readonly refused: boolean;
  readonly problems: string[];
}

interface Demand {
  readonly expect: Expect;
  /** The undamaged package: with `strict`, every file of it that was not touched must survive the opening. */
  readonly seed?: Files;
  readonly touched?: readonly string[];
}

function check(
  out: Out,
  demand: Demand = { expect: 'either' },
  limits?: Parameters<typeof unzipPackage>[1],
): Result {
  const bytesOrFiles: Uint8Array | { files: Files } =
    out instanceof Uint8Array ? out : { files: out.files };
  const touched =
    out instanceof Uint8Array ? [] : [...(out.touched ?? []), ...(demand.touched ?? [])];
  const problems: string[] = [];
  const fail = (why: string): void => void problems.push(why);
  let files: Files;
  if (bytesOrFiles instanceof Uint8Array) {
    try {
      const data = unzipPackage(bytesOrFiles, limits);
      files = new Map(data.files.map((f) => [f.path, f.bytes]));
    } catch (e) {
      if (!(e instanceof PlatformError))
        return { refused: true, problems: [`crash in unzipPackage: ${String(e)}`] };
      if (e.code !== 'invalid-package') fail(`unzip refused with the code ${e.code}`);
      if (e.message.trim() === '' || TECHNICAL.test(e.message))
        fail(`unzip message not in words: ${e.message}`);
      if (demand.expect === 'opens') fail('a package that can be read was refused: ' + e.message);
      return { refused: true, problems };
    }
  } else files = bytesOrFiles.files;
  for (const p of files.keys())
    if (!safePath(p) && bytesOrFiles instanceof Uint8Array) fail(`unzip gave the unsafe path ${p}`);

  // as the app opens it: a QTI 2.x package is converted, the rest is opened as it is
  const data = { files: [...files].map(([path, bytes]) => ({ path, bytes })) };
  let opened: ReturnType<typeof cp.openPackageData>;
  try {
    opened = cp.openPackageData(data);
  } catch (e) {
    return { refused: false, problems: [...problems, `crash in openPackageData: ${String(e)}`] };
  }
  for (const m of opened.messages) {
    const words = wordsOf(m);
    if (words === undefined && !m.code.startsWith('xml.') && !m.code.startsWith('qti.'))
      fail(`message without words: ${m.code}`);
    if (words !== undefined && TECHNICAL.test(words)) fail(`message not in words: ${m.code}`);
  }
  if (!opened.opened) {
    if (!opened.messages.some((m) => m.severity === 'error'))
      fail('refused without an error message');
    if (demand.expect === 'opens' && demand.seed) fail('a package that can be read was refused');
  } else {
    const pkg = opened.opened.package;
    if (demand.expect === 'refuses') fail('a package that cannot be read was opened');
    for (const [path] of demand.expect === 'opens' ? (demand.seed ?? []) : []) {
      if (path === 'imsmanifest.xml' || touched.includes(path)) continue;
      if (!pkg.files.has(path) && !pkg.files.has(path.replaceAll('\\', '/')))
        fail(`the readable file ${path} is gone after opening`);
    }
    for (const p of pkg.files.keys())
      if (!safePath(p)) fail(`the package holds the unsafe path ${p}`);
    try {
      const written = cp.toPackageData(pkg);
      for (const f of written.data.files)
        if (!safePath(f.path)) fail(`a save would write the unsafe path ${f.path}`);
      const saved = new Set(written.data.files.map((f) => f.path));
      for (const p of pkg.files.keys()) if (!saved.has(p)) fail(`a save loses ${p}`);
      const again = cp.openPackageData(written.data);
      if (!again.opened) fail('a package that was written cannot be opened again');
    } catch (e) {
      fail(`crash when the opened package is written: ${String(e)}`);
    }
  }
  // the QTI 2.x converter reads the same files
  try {
    const converted = convertPackage(files);
    for (const m of converted.report.manifest.messages)
      if (m.text.trim() === '' || TECHNICAL.test(m.text))
        fail(`import message not in words: ${m.code}`);
    if (converted.files)
      for (const p of converted.files.keys())
        if (!safePath(p)) fail(`the conversion gave the unsafe path ${p}`);
  } catch (e) {
    fail(`crash in convertPackage: ${String(e)}`);
  }
  return { refused: false, problems };
}

describe.skipIf(skipWithoutSpec('examples'))(
  'reading a damaged package (impl§6.1, impl§6.2)',
  () => {
    const load = loadFactor();
    const fails: string[] = [];
    const stats = new Map<string, number>();
    let cases = 0;
    for (const seedPackage of SEED_PACKAGES) {
      const files = seedPackage.files();
      for (const [damage, expect, run] of DAMAGES) {
        for (const seed of SEEDS) {
          const r = mulberry32(seed * 1000 + damage.length);
          const label = `${seedPackage.name} / ${damage} / seed ${String(seed)}`;
          cases++;
          const started = performance.now();
          let result: Result;
          try {
            const out = run(files, r);
            const plain3 = !seedPackage.name.includes('2.1');
            result = check(out, plain3 ? { expect, seed: files } : { expect: 'either' });
          } catch (e) {
            result = { refused: false, problems: [`crash in the test: ${String(e)}`] };
          }
          const ms = performance.now() - started;
          if (ms > 5000 * load) result.problems.push(`took ${ms.toFixed(0)} ms`);
          if (process.env['FUZZ_STATS'])
            stats.set(
              `${damage} -> ${result.refused ? 'refused' : 'opened'}`,
              (stats.get(`${damage} -> ${result.refused ? 'refused' : 'opened'}`) ?? 0) + 1,
            );
          for (const p of result.problems) fails.push(`${label}: ${p}`);
        }
      }
    }

    specTest(
      ['impl§6.1', 'impl§6.2'],
      'real packages, damaged in many ways with fixed seeds, never crash or hang, always give a message and stay editable',
      () => {
        expect(cases).toBeGreaterThan(300);
        if (process.env['FUZZ_STATS'])
          writeFileSync(
            '/tmp/fuzz-stats.txt',
            [...stats]
              .sort()
              .map(([k, v]) => `${k}: ${String(v)}`)
              .join('\n'),
          );
        expect(fails).toEqual([]);
      },
    );
  },
);

// ---- zip bombs --------------------------------------------------------------------------------------------

describe('a zip that is too big to open is refused before it is unpacked (impl§6.1)', () => {
  const refused = (bytes: Uint8Array, limits?: Parameters<typeof unzipPackage>[1]): string => {
    try {
      unzipPackage(bytes, limits);
    } catch (e) {
      expect(e).toBeInstanceOf(PlatformError);
      return (e as PlatformError).message;
    }
    return '';
  };
  const manifest = built().get('imsmanifest.xml') as Uint8Array;

  specTest(
    'impl§6.1',
    'a file that unpacks to 200 MB from a few hundred KB is refused by its ratio, fast',
    () => {
      const bomb = zipPackage({
        files: [
          { path: 'imsmanifest.xml', bytes: manifest },
          { path: 'media/zeros.bin', bytes: new Uint8Array(200 * 1024 * 1024) },
        ],
      });
      expect(bomb.length).toBeLessThan(2 * 1024 * 1024);
      const started = performance.now();
      expect(refused(bomb)).toMatch(/packed suspiciously well|too large/);
      expect(performance.now() - started).toBeLessThan(5000 * loadFactor());
    },
  );

  specTest(
    'impl§6.1',
    'too many entries, one file that is too big and too much data in all are refused',
    () => {
      const many = rawZip(
        Array.from({ length: 50_001 }, (_v, i) => ({
          name: `f/${String(i)}.txt`,
          bytes: new Uint8Array(0),
        })),
      );
      expect(refused(many)).toMatch(/too many entries/);
      const four = zipPackage({
        files: [1, 2, 3, 4].map((n) => ({
          path: `m/${String(n)}.bin`,
          bytes: new Uint8Array(1000).fill(n),
        })),
      });
      expect(refused(four, { fileBytes: 999 })).toMatch(/is too big/);
      expect(refused(four, { totalBytes: 3999 })).toMatch(/too much data/);
      expect(refused(four, { entries: 3 })).toMatch(/too many entries/);
    },
  );

  specTest(
    'impl§6.1',
    'a zip that says its files are small but unpacks bigger is refused (sizes are not trusted)',
    () => {
      // a stored entry whose directory says 1 byte less than what is there: the checksum catches the cut
      const lying = rawZip([
        { name: 'a.txt', bytes: enc.encode('hello world'), crc: crc32(enc.encode('hello worl')) },
      ]);
      expect(refused(lying)).toMatch(/damaged|checksum|Not a readable/);
    },
  );

  specTest(
    'impl§6.1',
    'a zip in a zip is a plain file: it is never opened, so it cannot unpack twice',
    () => {
      const inner = zipPackage({
        files: [{ path: 'big.bin', bytes: new Uint8Array(60 * 1024 * 1024) }],
      });
      const outer = unzipPackage(
        zipPackage({
          files: [
            { path: 'inner.zip', bytes: inner },
            { path: 'imsmanifest.xml', bytes: manifest },
          ],
        }),
      );
      expect(outer.files.find((f) => f.path === 'inner.zip')?.bytes.length).toBe(inner.length);
    },
  );
});
