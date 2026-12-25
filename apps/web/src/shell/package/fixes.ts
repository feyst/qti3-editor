import { cp, parseXml, serializeXml, validation, type XmlDocument } from '@qti3-editor/qti-model';
import { baseName, type PackageIndex } from './lines';
import type { Fix } from './attention';

/**
 * What the buttons of "Not right yet" and of a line do to the package (ADR 0051). Each function
 * edits the copy of the package it is given, through the model; the caller writes what changed
 * back as one undo step. Nothing here guesses: a name or a language is only added when asked for.
 */

const identifierFor = (pkg: cp.QtiPackage, stem: string): string => {
  const taken = new Set(cp.getResources(pkg.manifest.root).map((r) => r.identifier));
  taken.add(pkg.manifest.root.attributes['identifier'] ?? '');
  const base = `RES-${stem}`.replace(/[^A-Za-z0-9._-]/g, '_');
  let id = base;
  for (let n = 2; taken.has(id); n += 1) id = `${base}-${String(n)}`;
  return id;
};

const stemOf = (path: string): string => baseName(path).replace(/\.[^.]*$/, '');

/** Puts a file that no resource lists on the list of the package, as a resource of its own (`webcontent`). */
export function keepFile(pkg: cp.QtiPackage, path: string): void {
  cp.addResource(pkg.manifest.root, {
    identifier: identifierFor(pkg, stemOf(path)),
    type: 'webcontent',
    files: [path],
  });
}

const parseAt = (pkg: cp.QtiPackage, path: string): XmlDocument | undefined => {
  const bytes = pkg.files.get(path);
  if (!bytes) return undefined;
  try {
    return parseXml(cp.bytesToText(bytes));
  } catch {
    return undefined;
  }
};

/** Takes the references to `target` out of one document of the package. Returns how many went. */
export function takeOutOfDocument(pkg: cp.QtiPackage, document: string, target: string): number {
  const doc = parseAt(pkg, document);
  if (!doc) return 0;
  const n = cp.removeReferences(doc, document, target);
  if (n > 0) pkg.files.set(document, cp.textToBytes(serializeXml(doc)));
  return n;
}

export interface FixOutcome {
  /** Nothing changed (the file to add was not given, a document could not be read...). */
  readonly changed: boolean;
  /** A text key of `texts.ts` and its values, for the status line. */
  readonly say: { readonly key: string; readonly params: Record<string, string | number> };
}

/** Takes the document's references to `path` out and the file with them (`Remove…` after the question). */
export function removeWithReferences(
  pkg: cp.QtiPackage,
  index: PackageIndex,
  path: string,
): { readonly documents: readonly string[] } {
  const line = index.byPath.get(path);
  const touched: string[] = [];
  // Only the documents that point at it themselves: what a shared text uses is a thing of its own.
  for (const user of line?.users ?? []) {
    const refs = index.byPath.get(user)?.uses ?? [];
    if (!refs.includes(path)) continue;
    if (takeOutOfDocument(pkg, user, path) > 0) touched.push(user);
  }
  cp.removeFile(pkg, path);
  cp.finalizePackage(pkg);
  return { documents: touched };
}

