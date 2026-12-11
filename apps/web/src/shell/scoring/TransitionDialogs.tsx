import { ruleSentence } from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useShell } from '../context';
import { s, type Scoring } from './useScoring';

export type Transition = 'edit' | 'back';

/**
 * The two transitions of scoring.md section 2: "Edit rules myself" (what happens, what changes
 * after it and why it is offered, ADR 0042) and "Back to standard" (the rules that go, ADR 0034).
 */
export function TransitionDialog({
  kind,
  sc,
  onClose,
}: {
  kind: Transition;
  sc: Scoring;
  onClose: () => void;
}) {
  const { env } = useShell();
  const drafts = (JSON.stringify(sc.rules).match(/"draft(New)?":/g) ?? []).length;
  const buttons: DialogButton[] =
    kind === 'edit'
      ? [
          {
            id: 'confirm',
            label: s('transition.edit.confirm'),
            role: 'default',
            onPress: () => {
              sc.startEditing();
            },
          },
          { id: 'cancel', label: s('transition.cancel'), role: 'cancel' },
        ]
      : [
          { id: 'keep', label: s('transition.back.keep'), role: 'default' },
          {
            id: 'replace',
            label: s('transition.back.replace'),
            role: 'destructive',
            onPress: () => {
              sc.backToStandard();
            },
          },
        ];
  return (
    <ShellDialog
      isOpen
      title={s(kind === 'edit' ? 'transition.edit.title' : 'transition.back.title')}
      os={env.os}
      buttons={buttons}
      onClose={onClose}
      dialogId={kind === 'edit' ? 'scoring-edit-rules' : 'scoring-back-to-standard'}
    >
      {kind === 'edit' ? (
        <dl data-transition="edit">
          <dt>{s('transition.what')}</dt>
          <dd>{s('transition.edit.what')}</dd>
          <dt>{s('transition.after')}</dt>
          <dd>{s('transition.edit.after')}</dd>
          <dt>{s('transition.why')}</dt>
          <dd>{s('transition.edit.why')}</dd>
        </dl>
      ) : (
        <div data-transition="back">
          <p>{s('transition.back.intro')}</p>
          <ul>
            {sc.rules.map((r, i) => (
              <li key={i}>{ruleSentence(r, sc.say, sc.tr)}</li>
            ))}
          </ul>
          {drafts > 0 ? <p>{s('transition.back.drafts', { n: String(drafts) })}</p> : null}
          <p>{s('transition.back.undo')}</p>
        </div>
      )}
    </ShellDialog>
  );
}
