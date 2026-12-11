import {
  cp,
  parseXml,
  serializeXml,
  type ItemDocument,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';

/**
 * The shared texts of one question, as the page shows them (ADR 0050 step 3, variant B: grey above
 * the question, like a header in Word). Each `qti-assessment-stimulus-ref` (info§7.6) of the item
 * is one head: the text of the stimulus it points to (`qti-stimulus-body`, info§5.137) and the
 * questions that use it (`cp.usedBy`, the one count of ADR 0050). A reference whose file is not in
 * the package is a head without text (STIM-01).
 */
export interface SharedTextHead {
  /** `identifier` of the `qti-assessment-stimulus-ref`. */
  readonly refIdentifier: string;
  /** Path of the stimulus in the package, or `null` when the href cannot be resolved. */
  readonly path: string | null;
  /** Title of the stimulus (else of the ref, else the file name). */
  readonly title: string;
  /** The file is not in the package or is not a stimulus. */
  readonly missing: boolean;
  /** Package paths of the items that show it, this one included. */
  readonly usedBy: readonly string[];
  /** The children of its `qti-stimulus-body`. */
  readonly body: readonly XmlNode[];
  /** `xml:lang` of the stimulus, else ''. */
  readonly lang: string;
}

const isEl = (n: XmlNode, name: string): n is XmlElement => n.kind === 'element' && n.name === name;

function stimulusAt(pkg: cp.QtiPackage, path: string): XmlElement | null {
  const bytes = pkg.files.get(path);
  if (!bytes) return null;
  try {
    const root = parseXml(cp.bytesToText(bytes)).root;
    return root.name === 'qti-assessment-stimulus' ? root : null;
  } catch {
    return null;
  }
}

/** The heads of the shared texts `item` (at `itemPath`) shows, in document order. */
export function sharedTextsIn(
  pkg: cp.QtiPackage,
  itemPath: string,
  item: ItemDocument,
): SharedTextHead[] {
  return item.root.children.flatMap((c) => {
    if (!isEl(c, 'qti-assessment-stimulus-ref')) return [];
    const href = c.attributes['href'] ?? '';
    const path = cp.resolvePackagePath(itemPath, href) ?? null;
    const stimulus = path ? stimulusAt(pkg, path) : null;
    const body = stimulus?.children.find((b): b is XmlElement => isEl(b, 'qti-stimulus-body'));
    const name = href.split('/').pop() ?? href;
    return [
      {
        refIdentifier: c.attributes['identifier'] ?? '',
        path,
        title: stimulus?.attributes['title'] || c.attributes['title'] || name,
        missing: stimulus === null,
        usedBy: path && stimulus ? cp.usedBy(pkg, path).items : [],
        body: body ? body.children : [],
        lang: stimulus?.attributes['xml:lang'] ?? '',
      },
    ];
  });
}

/**
 * Writes `nodes` as the text of the stimulus at `path` (the children of its `qti-stimulus-body`),
 * in place. Everything else of the file stays as it was read. Returns false when there is no
 * stimulus at `path` or the text did not change.
 */
export function setSharedTextBody(
  pkg: cp.QtiPackage,
  path: string,
  nodes: readonly XmlNode[],
): boolean {
  const bytes = pkg.files.get(path);
  if (!bytes) return false;
  let doc;
  try {
    doc = parseXml(cp.bytesToText(bytes));
  } catch {
    return false;
  }
  if (doc.root.name !== 'qti-assessment-stimulus') return false;
  const body = doc.root.children.find((b): b is XmlElement => isEl(b, 'qti-stimulus-body'));
  if (!body) return false;
  const before = serializeXml(doc);
  body.children = [...nodes];
  const after = serializeXml(doc);
  if (after === before) return false;
  pkg.files.set(path, cp.textToBytes(after));
  return true;
}
