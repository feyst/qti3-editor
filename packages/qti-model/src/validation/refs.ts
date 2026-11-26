import type { XmlDocument, XmlElement } from '../xml/nodes';
import { attr } from './context';
import type { RuleContext } from './types';

/** Whether a reference points outside the package (a URL with a scheme, a network path, an anchor). */
export function isExternalReference(href: string): boolean {
  return /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(href) || href.startsWith('//') || href.startsWith('#');
}

/**
 * Resolves a relative reference against the package path of the referring file. Returns
 * `undefined` for external references, empty ones and references that climb out of the package.
 */
export function resolvePackagePath(
  documentPath: string | undefined,
  href: string,
): string | undefined {
  const bare = href.split('#')[0]?.split('?')[0]?.trim() ?? '';
  if (bare === '' || isExternalReference(bare) || bare.startsWith('/')) return undefined;
  const base = documentPath === undefined ? [] : documentPath.split('/').slice(0, -1);
  const out = [...base];
  for (const part of decodeURIComponent(bare).split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') {
      if (out.length === 0) return undefined;
      out.pop();
    } else out.push(part);
  }
  return out.join('/');
}

/** The package document a reference (`href`) of the current document points at, if known. */
export function resolveDocument(ctx: RuleContext, href: string): XmlDocument | undefined {
  const pkg = ctx.options.package;
  if (!pkg?.documents) return undefined;
  const path = resolvePackagePath(ctx.options.documentPath, href);
  return path === undefined ? undefined : pkg.documents.get(path);
}

export function resolveRefElement(ctx: RuleContext, ref: XmlElement): XmlDocument | undefined {
  const href = attr(ref, 'href');
  return href === undefined ? undefined : resolveDocument(ctx, href);
}
