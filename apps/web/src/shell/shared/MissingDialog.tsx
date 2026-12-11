import { sharedText } from '@qti3-editor/editor';
import type { cp } from '@qti3-editor/qti-model';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useId, useState } from 'react';
import { useShell } from '../context';
import { useSheetEdit } from './SharedSheet';
import { closeSheetDialog, sheetChangeKey, useSheetStore } from './state';
import { st } from './texts';

const TAKE_OUT = '\u0000take-out';
const STIM_RULE = 'STIM-01';

/**
 * A missing shared text (STIM-01; ADR 0050 decision 4 and repair 3): Enter on its red column. The
 * shared texts that look most like it (on name or title) come first. *Point to "…"* makes every
 * reference point at the chosen one and adds the dependency in the same step (PKG-03); *Take it out*
 * removes the reference and its placement from each question. One undo step.
 */
export function MissingDialog({ sheet, pkg }: { sheet: sharedText.Sheet; pkg: cp.QtiPackage }) {
  const { env, controller } = useShell();
  const ids = useId();
  const open = useSheetStore((s) => s.sheet.dialog);
  const dialog = open?.kind === 'missing' ? open : null;
  const edit = useSheetEdit();
  const path = dialog?.path ?? '';
  const key = `stimulus:${path}`;
  const items = sheet.rows.filter((r) => (r.cells[key] ?? '') !== '').map((r) => r.path);
  const suggested = dialog ? sharedText.stimulusSuggestions(pkg, path) : [];
  const texts = sheet.columns.filter(
    (c): c is Extract<sharedText.SheetColumn, { kind: 'stimulus' }> =>
      c.kind === 'stimulus' && !c.missing,
  );
  const ordered = [
    ...suggested.flatMap((p) => texts.filter((t) => t.path === p)),
    ...texts.filter((t) => !suggested.includes(t.path)),
  ];
  const [choice, setChoice] = useState(ordered[0]?.path ?? TAKE_OUT);
  if (!dialog) return null;
  const target = ordered.find((t) => t.path === choice);

  const ok = () => {
    let messages: readonly cp.PackageMessage[] = [];
    const changed = edit(
      items,
      (p) => {
        const result = target
          ? sharedText.pointStimulus(p, path, target.path)
          : sharedText.linkStimulus(p, items, path, false);
        messages = result.messages;
        return result;
      },
      sheetChangeKey(target ? 'point' : 'take-out'),
    );
    const done = changed?.filter((c) => c !== sharedText.MANIFEST).length ?? 0;
    if (done && target)
      controller.announce(st('missing.pointed', { title: target.title, count: done }));
    else if (done) controller.announce(st('missing.takenOut', { path, count: done }));
    else if (messages.length) controller.announce(st('missing.refused', { path }));
  };
  const buttons: DialogButton[] = [
    {
      id: 'ok',
      label: target
        ? st('missing.point', { title: target.title })
        : st('missing.takeOut', { count: items.length }),
      role: 'default',
      onPress: ok,
    },
    { id: 'cancel', label: st('dialog.cancel'), role: 'cancel' },
  ];

  return (
    <ShellDialog
      isOpen
      title={st('missing.title')}
      os={env.os}
      buttons={buttons}
      onClose={closeSheetDialog}
      dialogId="shared-missing"
    >
      <p className="qe-to-note">
        {st('missing.note', { path, count: items.length })}{' '}
        <code className="qe-to-id">{STIM_RULE}</code>
      </p>
      <fieldset className="qe-to-add-list">
        <legend>{st('missing.legend')}</legend>
        <ul>
          {[...ordered.map((t) => t.path), TAKE_OUT].map((value) => {
            const t = ordered.find((x) => x.path === value);
            return (
              <li key={value}>
                <label>
                  <input
                    type="radio"
                    name={`${ids}-to`}
                    value={value}
                    checked={choice === value}
                    data-missing-choice={t ? t.path : 'take-out'}
                    data-autofocus={choice === value ? true : undefined}
                    onChange={() => {
                      setChoice(value);
                    }}
                  />{' '}
                  {t ? (
                    <>
                      {st('missing.pointTo', { title: t.title })}{' '}
                      <code className="qe-to-id">{t.path}</code>
                      {suggested.includes(t.path) ? (
                        <span className="qe-to-note"> · {st('missing.looksLike')}</span>
                      ) : null}
                    </>
                  ) : (
                    st('missing.takeOutChoice', { count: items.length })
                  )}
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      <p className="qe-to-note">{st('missing.dependency')}</p>
    </ShellDialog>
  );
}
