import { cp, parseItem, type ItemDocument } from '@qti3-editor/qti-model';
import { baseName } from './lines';

/**
 * Duplicate (ux-jury P2-5): a copy of an item next to it, in the same folder, as a resource of its
 * own. The copy has its own identifier (the identifier of the item is unique in the package) and its
 * title ends with `suffix` ("Capital copy"), so two files never look the same in the tree. What the
 * item uses (pictures, shared texts) is the same files: the copy points at them as the original does.
 */
export type Duplicated =
  | { readonly ok: true; readonly to: string }
  | { readonly ok: false; readonly reason: 'unreadable' };

const identifiersIn = (pkg: cp.QtiPackage): Set<string> => {
  const ids = new Set<string>();
  for (const [path, bytes] of pkg.files) {
    if (!path.endsWith('.xml')) continue;
    const m = /<qti-assessment-item\b[^>]*?\sidentifier="([^"]*)"/.exec(cp.bytesToText(bytes));
    if (m?.[1] !== undefined) ids.add(m[1]);
  }
  return ids;
};

export function duplicateItem(pkg: cp.QtiPackage, path: string, suffix: string): Duplicated {
  const bytes = pkg.files.get(path);
  if (!bytes) return { ok: false, reason: 'unreadable' };
  let doc: ItemDocument;
  try {
    doc = parseItem(cp.bytesToText(bytes));
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
  const folder = path.includes('/') ? path.slice(0, path.lastIndexOf('/') + 1) : '';
  const stem = baseName(path).replace(/\.xml$/i, '');
  let to = `${folder}${stem}-copy.xml`;
  for (let n = 2; pkg.files.has(to); n += 1) to = `${folder}${stem}-copy-${String(n)}.xml`;
  const taken = identifiersIn(pkg);
  const own = doc.root.attributes.identifier ?? 'item';
  let identifier = `${own}-copy`;
  for (let n = 2; taken.has(identifier); n += 1) identifier = `${own}-copy-${String(n)}`;
  const title = doc.root.attributes.title ?? '';
  const copy: ItemDocument = {
    ...doc,
    root: {
      ...doc.root,
      attributes: {
        ...doc.root.attributes,
        identifier,
        title: title.trim() === '' ? suffix : `${title} ${suffix}`,
      },
    },
  };
  cp.addItem(pkg, copy, { path: to });
  return { ok: true, to };
}
