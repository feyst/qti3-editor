import { useShellState } from '../context';
import { editorT } from '../editorTexts';

/**
 * The identifier of the answer (`response-identifier`). It is a QTI name, so it shows only with
 * View › Show QTI names (woordenlijst regel 3).
 */
export function AnswerName({ value }: { value: string }) {
  const show = useShellState((s) => s.showQtiNames);
  if (!show) return null;
  return (
    <p className="qe-hint" data-answer-name>
      {editorT('page.props.choice.answerName')}: <code className="qe-qtiname">{value}</code>
    </p>
  );
}
