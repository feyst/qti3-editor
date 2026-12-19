// The object of the scoring view that Edit XML of selection works on (ADR 0059, question 1): the
// variable of the Variables tab, the rule of the Rules tab that has the focus.
import { elementPath, findByUid, type ScoringRule as Rule } from '@qti3-editor/editor';
import type { ItemDocument, ModelPath, XmlElement } from '@qti3-editor/qti-model';
import { buildModel, rpSignature, scoringTr } from './model';
import type { ScoringDocUi } from './state';

const children = (el: XmlElement): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element');
const isDeclaration = (name: string): boolean =>
  /^qti-(response|outcome|template)-declaration$/.test(name);

/** Where Edit XML of selection goes from the scoring view; `null` when the tab has no object. */
export function scoringXmlTarget(item: ItemDocument, ui: ScoringDocUi): ModelPath | null {
  const root = item.root;
  if (ui.tab === 'variables') {
    const model = buildModel(item, scoringTr(ui.lang));
    const wanted =
      model.decls.find((d) => d.id === ui.variable) ??
      model.decls.find((d) => d.kind === 'outcome');
    const el = children(root).find(
      (c) => isDeclaration(c.name) && c.attributes['identifier'] === wanted?.id,
    );
    return el ? elementPath(root, el) : null;
  }
  if (ui.tab !== 'rules') return null;
  const model = buildModel(item, scoringTr(ui.lang));
  const rp = children(root).find((c) => c.name === 'qti-response-processing');
  if (!rp) return null;
  const own: Rule[] =
    ui.rules !== null && ui.writtenSig === rpSignature(model.rp) ? ui.rules : model.rules;
  const rules = children(rp);
  // The rule that holds the row in focus; when the rows do not match the file one to one (drafts
  // that are not in the file yet), the whole response processing is the object.
  const row = ui.selected[0];
  const top = row === undefined ? -1 : own.findIndex((r) => findByUid([r], row) !== null);
  const target = top >= 0 && own.length === rules.length ? rules[top] : undefined;
  return elementPath(root, target ?? rp);
}
