import { getAttribute, isElement, rp, type XmlElement } from '@qti3-editor/qti-model';
import { elementAt, kindOf, type NodePath, type TestDocument } from './document';
import type { EditResult } from './edit';

/**
 * The Test score sheet (ADR 0046 §6, kaart.md §6) on the model's standard test score
 * (`rp.readTestScore`, `rp.writeTestScore`, `rp.setItemWeight`): sum or percentage, weights per
 * item, a score per category and feedback at the end. Own rules (`null`) are left alone; then
 * only the weights are set here.
 */

export type TestScore = rp.TestScoreSettings;
export type TestScoreFeedback = rp.TestScoreFeedback;

/** The settings as written: `empty` only says that nothing was written yet. */
const withoutEmpty = (score: TestScore): TestScore => ({
  kind: score.kind,
  weighted: score.weighted,
  categories: score.categories,
  feedback: score.feedback,
});

export const readScore = (doc: TestDocument): TestScore | null => rp.readTestScore(doc.root);

/** Writes the standard test score (declarations, rules, test feedback). */
export function setScore(doc: TestDocument, score: TestScore): EditResult {
  return {
    doc: { ...doc, root: rp.writeTestScore(doc.root, withoutEmpty(score)) },
    selected: [],
    changed: true,
    message: 'changed',
  };
}

export interface ItemWeight {
  readonly path: NodePath;
  readonly identifier: string;
  readonly href: string;
  /** `qti-weight identifier="WEIGHT"`, or null. */
  readonly weight: number | null;
  /**
   * For an item in a section file: the `href` of the section ref, and `path` is the path of that
   * ref. Such a weight is read, not written here (info§7.5).
   */
  readonly inFile: string | null;
}

/**
 * Every item ref of the test with its weight, in document order. With `sectionFile` (the section
 * a section ref points to, its hrefs relative to the test) the items of section files are in it
 * too, where their ref stands.
 */
export function itemWeights(
  doc: TestDocument,
  sectionFile?: (href: string) => XmlElement | undefined,
): ItemWeight[] {
  const out: ItemWeight[] = [];
  const open = new Set<string>();
  const visit = (el: XmlElement, path: NodePath, inFile: string | null) => {
    el.children.forEach((c, i) => {
      if (!isElement(c)) return;
      const kind = kindOf(c);
      const at = inFile === null ? [...path, i] : path;
      if (kind === 'part' || kind === 'section') visit(c, at, inFile);
      if (kind === 'sectionRef' && sectionFile) {
        const href = getAttribute(c, 'href') ?? '';
        const file = open.has(href) ? undefined : sectionFile(href);
        if (file) {
          open.add(href);
          visit(file, at, inFile ?? href);
          open.delete(href);
        }
      }
      if (kind !== 'itemRef') return;
      const w = c.children.find(
        (x): x is XmlElement =>
          isElement(x) && x.name === 'qti-weight' && getAttribute(x, 'identifier') === 'WEIGHT',
      );
      const value = w ? Number(getAttribute(w, 'value')) : NaN;
      out.push({
        path: at,
        identifier: getAttribute(c, 'identifier') ?? '',
        href: getAttribute(c, 'href') ?? '',
        weight: Number.isFinite(value) ? value : null,
        inFile,
      });
    });
  };
  visit(doc.root, [], null);
  return out;
}

/**
 * Sets the weight of an item ref. As soon as the test has a weight the standard score uses it, and
 * not any more once the last one is gone (kaart.md §6: "zodra er één is").
 */
export function setWeight(doc: TestDocument, at: NodePath, value: number | null): EditResult {
  const el = elementAt(doc, at);
  const id = el ? getAttribute(el, 'identifier') : undefined;
  if (!el || !id || kindOf(el) !== 'itemRef')
    return { doc, selected: at, changed: false, message: 'changed' };
  let root = rp.setItemWeight(doc.root, id, value);
  const score = rp.readTestScore(doc.root);
  const weighted = rp.testHasWeights(root);
  if (score && !score.empty && score.weighted !== weighted) {
    root = rp.writeTestScore(root, { ...withoutEmpty(score), weighted });
  }
  return { doc: { ...doc, root }, selected: at, changed: true, message: 'changed' };
}

export const categoriesOf = (doc: TestDocument): string[] => rp.testCategories(doc.root);

/** A feedback identifier that is not used yet: FB_1, FB_2, … */
export function newFeedbackIdentifier(score: TestScore): string {
  const used = new Set(score.feedback.map((f) => f.identifier));
  let n = 1;
  while (used.has(`FB_${String(n)}`)) n += 1;
  return `FB_${String(n)}`;
}
