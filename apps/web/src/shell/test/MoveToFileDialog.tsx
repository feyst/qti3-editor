import { testOutline } from '@qti3-editor/editor';
import { getAttribute } from '@qti3-editor/qti-model';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useId, useState } from 'react';
import { useShell } from '../context';
import type { Doc } from '../store';
import { snapshotFiles } from '../undoJournal';
import { fileNameFor, freeSectionPath, writeSectionFile } from './sectionFiles';
import { tt } from './texts';
import { tieFilesToTestStep } from './testFiles';
import { useTest } from './useTest';

/**
 * Test › section › *Move to its own file…* (ontwerpvraag 12.2, Word's *Create subdocument*): the
 * section becomes a section file of the package and the test keeps a section ref with the same
 * identifier. One field, one button. A warning stands only where something changes that the author
 * does not see: jumps into the section (they go to its start) and jumps out of it (they stay in the
 * file and work only where their target is).
 */
export function MoveToFileDialog({
  doc,
  at,
  onClose,
}: {
  doc: Doc;
  at: testOutline.NodePath;
  onClose: () => void;
}) {
  const { env, controller } = useShell();
  const test = useTest(doc);
  const id = useId();
  const state = test.state;
  const section = state ? testOutline.elementAt(state.doc, at) : undefined;
  const title = (section && getAttribute(section, 'title')) ?? '';
  const [name, setName] = useState(fileNameFor(title));
  if (!state || !section) return null;
  const data = controller.packageData();
  const taken = new Set((data?.files ?? []).map((f) => f.path));
  const path = freeSectionPath(state.filePath, name.trim(), taken);
  const impact = testOutline.sectionFileImpact(state.doc, at);
  const bad = name.trim() === '' || /[\\/:*?"<>|]/.test(name);

  const move = () => {
    if (!data || bad) return;
    const moved = testOutline.moveSectionToFile(state.doc, at, {
      testPath: state.filePath,
      filePath: path,
    });
    if (!moved.edit.changed) {
      test.apply(moved.edit);
      return;
    }
    const written = writeSectionFile(data, state.filePath, moved.file);
    if (!written.ok) return;
    // ADR 0062 §2c (G5): the file and the section ref are one step; Ctrl+Z takes both back.
    const then = snapshotFiles(data.files);
    controller.setPackageFiles(written.files, doc.id, `section-file:${path}`);
    if (test.apply(moved.edit))
      tieFilesToTestStep(doc.id, then, snapshotFiles(controller.packageData()?.files));
  };
  const buttons: DialogButton[] = [
    {
      id: 'move',
      label: tt('moveToFile.ok'),
      role: 'default',
      disabled: !data || bad,
      onPress: move,
    },
    { id: 'cancel', label: tt('add.cancel'), role: 'cancel' },
  ];
  const label = (rows: readonly { owner: string; target: string }[], key: string) =>
    rows.map((r, i) => (
      <li key={`${key}-${String(i)}-${r.owner}-${r.target}`}>
        {tt(`moveToFile.${key}` as never, { owner: r.owner, target: r.target, section: title })}
      </li>
    ));

  return (
    <ShellDialog
      isOpen
      title={tt('moveToFile.title')}
      os={env.os}
      buttons={buttons}
      onClose={onClose}
      dialogId="test-move-to-file"
    >
      <p className="qe-to-note">{tt('moveToFile.intro', { section: title })}</p>
      <label className="qe-field">
        <span className="qe-field-label">{tt('moveToFile.name')}</span>
        <input
          type="text"
          className="qe-input"
          value={name}
          spellCheck={false}
          data-autofocus
          data-control-id="test.moveToFile.name"
          aria-describedby={`${id}-where`}
          aria-invalid={bad ? true : undefined}
          onChange={(e) => {
            setName(e.target.value);
          }}
        />
      </label>
      <p className="qe-to-note" id={`${id}-where`}>
        {tt('moveToFile.where', { path })}
      </p>
      {impact.inward.length > 0 || impact.outward.length > 0 ? (
        <ul className="qe-to-warnings" data-move-warnings>
          {label(impact.inward, 'inward')}
          {label(impact.outward, 'outward')}
        </ul>
      ) : null}
    </ShellDialog>
  );
}