export function applyFix(
  pkg: cp.QtiPackage,
  index: PackageIndex,
  fix: Fix,
  extra: { readonly bytes?: Uint8Array; readonly target?: string; readonly language?: string } = {},
): FixOutcome {
  const nothing: FixOutcome = { changed: false, say: { key: 'fix.nothing', params: {} } };
  switch (fix.id) {
    case 'deleteItem': {
      const title = index.byPath.get(fix.path)?.title ?? baseName(fix.path);
      removeWithReferences(pkg, index, fix.path);
      return { changed: true, say: { key: 'fix.removed', params: { file: title } } };
    }
    case 'removeStray': {
      cp.removeFile(pkg, fix.path);
      return { changed: true, say: { key: 'fix.removed', params: { file: baseName(fix.path) } } };
    }
    case 'keepStray': {
      keepFile(pkg, fix.path);
      return { changed: true, say: { key: 'fix.kept', params: { file: baseName(fix.path) } } };
    }
    case 'addFile': {
      if (!extra.bytes) return nothing;
      cp.addFile(pkg, fix.path, extra.bytes);
      // A file that a document shows is listed by finalising; one the list names is listed already.
      cp.finalizePackage(pkg, { prune: false });
      return { changed: true, say: { key: 'fix.added', params: { file: baseName(fix.path) } } };
    }
    case 'useFile': {
      if (!extra.target) return nothing;
      const r = cp.pointReferences(pkg, fix.path, extra.target, { document: fix.document });
      return {
        changed: r.documents.length > 0,
        say: {
          key: 'fix.pointed',
          params: {
            title: index.byPath.get(fix.document)?.title ?? baseName(fix.document),
            file: baseName(extra.target),
          },
        },
      };
    }
    case 'takeOut': {
      const n = takeOutOfDocument(pkg, fix.document, fix.path);
      if (n > 0) cp.finalizePackage(pkg);
      return {
        changed: n > 0,
        say: {
          key: 'fix.takenOut',
          params: {
            title: index.byPath.get(fix.document)?.title ?? baseName(fix.document),
            file: baseName(fix.path),
          },
        },
      };
    }
    case 'unlist': {
      cp.removeFile(pkg, fix.path);
      return { changed: true, say: { key: 'fix.unlisted', params: { file: baseName(fix.path) } } };
    }
    case 'finalize': {
      const messages = cp.finalizePackage(pkg);
      return { changed: messages.length > 0, say: { key: 'fix.completed', params: {} } };
    }
    case 'setLanguages': {
      const language = extra.language?.trim() ?? '';
      if (!language) return nothing;
      let count = 0;
      for (const path of fix.paths) {
        const doc = parseAt(pkg, path);
        if (!doc || doc.root.attributes['xml:lang'] !== undefined) continue;
        doc.root.attributes['xml:lang'] = language;
        pkg.files.set(path, cp.textToBytes(serializeXml(doc)));
        count += 1;
      }
      // A label of the package that names languages keeps naming the ones the content uses.
      const declared = cp.readLomRecords(pkg, 'manifest')[0]?.fields.languages;
      if (count > 0 && declared)
        cp.setLom(pkg, 'manifest', {
          languages: cp.languageList({ declared, used: cp.packageLanguagesUsed(pkg) }),
        });
      return { changed: count > 0, say: { key: 'fix.languageSet', params: { count, language } } };
    }
    case 'languages': {
      const used =
        fix.owner === 'manifest'
          ? cp.packageLanguagesUsed(pkg)
          : cp.resourceLanguagesUsed(pkg, fix.owner.resource);
      const declared = cp.readLomRecords(pkg, fix.owner)[0]?.fields.languages ?? [];
      // Never guessed: the languages come from the content; what is declared stays and comes first.
      const list = cp.languageList({
        ...(declared.length === 0 && used[0] ? { content: used[0] } : {}),
        declared,
        used,
      });
      const messages = cp.setLom(pkg, fix.owner, { languages: list });
      return {
        changed: messages.length === 0,
        say: { key: 'fix.languages', params: { languages: list.join(', ') } },
      };
    }
    case 'removeForeign': {
      const gone = cp.removeForeignFileMetadata(
        pkg.manifest.root,
        (f) => f.resource === fix.resource && f.path === fix.file && f.element === fix.element,
      );
      return {
        changed: gone.length > 0,
        say: { key: 'fix.foreign', params: { file: baseName(fix.file), element: fix.element } },
      };
    }
    case 'rule': {
      if (fix.blocked !== undefined) return nothing;
      const done = validation.applyFix(pkg.manifest, fix.problem, fix.fixId, undefined, {
        package: index.info,
      });
      if (done.error) return nothing;
      // The model works on a copy: what it made goes into the manifest of the package.
      pkg.manifest.root.attributes = done.document.root.attributes;
      pkg.manifest.root.children = done.document.root.children;
      // A fix over more files (PKG-08): the other documents it changed go back as the same step. The
      // model worked from the saved files; what an open tab holds (typed, not saved) is in `pkg.files`
      // now, so only the identifier it changed is put on that (ADR 0069).
      for (const [path, doc] of done.files ?? []) {
        const current = parseAt(pkg, path);
        const identifier = doc.root.attributes['identifier'];
        if (!current || identifier === undefined) continue;
        current.root.attributes['identifier'] = identifier;
        pkg.files.set(path, cp.textToBytes(serializeXml(current)));
      }
      return { changed: true, say: { key: 'fix.rule', params: { label: fix.label } } };
    }
    // The dialog that asks for the section does it (`AddToTestDialog`).
    case 'addToTest':
    case 'openDoc':
      return nothing;
  }
}

