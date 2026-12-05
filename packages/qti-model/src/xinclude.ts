import type { ModelMessage } from './messages';
import { XINCLUDE_NAMESPACE } from './namespaces';
import type { XmlElement, XmlNode } from './xml/nodes';

/**
 * Following `xi:include` (info§6.4.23 and the other "include" attributes of the content classes;
 * the Include class and the XML binding note: "The instance of include is treated as if it was
 * actually an instance of the root element of the fragment referred to by the 'href'").
 *
 * The rules this module follows, all from that text:
 * - The include is replaced by the root element of the fragment it points at. It can stand where
 *   the XSD allows `xi:include`: block, inline and static content of an item body, response and
 *   template rules, and at test level the parts of a section (items and whole sections).
 * - `xpointer` MUST NOT be used; an include with an `xpointer` is not followed (`xinclude.xpointer`).
 * - Fragments are treated as parsed XML: `parse="text"` is not followed (`xinclude.parse-text`).
 * - A fragment may itself contain includes; they are followed, with their `href` read relative to
 *   the fragment. A cycle is cut at the include that closes it (`xinclude.cycle`), and nesting is
 *   limited to {@link MAX_INCLUDE_DEPTH}.
 * - An include that cannot be followed stays in the tree, unless it has an `xi:fallback`: then the
 *   children of the fallback take its place (XInclude 1.0 §4.4, as the XML binding names XInclude).
 *
 * Editing keeps `xi:include` in the document (round-trip is lossless); this module is for the
 * engines, which need the included rules, sections and interactions. It never changes its input.
 */

export const MAX_INCLUDE_DEPTH = 16;

export interface ResolveIncludesOptions {
  /** The fragments by `href`, as the caller loaded them (the root element of each document). */
  fragments: Readonly<Record<string, XmlElement>>;
  /**
   * `href` of the document `root` was read from (e.g. `items/q1.xml`); a relative include `href`
   * is tried as given first, then relative to that file.
   */
  base?: string;
}

export interface ResolvedIncludes {
  /** `root` with every followable include replaced; `root` itself when it has none. */
  element: XmlElement;
  messages: ModelMessage[];
  /** The `href`s that were followed (as keys of `fragments`), in the order they were met. */
  followed: string[];
}

export const isInclude = (n: XmlNode): n is XmlElement =>
  n.kind === 'element' && n.ns === XINCLUDE_NAMESPACE && n.name === 'include';

const isFallback = (n: XmlNode): n is XmlElement =>
  n.kind === 'element' && n.ns === XINCLUDE_NAMESPACE && n.name === 'fallback';

/** The `xi:include` elements below `root` (also inside fragments is not looked at), in order. */
export function findIncludes(root: XmlElement): XmlElement[] {
  const out: XmlElement[] = [];
  const walk = (e: XmlElement): void => {
    for (const c of e.children) {
      if (c.kind !== 'element') continue;
      if (isInclude(c)) out.push(c);
      else walk(c);
    }
  };
  walk(root);
  return out;
}

