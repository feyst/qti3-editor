import type { FileFilter } from '../types';

/** The extension of a file name, lower case and without the dot; '' when it has none. */
export function extensionOf(name: string): string {
  const base = name.slice(Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\')) + 1);
  const dot = base.lastIndexOf('.');
  return dot <= 0 ? '' : base.slice(dot + 1).toLowerCase();
}

/**
 * The name to write and its extension: the chosen name when its extension is one of the filters,
 * else that name with the first extension of the first filter added (a dialog that left it off).
 */
export function withOfferedExtension(
  name: string,
  filters: readonly FileFilter[],
): { readonly name: string; readonly extension: string } {
  const offered = filters.flatMap((f) => f.extensions.map((e) => e.toLowerCase()));
  const extension = extensionOf(name);
  if (offered.includes(extension)) return { name, extension };
  const fallback = offered[0] ?? 'txt';
  return { name: `${name}.${fallback}`, extension: fallback };
}

const MIME: Readonly<Record<string, string>> = {
  txt: 'text/plain',
  json: 'application/json',
  xml: 'text/xml',
  csv: 'text/csv',
  html: 'text/html',
};

/** The media type for an extension, for the web pickers and downloads. */
export function mimeOf(extension: string): string {
  return MIME[extension] ?? 'application/octet-stream';
}
