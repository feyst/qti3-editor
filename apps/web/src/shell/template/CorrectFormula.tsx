import {
  clearCorrectFormula,
  correctFormulaOf,
  setCorrectFormula,
  templateVariables,
} from '@qti3-editor/editor';
import { PropertySection } from '@qti3-editor/ui';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import type { InteractionPropsContext } from '../interactionProps';
import { activeDoc } from '../store';
import { FormulaRow } from './FormulaRow';

/** A kind of value or a number of values as the sentence names it, in its place in the sentence. */
function valueWord(place: 'found' | 'wanted', problem: string, value: string | undefined): string {
  if (value === undefined) return '';
  const key = `template.correct.${place}${problem === 'count' ? 'Count' : ''}.${value}`;
  const text = editorT(key);
  return text === key ? value : text;
}

/**
 * Properties of an answer box: the correct answer as a formula over the variables (ADR 0045;
 * `qti-set-correct-response`). Only there for an item that has variables.
 */
export function CorrectFormula({ ctx }: { ctx: InteractionPropsContext }) {
  const { controller } = useShell();
  const doc = useShellState((s) => activeDoc(s));
  const response = ctx.xml.attributes['response-identifier'] ?? '';
  const root = doc ? controller.page.editor(doc.id)?.currentItem().root : undefined;
  if (!doc || !root || response === '') return null;
  const now = correctFormulaOf(root, response);
  if (!now && templateVariables(root).length === 0) return null;

  const commit = (text: string): string | null => {
    if (text.trim() === '' || text.trim() === '=') {
      controller.page.editItem(
        doc.id,
        (item) => clearCorrectFormula(item, response),
        `template-correct-${response}`,
      );
      controller.announce(editorT('template.correct.cleared'));
      return null;
    }
    const item = controller.page.editor(doc.id)?.currentItem();
    if (!item) return null;
    const result = setCorrectFormula(item, response, text);
    if (!result.ok)
      return result.problem === 'formula'
        ? editorT('template.correct.error.formula', { message: result.message ?? '' })
        : editorT(`template.correct.error.${result.problem}`, {
            wanted: valueWord('wanted', result.problem, result.wanted),
            found: valueWord('found', result.problem, result.found),
          });
    controller.page.editItem(doc.id, () => result.item, `template-correct-${response}`);
    controller.announce(editorT('template.correct.done', { reads: result.reads }));
    return null;
  };

  const hint = now
    ? now.decimals === null
      ? editorT('template.correct.reads', { reads: now.reads })
      : editorT('template.correct.readsRounded', { reads: now.reads, decimals: now.decimals })
    : editorT('template.correct.help');
  return (
    <PropertySection title={editorT('template.correct.title')} count={1}>
      <FormulaRow
        id="template.correct.formula"
        label={editorT('template.correct.field')}
        value={now ? `= ${now.formula}` : ''}
        hint={hint}
        placeholder="= a * b"
        onCommit={commit}
      />
    </PropertySection>
  );
}
