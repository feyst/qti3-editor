import {
  checkConditionText,
  conditionalChoices,
  replaceInside,
  clearVisibility,
  setVisibility,
  showVariableFor,
  templateVariables,
  VisibilityStep,
  visibilityOf,
  withAttr,
  type ConditionalChoice,
} from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import { closeHistory } from '@tiptap/pm/history';
import { PropertySection } from '@qti3-editor/ui';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import type { InteractionPropsContext } from '../interactionProps';
import { activeDoc } from '../store';
import { FormulaRow } from './FormulaRow';

const TEXT_ATOMS: Record<string, string> = {
  gap_text: 'qti-gap-text',
  gap_img: 'qti-gap-img',
  gap: 'qti-gap',
  hottext: 'qti-hottext',
};

/** A gap match or hottext keeps its gaps, words and answers as atoms of the page, not in `xml`. */
export const hasTextAtoms = (type: string): boolean =>
  type === 'gap_match_interaction' || type === 'hottext_interaction';

/** The answers, gaps and words of such a text as elements, each with its place in the page. */
function atomRows(ctx: InteractionPropsContext): (ConditionalChoice & { pos: number })[] {
  const { node, pos } = ctx.sel;
  const out: (ConditionalChoice & { pos: number })[] = [];
  node.descendants((n, p) => {
    const name = TEXT_ATOMS[n.type.name];
    if (!name) return true;
    const attributes = (n.attrs['xmlAttrs'] as Record<string, string> | undefined) ?? {};
    const text = n.textContent.length > 24 ? `${n.textContent.slice(0, 23)}…` : n.textContent;
    out.push({
      element: {
        kind: 'element',
        name,
        prefix: null,
        ns: null,
        namespaces: {},
        attributes,
        children: [],
      },
      label: text || attributes['identifier'] || '',
      pos: pos + 1 + p,
    });
    return true;
  });
  return out;
}

/**
 * Properties of a question with answers, gaps or areas: "When is each answer shown?" (ADR 0045
 * point 2; info 5.132.4). One condition per answer; the editor keeps the variable `SHOW_<id>` and its rule.
 */
export function AnswerVisibility({ ctx }: { ctx: InteractionPropsContext }) {
  const { controller } = useShell();
  const doc = useShellState((s) => activeDoc(s));
  const { xml, apply } = ctx;
  // The item as the page has it now (the body with its answers, the declarations and the rules).
  const root = doc ? controller.page.editor(doc.id)?.currentItem().root : undefined;
  if (!doc || !root) return null;
  const atoms = hasTextAtoms(ctx.sel.node.type.name);
  const rows: (ConditionalChoice & { pos?: number })[] = atoms
    ? atomRows(ctx)
    : conditionalChoices(xml);
  if (rows.length === 0) return null;
  const conditional = rows.some((r) => r.element.attributes['template-identifier'] !== undefined);
  // Nothing to show for a question without variables: the section would only be in the way.
  if (!conditional && templateVariables(root).length === 0) return null;

  // A gap, word or answer of a text: the attributes go on the atom, the variable and its rule in
  // the same transaction, so that Ctrl+Z takes both back at once.
  const commitAtom = (
    choice: XmlElement,
    at: number,
    letter: string,
    text: string,
  ): string | null => {
    const { view } = ctx.sel.editor;
    const atom = view.state.doc.nodeAt(at);
    if (!atom) return null;
    const id = choice.attributes['identifier'] ?? '';
    const variable = choice.attributes['template-identifier'];
    const attrs = { ...((atom.attrs['xmlAttrs'] as Record<string, string> | undefined) ?? {}) };
    const now = visibilityOf(root, choice);
    if (text.trim() === '') {
      if (variable === undefined) return null;
      delete attrs['template-identifier'];
      delete attrs['show-hide'];
      const tr = view.state.tr.setNodeMarkup(at, undefined, { ...atom.attrs, xmlAttrs: attrs });
      if (now?.managed) tr.step(new VisibilityStep(false, id, now.formula, variable));
      view.dispatch(closeHistory(tr));
      ctx.sel.editor.announce(editorT('template.show.cleared', { letter }));
      return null;
    }
    const checked = checkConditionText(root, text);
    if (!checked.ok) return editorT('template.show.error', { message: checked.message });
    if (now?.managed) {
      // The attributes stay; only the condition of the rule changes.
      controller.page.editItem(
        doc.id,
        (item) => {
          const result = setVisibility(item, id, text);
          return result.ok ? result.item : null;
        },
        `template-show-${id}`,
      );
    } else {
      const named = showVariableFor(root, id);
      attrs['template-identifier'] = named;
      attrs['show-hide'] = 'show';
      const tr = view.state.tr
        .setNodeMarkup(at, undefined, { ...atom.attrs, xmlAttrs: attrs })
        .step(new VisibilityStep(true, id, text, named));
      view.dispatch(closeHistory(tr));
    }
    ctx.sel.editor.announce(editorT('template.show.done', { letter, reads: checked.reads }));
    return null;
  };

  const commit = (choice: XmlElement, letter: string, text: string): string | null => {
    const id = choice.attributes['identifier'] ?? '';
    const variable = choice.attributes['template-identifier'];
    if (text.trim() === '') {
      if (variable === undefined) return null;
      controller.page.editItem(
        doc.id,
        (item) => clearVisibility(item, id, variable),
        `template-show-${id}`,
      );
      const plain = withAttr(withAttr(choice, 'template-identifier', null), 'show-hide', null);
      apply({
        xml: replaceInside(xml, choice, plain),
        step: true,
        announce: editorT('template.show.cleared', { letter }),
      });
      return null;
    }
    const checked = checkConditionText(root, text);
    if (!checked.ok) return editorT('template.show.error', { message: checked.message });
    let named = '';
    const done = controller.page.editItem(
      doc.id,
      (item) => {
        const result = setVisibility(item, id, text);
        if (!result.ok) return null;
        named = result.variable;
        return result.item;
      },
      `template-show-${id}`,
    );
    if (!done) return editorT('template.show.error', { message: '' });
    apply({
      xml: replaceInside(
        xml,
        choice,
        withAttr(withAttr(choice, 'template-identifier', named), 'show-hide', 'show'),
      ),
      step: true,
      announce: editorT('template.show.done', { letter, reads: checked.reads }),
    });
    return null;
  };

  return (
    <PropertySection title={editorT('template.show.title')} count={rows.length}>
      <p className="qe-hint">{editorT('template.show.help')}</p>
      {rows.map(({ element, label, pos: atomAt }, i) => {
        const now = visibilityOf(root, element);
        return (
          <FormulaRow
            key={element.attributes['identifier'] ?? String(i)}
            id="template.show.condition"
            label={editorT('template.show.field', { letter: label })}
            value={now?.formula ?? ''}
            hint={
              now === null
                ? undefined
                : now.managed
                  ? editorT('template.show.reads', { reads: now.reads })
                  : editorT('template.show.own', { variable: now.variable })
            }
            placeholder={editorT('template.show.always')}
            disabled={now !== null && !now.managed}
            onCommit={(text) =>
              atomAt === undefined
                ? commit(element, label, text)
                : commitAtom(element, atomAt, label, text)
            }
          />
        );
      })}
    </PropertySection>
  );
}
