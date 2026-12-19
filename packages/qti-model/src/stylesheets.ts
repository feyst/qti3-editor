import { createElement } from './build';
import { insertInOrder } from './child-order';
import type { XmlElement } from './xml/nodes';

/**
 * The `qti-stylesheet` elements of an item, a stimulus or a test (info§7.36, XSD
 * `StyleSheetDType`: `href` and `type` required, `media` and `title` optional). The XSD allows the
 * element in more places (modal feedback, feedback blocks, rubric blocks, template blocks, test
 * feedback, PCIs); those are kept as they are and not offered here.
 *
 * The functions are pure: `writeStylesheets` returns a new root. The new elements go where the
 * XSD content model puts them (`insertInOrder`), so the result stays valid. A row without a file
 * is left out; a row that did not change keeps its element, so a round trip is lossless.
 */
export interface Stylesheet {
  readonly href: string;
  readonly type: string;
  readonly media: string;
  readonly title: string;
}

/** The elements whose style sheets the editor reads and writes. */
export const STYLESHEET_PARENTS = [
  'qti-assessment-item',
  'qti-assessment-stimulus',
  'qti-assessment-test',
] as const;

const isSheet = (n: XmlElement['children'][number]): n is XmlElement =>
  n.kind === 'element' && n.name === 'qti-stylesheet';

const rowOf = (s: XmlElement): Stylesheet => ({
  href: s.attributes['href'] ?? '',
  type: s.attributes['type'] ?? '',
  media: s.attributes['media'] ?? '',
  title: s.attributes['title'] ?? '',
});

/** The style sheets of `root`, in document order. */
export function readStylesheets(root: XmlElement): Stylesheet[] {
  return root.children.filter(isSheet).map(rowOf);
}

const same = (a: Stylesheet, b: Stylesheet): boolean =>
  a.href === b.href && a.type === b.type && a.media === b.media && a.title === b.title;

/** `root` with exactly these style sheets (rows without a file are left out; type defaults to text/css). */
export function writeStylesheets<E extends XmlElement>(root: E, list: readonly Stylesheet[]): E {
  const rows = list
    .filter((r) => r.href.trim() !== '')
    .map((r) => ({
      href: r.href.trim(),
      type: r.type.trim() || 'text/css',
      media: r.media.trim(),
      title: r.title.trim(),
    }));
  const old = root.children.filter(isSheet);
  // Nothing changed: the document stays as it is, white space and all.
  if (rows.length === old.length && rows.every((r, i) => same(rowOf(old[i] as XmlElement), r)))
    return root;
  const next: E = {
    ...root,
    children: root.children.filter((c) => !isSheet(c)),
  };
  for (const row of rows) {
    const keep = old.find((o) => same(rowOf(o), row));
    if (keep) old.splice(old.indexOf(keep), 1);
    insertInOrder(
      next,
      keep ??
        createElement('qti-stylesheet', {
          href: row.href,
          type: row.type,
          ...(row.media ? { media: row.media } : {}),
          ...(row.title ? { title: row.title } : {}),
        }),
    );
  }
  return next;
}
