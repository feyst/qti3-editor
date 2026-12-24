import { cp, parseItem, parseStimulus, parseXml, type ItemDocument } from '@qti3-editor/qti-model';
import { baseName, type PackageIndex } from './lines';

/**
 * Copy and paste of questions in the packing list (ADR 0051). Copy keeps what the questions need as
 * a snapshot: the question files and every file they use (pictures, style sheets, shared texts), so
 * Paste works in the packing list of another open package as well, as in Word. Paste writes a copy
 * of each question and what it needs into the package in front:
 *
 * - a file that is there already with the same content is used as it is;
 * - a file whose name is taken by another file gets a new name (`-copy`, `-copy-2`), and the
 *   questions that point at it follow (`renameFile`);
 * - a question whose file name or identifier is taken gets a new one, and its title ends with
 *   `suffix`, so two questions never look the same (in the same package that is always so).
 */
export interface QuestionClip {
  /** The question files, in the order they were copied. */
  readonly items: readonly string[];
  /** Every file that belongs to the copy: the questions and what they use. */
  readonly files: ReadonlyMap<string, Uint8Array>;
}

let clip: QuestionClip | null = null;

export const copiedClip = (): QuestionClip | null => clip;

export const forgetClip = (): void => {
  clip = null;
};

/** Keeps the questions `paths` of `pkg` with the files they use; returns how many questions were kept. */
export function copyQuestions(
  pkg: cp.QtiPackage,
  index: PackageIndex,
  paths: readonly string[],
): number {
  const items = paths.filter((p) => index.byPath.get(p)?.kind === 'item' && pkg.files.has(p));
  const files = new Map<string, Uint8Array>();
  const visit = (path: string): void => {
    const bytes = pkg.files.get(path);
    if (!bytes || files.has(path)) return;
    files.set(path, bytes);
    for (const used of index.byPath.get(path)?.uses ?? []) {
      const kind = index.byPath.get(used)?.kind;
      // another question or a test is not part of this one
      if (kind === 'item' || kind === 'test' || kind === 'section') continue;
      visit(used);
    }
  };
  for (const p of items) visit(p);
  clip = items.length > 0 ? { items, files } : null;
  return items.length;
}

const same = (a: Uint8Array, b: Uint8Array): boolean =>
  a.length === b.length && a.every((v, i) => v === b[i]);

const splitExt = (path: string): { stem: string; ext: string } => {
  const name = baseName(path);
  const dot = name.lastIndexOf('.');
  const folder = path.slice(0, path.length - name.length);
  return dot <= 0
    ? { stem: path, ext: '' }
    : { stem: `${folder}${name.slice(0, dot)}`, ext: name.slice(dot) };
};

const identifiersIn = (pkg: cp.QtiPackage): Set<string> => {
  const ids = new Set<string>();
  for (const [path, bytes] of pkg.files) {
    if (!path.endsWith('.xml')) continue;
    const m = /<qti-assessment-item\b[^>]*?\sidentifier="([^"]*)"/.exec(cp.bytesToText(bytes));
    if (m?.[1] !== undefined) ids.add(m[1]);
  }
  return ids;
};

export interface Pasted {
  /** The new question files, in the order they were copied. */
  readonly made: readonly string[];
  /** How many other files came along under a new name. */
  readonly renamed: number;
  /** How many other files were written (not there yet). */
  readonly added: number;
}

const isStimulus = (bytes: Uint8Array): boolean => {
  try {
    return parseXml(cp.bytesToText(bytes)).root.name === 'qti-assessment-stimulus';
  } catch {
    return false;
  }
};

export function pasteQuestions(
  pkg: cp.QtiPackage,
  from: QuestionClip,
  suffix: string,
  /** A question that is in the package already, unchanged, is used as it is (a test refers to it). */
  reuse = false,
  /** Files chosen in open tabs that are not in the package yet: their names are in use. */
  reserved: ReadonlyMap<string, Uint8Array> = new Map(),
): Pasted {
  const scratch = cp.createPackage({ identifier: 'clip' });
  for (const [p, b] of from.files) scratch.files.set(p, b);
  const taken = new Set([...pkg.files.keys()].map((p) => p.toLowerCase()));
  for (const p of from.files.keys()) taken.add(p.toLowerCase()); // never land on a name of the copy itself
  for (const p of reserved.keys()) taken.add(p.toLowerCase());
  const chosen = new Map([...reserved].map(([p, b]) => [p.toLowerCase(), b]));
  const free = (path: string): string => {
    const { stem, ext } = splitExt(path);
    let to = `${stem}-copy${ext}`;
    for (let n = 2; taken.has(to.toLowerCase()); n += 1) to = `${stem}-copy-${String(n)}${ext}`;
    taken.add(to.toLowerCase());
    return to;
  };

  // What the questions use: pictures and files first, shared texts after (they point at the files).
  const others = [...from.files.keys()].filter((p) => !from.items.includes(p));
  const ordered = [
    ...others.filter((p) => !p.endsWith('.xml')),
    ...others.filter((p) => p.endsWith('.xml')),
  ];
  const write: string[] = [];
  let renamed = 0;
  for (const path of ordered) {
    const bytes = scratch.files.get(path);
    if (!bytes) continue;
    const there = pkg.files.get(path);
    if (there && same(there, bytes)) continue;
    const other = chosen.get(path.toLowerCase());
    const clash =
      there !== undefined ||
      (other !== undefined && !same(other, bytes)) ||
      [...pkg.files.keys()].some((p) => p.toLowerCase() === path.toLowerCase());
    if (!clash) {
      write.push(path);
      continue;
    }
    const to = free(path);
    cp.renameFile(scratch, path, to);
    write.push(to);
    renamed += 1;
  }
  for (const path of write) {
    const bytes = scratch.files.get(path);
    if (!bytes) continue;
    if (path.endsWith('.xml') && isStimulus(bytes))
      cp.addStimulus(pkg, parseStimulus(cp.bytesToText(bytes)), { path });
    else cp.addFile(pkg, path, bytes);
  }

  const ids = identifiersIn(pkg);
  const made: string[] = [];
  for (const path of from.items) {
    const bytes = scratch.files.get(path);
    if (!bytes) continue;
    const there = pkg.files.get(path);
    if (reuse && there && same(there, bytes)) {
      made.push(path);
      continue;
    }
    let doc: ItemDocument;
    try {
      doc = parseItem(cp.bytesToText(bytes));
    } catch {
      continue;
    }
    const own = doc.root.attributes.identifier ?? 'item';
    const pathTaken = [...pkg.files.keys()].some((p) => p.toLowerCase() === path.toLowerCase());
    const asCopy = pathTaken || ids.has(own);
    let to = path;
    let identifier = own;
    let title = doc.root.attributes.title ?? '';
    if (asCopy) {
      const { stem, ext } = splitExt(path);
      to = `${stem}-copy${ext}`;
      for (let n = 2; pkg.files.has(to); n += 1) to = `${stem}-copy-${String(n)}${ext}`;
      identifier = `${own}-copy`;
      for (let n = 2; ids.has(identifier); n += 1) identifier = `${own}-copy-${String(n)}`;
      title = title.trim() === '' ? suffix : `${title} ${suffix}`;
    }
    ids.add(identifier);
    cp.addItem(
      pkg,
      asCopy
        ? {
            ...doc,
            root: { ...doc.root, attributes: { ...doc.root.attributes, identifier, title } },
          }
        : doc,
      { path: to },
    );
    made.push(to);
  }
  cp.finalizePackage(pkg, { prune: false });
  return { made, renamed, added: write.length };
}
