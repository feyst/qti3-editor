import { QtiParseError } from '../errors';
import type { PackageMessage } from './manifest';
import { MANIFEST_PATH } from './namespaces';
import { normalisePackagePath, renameFile, type QtiPackage } from './package';

/**
 * Renaming a file in the package (ADR 0051 §4; impl§6, CP 3.0.1: `file/@href` and the references in
 * the documents are `xs:anyURI`, `resource/@href` too).
 *
 * - The extension is fixed: a name without one gets the old one, a different one is refused.
 * - A name with a character a file system or a URI cannot take is refused.
 * - A name that differs from another file only in upper and lower case is refused (PKG-02: on
 *   Windows and macOS those are one file).
 * - A space is allowed but gives a warning with a proposal (hyphen). When the author keeps it,
 *   every reference is written as a URI reference with `%20` (`renameFile` does that for every
 *   name); the name in the zip keeps the space.
 */
export interface FileNameCheck {
  /** No errors: {@link renameFileChecked} will rename. */
  readonly ok: boolean;
  /** The package path the file would get (the folder is kept). */
  readonly to: string;
  readonly messages: PackageMessage[];
  /** Set when the name has a space: the same name with a hyphen for every run of white space. */
  readonly suggestion?: string;
}

// eslint-disable-next-line no-control-regex -- control characters are exactly what is refused
const FORBIDDEN = /[\\/:*?"<>|\u0000-\u001f]/;
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

const splitName = (name: string): { stem: string; ext: string } => {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? { stem: name.slice(0, dot), ext: name.slice(dot) } : { stem: name, ext: '' };
};

const message = (
  code: string,
  severity: 'error' | 'warning',
  params: Record<string, string>,
): PackageMessage => ({ code, severity, params });

/** Checks `name` (the last segment, no folder) as the new name of `from`, without changing anything. */
export function checkFileName(pkg: QtiPackage, from: string, name: string): FileNameCheck {
  const folder = from.includes('/') ? from.slice(0, from.lastIndexOf('/') + 1) : '';
  const old = splitName(from.slice(folder.length));
  const messages: PackageMessage[] = [];
  const fail = (code: string, extra: Record<string, string> = {}): FileNameCheck => ({
    ok: false,
    to: `${folder}${name}`,
    messages: [message(code, 'error', { path: from, name, ...extra })],
  });
  if (!pkg.files.has(from) || from === MANIFEST_PATH)
    return fail(from === MANIFEST_PATH ? 'cp.unsafe-path' : 'cp.file-missing');

  const given = splitName(name);
  // A name without extension gets the old one; the old one is also written in its own capitals.
  const full = given.ext === '' ? `${name}${old.ext}` : `${given.stem}${old.ext}`;
  const to = `${folder}${full}`;
  const result = (extra: PackageMessage[], suggestion?: string): FileNameCheck => ({
    ok: ![...messages, ...extra].some((m) => m.severity === 'error'),
    to,
    messages: [...messages, ...extra],
    ...(suggestion === undefined ? {} : { suggestion }),
  });
  if (name.trim() === '' || given.stem.trim() === '') return fail('cp.rename-empty');
  if (FORBIDDEN.test(name) || name === '.' || name === '..' || /[. ]$/.test(name))
    return fail('cp.rename-forbidden-character', {
      characters: [...new Set(name.match(new RegExp(FORBIDDEN.source, 'g')) ?? [])].join(' '),
    });
  if (RESERVED.test(splitName(full).stem)) return fail('cp.rename-reserved-name');
  if (given.ext !== '' && given.ext.toLowerCase() !== old.ext.toLowerCase())
    return fail('cp.rename-extension', { extension: old.ext });
  return check(pkg, from, to, folder, result);
}

function check(
  pkg: QtiPackage,
  from: string,
  to: string,
  folder: string,
  result: (extra: PackageMessage[], suggestion?: string) => FileNameCheck,
): FileNameCheck {
  if (to === from) return result([]);
  if (pkg.files.has(to)) return result([message('cp.file-exists', 'error', { path: to })]);
  const clash = [...pkg.files.keys()].find(
    (p) => p !== from && p.toLowerCase() === to.toLowerCase(),
  );
  if (clash !== undefined)
    return result([message('cp.rename-case-conflict', 'error', { path: to, other: clash })]);
  const last = to.slice(folder.length);
  if (/\s/.test(last)) {
    const suggestion = last.replace(/\s+/g, '-');
    return result(
      [message('cp.rename-space', 'warning', { path: to, suggestion: `${folder}${suggestion}` })],
      suggestion,
    );
  }
  return result([]);
}

/**
 * Renames `from` to `name` (see {@link checkFileName}) and moves every reference along
 * ({@link renameFile}). Nothing changes when the check has an error.
 */
export function renameFileChecked(
  pkg: QtiPackage,
  from: string,
  name: string,
): FileNameCheck & { readonly renamed: boolean; readonly documents: string[] } {
  const checked = checkFileName(pkg, from, name);
  if (!checked.ok) return { ...checked, renamed: false, documents: [] };
  try {
    const { documents } = renameFile(pkg, from, checked.to);
    return { ...checked, renamed: checked.to !== from, documents };
  } catch (e) {
    if (!(e instanceof QtiParseError)) throw e;
    return {
      ...checked,
      ok: false,
      renamed: false,
      documents: [],
      messages: [...checked.messages, message(e.code, 'error', { path: checked.to })],
    };
  }
}

/**
 * Checks the path of a file that is about to be added (ADR 0051 §4, the same rules as a rename):
 * a safe path, no forbidden character, no reserved name, not a file that is there already, not a
 * name that differs from another file only in capitals; a space is a warning with a proposal.
 */
export function checkNewFile(pkg: QtiPackage, path: string): FileNameCheck {
  const normal = normalisePackagePath(path);
  const failWith = (code: string, extra: Record<string, string> = {}): FileNameCheck => ({
    ok: false,
    to: path,
    messages: [message(code, 'error', { path, name: path, ...extra })],
  });
  if (normal === undefined || normal === '' || normal === MANIFEST_PATH)
    return failWith('cp.unsafe-path');
  const folder = normal.includes('/') ? normal.slice(0, normal.lastIndexOf('/') + 1) : '';
  const name = normal.slice(folder.length);
  if (FORBIDDEN.test(name) || name === '.' || name === '..' || /[. ]$/.test(name))
    return failWith('cp.rename-forbidden-character', {
      characters: [...new Set(name.match(new RegExp(FORBIDDEN.source, 'g')) ?? [])].join(' '),
    });
  if (RESERVED.test(splitName(name).stem)) return failWith('cp.rename-reserved-name');
  if (pkg.files.has(normal)) return failWith('cp.file-exists', { path: normal });
  const clash = [...pkg.files.keys()].find((p) => p.toLowerCase() === normal.toLowerCase());
  if (clash !== undefined)
    return failWith('cp.rename-case-conflict', { path: normal, other: clash });
  if (/\s/.test(name)) {
    const suggestion = `${folder}${name.replace(/\s+/g, '-')}`;
    return {
      ok: true,
      to: normal,
      messages: [message('cp.rename-space', 'warning', { path: normal, suggestion })],
      suggestion: name.replace(/\s+/g, '-'),
    };
  }
  return { ok: true, to: normal, messages: [] };
}

const MAX_NAME_BYTES = 255;
const MAX_PATH_CHARS = 240;

/**
 * Checks every name in the package before it is written to a disk (ADR 0051 §4, PKG-02). The
 * rules of {@link checkFileName} apply to every folder and file name of a package that was opened,
 * not only to a name the author typed:
 * - `cp.rename-forbidden-character` (error): a character no file system takes, or a name ending in a dot or space;
 * - `cp.rename-reserved-name` (error): `con`, `nul`, `com1`... (Windows);
 * - `cp.case-conflict` (error): two paths that differ only in capitals (also in a folder name): on
 *   Windows and macOS they are one file;
 * - `cp.name-too-long` (warning): a name over 255 bytes or a path over 240 characters (Windows limit 260);
 * - `cp.rename-space` (warning): a space, with the hyphen as a proposal (references are written with `%20`).
 * Each message names the path. Nothing is changed. A path is reported once per code.
 */
export function checkPackageNames(pkg: QtiPackage): PackageMessage[] {
  const out: PackageMessage[] = [];
  const seen = new Set<string>();
  const add = (m: PackageMessage): void => {
    const key = [m.code, String(m.params?.['path'] ?? ''), String(m.params?.['name'] ?? '')].join(
      '|',
    );
    if (seen.has(key)) return;
    seen.add(key);
    out.push(m);
  };
  const lower = new Map<string, string>();
  const encoder = new TextEncoder();
  for (const path of pkg.files.keys()) {
    const segments = path.split('/');
    segments.forEach((name, i) => {
      const shown = segments.slice(0, i + 1).join('/');
      if (FORBIDDEN.test(name) || name === '.' || name === '..' || /[. ]$/.test(name))
        add(
          message('cp.rename-forbidden-character', 'error', {
            path: shown,
            name,
            characters: [...new Set(name.match(new RegExp(FORBIDDEN.source, 'g')) ?? [])].join(' '),
          }),
        );
      else if (RESERVED.test(splitName(name).stem))
        add(message('cp.rename-reserved-name', 'error', { path: shown, name }));
      if (encoder.encode(name).length > MAX_NAME_BYTES)
        add(message('cp.name-too-long', 'warning', { path: shown, name }));
      if (/\s/.test(name) && !/[. ]$/.test(name))
        add(
          message('cp.rename-space', 'warning', {
            path: shown,
            suggestion: `${segments.slice(0, i).join('/')}${i > 0 ? '/' : ''}${name.replace(/\s+/g, '-')}`,
          }),
        );
      // folders too: `Img/a.png` and `img/b.png` share a folder on Windows and macOS
      const key = shown.toLowerCase();
      const first = lower.get(key);
      if (first === undefined) lower.set(key, shown);
      else if (first !== shown)
        add(message('cp.case-conflict', 'error', { path: shown, other: first }));
    });
    if (path.length > MAX_PATH_CHARS)
      add(message('cp.name-too-long', 'warning', { path, name: path }));
  }
  return out;
}