/** `a/b/../c` -> `a/c`; also drops `.`; never leaves the root. */
function normalise(path: string): string {
  const out: string[] = [];
  for (const part of path.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out.join('/');
}

const dirOf = (path: string): string => {
  const i = path.lastIndexOf('/');
  return i < 0 ? '' : path.slice(0, i);
};

/** Follows the includes of `root` (see the module comment). */
export function resolveIncludes(
  root: XmlElement,
  options: ResolveIncludesOptions,
): ResolvedIncludes {
  const messages: ModelMessage[] = [];
  const followed: string[] = [];

  const lookup = (href: string, base: string): { key: string; doc: XmlElement } | undefined => {
    const direct = options.fragments[href];
    if (direct) return { key: href, doc: direct };
    const rel = normalise(dirOf(base) === '' ? href : `${dirOf(base)}/${href}`);
    const viaBase = options.fragments[rel];
    return viaBase ? { key: rel, doc: viaBase } : undefined;
  };

  const rebuild = (el: XmlElement, base: string, stack: readonly string[]): XmlElement => {
    if (!el.children.some((c) => c.kind === 'element')) return el;
    let changed = false;
    const children: XmlNode[] = [];
    for (const c of el.children) {
      if (c.kind !== 'element') {
        children.push(c);
        continue;
      }
      if (isInclude(c)) {
        const replaced = follow(c, base, stack);
        if (replaced) {
          children.push(...replaced);
          changed = true;
        } else children.push(c);
        continue;
      }
      const next = rebuild(c, base, stack);
      if (next !== c) changed = true;
      children.push(next);
    }
    return changed ? { ...el, children } : el;
  };

  /** The nodes that replace the include, or `undefined` to leave it in place. */
  const follow = (
    include: XmlElement,
    base: string,
    stack: readonly string[],
  ): XmlNode[] | undefined => {
    const href = include.attributes['href'] ?? '';
    const fallback = (): XmlNode[] | undefined => {
      const fb = include.children.find(isFallback);
      if (!fb) return undefined;
      return fb.children.map((n): XmlNode => (n.kind === 'element' ? rebuild(n, base, stack) : n));
    };
    if (include.attributes['xpointer'] !== undefined) {
      messages.push({ code: 'xinclude.xpointer', params: { href } });
      return fallback();
    }
    if (include.attributes['parse'] === 'text') {
      messages.push({ code: 'xinclude.parse-text', params: { href } });
      return fallback();
    }
    const found = href === '' ? undefined : lookup(href, base);
    if (!found) {
      messages.push({ code: 'xinclude.unresolved', params: { href } });
      return fallback();
    }
    if (stack.includes(found.key)) {
      messages.push({ code: 'xinclude.cycle', params: { href } });
      return fallback();
    }
    if (stack.length >= MAX_INCLUDE_DEPTH) {
      messages.push({ code: 'xinclude.too-deep', params: { href } });
      return fallback();
    }
    followed.push(found.key);
    return [rebuild(found.doc, found.key, [...stack, found.key])];
  };

  const element = rebuild(root, options.base ?? '', options.base ? [options.base] : []);
  return { element, messages, followed };
}

export interface IncludeOptions {
  /** The fragments by `href`; without them the item is used as it is. */
  fragments?: Readonly<Record<string, XmlElement>>;
  /** `href` of the item document, for relative include hrefs. */
  fragmentBase?: string;
}

/**
 * The item with its includes followed, for the engines that look at the item body (preview
 * signals, readAs, response validity, feedback visibility). The item itself when there are no
 * fragments. Paths these engines report (`/qti-item-body[1]/...`) are paths in the resolved
 * item; an included fragment is part of the body there. Use {@link resolveIncludes} directly to
 * also get the messages about includes that could not be followed.
 */
export function resolveItemIncludes(item: XmlElement, options: IncludeOptions = {}): XmlElement {
  if (!options.fragments) return item;
  return resolveIncludes(item, {
    fragments: options.fragments,
    ...(options.fragmentBase === undefined ? {} : { base: options.fragmentBase }),
  }).element;
}

/** English texts of the messages of {@link resolveIncludes}. */
export const xincludeMessagesEn: Readonly<Record<string, string>> = {
  'xinclude.unresolved':
    'The included fragment "{href}" was not supplied; the include is left as it is.',
  'xinclude.xpointer':
    'The include of "{href}" uses xpointer, which QTI forbids; the include is not followed.',
  'xinclude.parse-text':
    'The include of "{href}" asks for parse="text"; QTI fragments are parsed XML, so it is not followed.',
  'xinclude.cycle': 'The include of "{href}" would include itself; it is not followed.',
  'xinclude.too-deep': 'The include of "{href}" is nested too deep; it is not followed.',
};
