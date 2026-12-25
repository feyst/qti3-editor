import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { unzipPackage } from '@qti3-editor/platform';
import { convertPackage, convertQti2, convertTestDocument } from '@qti3-editor/qti-import';
import {
  cp,
  parseDocument,
  validate,
  validatePackage,
  type PackageInfo,
  type validation,
  type XmlDocument,
} from '@qti3-editor/qti-model';
import { REPO_ROOT } from '../paths';

/**
 * The official QTI 2.x examples (spec/examples-qti2 and spec/examples-qti21, fetched by
 * `node spec/tools/fetch-qti2.mjs`) as the validation layer sees them after the import: what a
 * teacher gets on the screen right after File > Open of such a file. Ids are
 * `qti2:<path>` (2.2 items and tests), `qti21:<path>` (2.1 items) and `qti2-package:<zip>:<path>`.
 */
const DIR_22 = join(REPO_ROOT, 'spec/examples-qti2/qtiv2p2-examples');
const DIR_21 = join(REPO_ROOT, 'spec/examples-qti21');

/** Gets the corpus when this checkout lacks it; fails loudly, so that nothing is skipped. */
export function ensureQti2Corpus(): void {
  execFileSync(process.execPath, [join(REPO_ROOT, 'spec/tools/ensure-qti2.mjs')], {
    stdio: 'inherit',
  });
}

const walk = (dir: string): string[] =>
  readdirSync(dir)
    .sort()
    .flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? walk(p) : [p];
    });

const slash = (p: string): string => p.split('\\').join('/');

export interface ConvertedDocument {
  readonly id: string;
  readonly doc: XmlDocument;
  /** The package of a document of a converted package. */
  readonly info?: PackageInfo;
  readonly path?: string;
}

/** Items and tests converted one by one (a loose file opened with File > Open). */
function looseDocuments(): ConvertedDocument[] {
  ensureQti2Corpus();
  const out: ConvertedDocument[] = [];
  for (const [dir, prefix] of [
    [DIR_22, 'qti2'],
    [DIR_21, 'qti21'],
  ] as const) {
    for (const file of walk(dir).filter((f) => f.endsWith('.xml'))) {
      const xml = readFileSync(file, 'utf8');
      const head = xml.slice(0, 3000);
      const result = /<(?:\w+:)?assessmentItem[\s>]/.test(head)
        ? convertQti2(xml)
        : /<(?:\w+:)?assessmentTest[\s>]/.test(head)
          ? convertTestDocument(xml, 'test')
          : null;
      // The files inside the CAT packages are read through their package below.
      if (!result?.output || /\/CAT\/.*\/CAT_Test01_Adaptive_\w+\//.test(slash(file))) continue;
      out.push({
        id: `${prefix}:${slash(relative(dir, file))}`,
        doc: parseDocument(result.output),
      });
    }
  }
  return out;
}

/** The three official packages, each converted as one package. */
function packageDocuments(): ConvertedDocument[] {
  ensureQti2Corpus();
  const out: ConvertedDocument[] = [];
  for (const zip of walk(DIR_22).filter((f) => f.endsWith('.zip'))) {
    const data = unzipPackage(new Uint8Array(readFileSync(zip)));
    const result = convertPackage(new Map(data.files.map((f) => [f.path, f.bytes])));
    if (!result.files) continue;
    const read = cp.readPackage(result.files);
    if (!read.package) continue;
    const name = zip.split('/').pop() ?? zip;
    const documents = new Map<string, XmlDocument>();
    for (const [path, bytes] of result.files) {
      if (path === 'imsmanifest.xml' || !path.endsWith('.xml')) continue;
      const text = new TextDecoder().decode(bytes);
      if (/<qti-assessment-(?:item|test|section|stimulus)\b/.test(text.slice(0, 3000)))
        documents.set(path, parseDocument(text));
    }
    const info: PackageInfo = {
      entries: [...result.files.keys()],
      manifest: read.package.manifest,
      documents,
    };
    for (const [path, doc] of documents)
      out.push({ id: `qti2-package:${name}:${path}`, doc, info, path });
    out.push({ id: `qti2-package:${name}:imsmanifest.xml`, doc: read.package.manifest, info });
  }
  return out;
}

export function convertedDocuments(): ConvertedDocument[] {
  return [...looseDocuments(), ...packageDocuments()];
}

export type ConvertedFindings = ConvertedDocument & {
  readonly problems: readonly validation.Problem[];
};

/** The findings (not the notes) of the validation layer on every converted document. */
export function convertedFindings(): ConvertedFindings[] {
  const byPackage = new Map<PackageInfo, ReturnType<typeof validatePackage>>();
  return convertedDocuments().map((d) => {
    if (!d.info) return { ...d, problems: validate(d.doc).filter((p) => p.severity !== 'note') };
    let all = byPackage.get(d.info);
    if (!all) {
      all = validatePackage(d.info);
      byPackage.set(d.info, all);
    }
    const problems = all.get(d.path ?? 'imsmanifest.xml') ?? [];
    return { ...d, problems: problems.filter((p) => p.severity !== 'note') };
  });
}