// ---- files: rename, move, add, replace, remove --------------------------------------------------------------

/** The new path of a file moved to `folder` (`''`: the top of the package). */
export const pathInFolder = (path: string, folder: string): string => {
  const clean = folder
    .trim()
    .replace(/\\/g, '/')
    .split('/')
    .filter((s) => s !== '' && s !== '.')
    .join('/');
  return clean ? `${clean}/${baseName(path)}` : baseName(path);
};

export type MoveCheck =
  | { readonly ok: true; readonly to: string }
  | { readonly ok: false; readonly message: cp.PackageMessage };

/** Whether `path` can be moved to `folder`: a safe place, no file there, no name that differs only in capitals. */
export function checkMove(pkg: cp.QtiPackage, path: string, folder: string): MoveCheck {
  const to = pathInFolder(path, folder);
  if (to === path) return { ok: true, to };
  const check = cp.checkNewFile(pkg, to);
  const bad = check.messages.find((m) => m.severity === 'error');
  return bad ? { ok: false, message: bad } : { ok: true, to };
}

/** Moves a file; every document that uses it follows (`renameFile`). */
export function moveFile(pkg: cp.QtiPackage, path: string, folder: string): MoveCheck {
  const check = checkMove(pkg, path, folder);
  if (check.ok && check.to !== path) cp.renameFile(pkg, path, check.to);
  return check;
}

export interface NewFile {
  readonly name: string;
  readonly bytes: Uint8Array;
}

export interface AddResult {
  readonly added: readonly string[];
  readonly refused: ReadonlyArray<{ readonly name: string; readonly message: cp.PackageMessage }>;
  readonly spaces: readonly string[];
}

/** Adds files at the top of the package (or in `folder`), each as a resource of its own: not used yet, but kept. */
export function addFiles(
  pkg: cp.QtiPackage,
  files: readonly NewFile[],
  folder = '',
  /** Names in use by files that are chosen but not saved yet. */
  reserved: ReadonlyMap<string, Uint8Array> = new Map(),
): AddResult {
  const added: string[] = [];
  const spaces: string[] = [];
  const refused: Array<{ name: string; message: cp.PackageMessage }> = [];
  for (const f of files) {
    let path = pathInFolder(`${folder}/${f.name}`, folder);
    const inUse = new Set([...reserved.keys(), ...pkg.files.keys()].map((p) => p.toLowerCase()));
    if ([...reserved.keys()].some((p) => p.toLowerCase() === path.toLowerCase())) {
      const dot = path.lastIndexOf('.');
      const [stem, ext] =
        dot > path.lastIndexOf('/') ? [path.slice(0, dot), path.slice(dot)] : [path, ''];
      let n = 2;
      while (inUse.has(`${stem}-${String(n)}${ext}`.toLowerCase())) n += 1;
      path = `${stem}-${String(n)}${ext}`;
    }
    const check = cp.checkNewFile(pkg, path);
    const bad = check.messages.find((m) => m.severity === 'error');
    if (bad) {
      refused.push({ name: f.name, message: bad });
      continue;
    }
    if (check.messages.some((m) => m.code === 'cp.rename-space')) spaces.push(check.to);
    cp.addFile(pkg, check.to, f.bytes);
    keepFile(pkg, check.to);
    added.push(check.to);
  }
  return { added, refused, spaces };
}
