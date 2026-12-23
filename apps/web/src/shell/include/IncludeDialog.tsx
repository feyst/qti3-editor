import { cp } from '@qti3-editor/qti-model';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useMemo, useRef, useState } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';
import { filesSince, snapshotFiles } from '../undoJournal';
import { fragmentFiles, importFragment, relativeHref } from './ops';
import { afterDialogFrame } from '../focus';

/**
 * Insert > Include from file (ADR 0019, addition of 2026-12-05): the file stays a file of its own in
 * the package; the page gets an `xi:include` that points at it, `href` relative to this document.
 * A file of the package is chosen from the list, or one is imported from the computer first.
 */
function reason(m: cp.PackageMessage): string {
  if (m.code === 'include.not-fragment') return editorT('include.dialog.notFragment');
  const text = cp.packageMessagesEn[m.code] ?? m.code;
  return text.replaceAll(/\{(\w+)\}/g, (_, k: string) => {
    const v = m.params?.[k];
    return typeof v === 'string' ? v : '';
  });
}

export function IncludeDialog({ doc }: { doc: Doc }) {
  const { env, controller } = useShell();
  const data = controller.packageData();
  const pkg = useMemo(
    () => (data ? (cp.openPackageData(data).opened?.package ?? null) : null),
    [data],
  );
  const fragments = useMemo(() => (pkg ? fragmentFiles(pkg) : []), [pkg]);
  const [chosen, setChosen] = useState(fragments[0]?.path ?? '');
  const [mode, setMode] = useState<'block' | 'inline'>('block');
  const [error, setError] = useState('');
  const [importedNote, setImportedNote] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const [path, setPath] = useState('');
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  /** The files of the package before this dialog imported a fragment (ADR 0062 §2c, G5). */
  const since = useRef<ReadonlyMap<string, Uint8Array> | null>(null);

  /** What the dialog imported, as a patch (null when it imported nothing). */
  const imported = () => {
    const then = since.current;
    since.current = null;
    return then ? filesSince(then, snapshotFiles(controller.packageData()?.files)) : null;
  };
  const close = (inserted: boolean) => {
    // Closed without an include: what was imported for it goes again, so no file stays unused.
    if (!inserted) {
      const patch = imported();
      if (patch) controller.setPackageFiles(patch.before, doc.id, 'include-import-cancelled');
    }
    controller.page.closeDialog(doc.id);
    afterDialogFrame(() => {
      if (inserted || document.activeElement === document.body) controller.focusDocument();
    });
  };

  const insert = (target: string) => {
    close(true);
    const patch = imported();
    afterDialogFrame(() => {
      controller.focusDocument();
      // ADR 0062 §2c (G5): the include and the fragment imported here are one step of the page.
      const markId = controller.undoJournal.newId();
      const result = controller.page.run(
        doc.id,
        'insert.include',
        { href: relativeHref(doc.id, target), mode },
        { markId },
      );
      if (!patch) return;
      // Refused (a block include inside a quote): the imported file goes again, as on Cancel.
      if (result?.ok) controller.recordFiles(doc.id, patch, markId);
      else controller.setPackageFiles(patch.before, doc.id, 'include-import-cancelled');
    });
  };

  const choose = async (file: File | undefined) => {
    if (!file) return;
    const next = new Uint8Array(await file.arrayBuffer());
    setBytes(next);
    setPath(`fragments/${file.name}`);
    setError('');
  };

  const importIt = () => {
    if (!pkg || !bytes) return;
    const done = importFragment(pkg, doc.id, path.trim(), bytes);
    if (!done.ok || done.path === undefined) {
      const first = done.messages[0];
      setError(
        editorT('include.dialog.failed', {
          why: first ? reason(first) : '',
        }),
      );
      return;
    }
    since.current ??= snapshotFiles(data?.files);
    controller.setPackageFiles(done.files, doc.id, `include-import:${done.path}`);
    setImportedNote(editorT('include.dialog.imported', { path: done.path }));
    setBytes(null);
    setChosen(done.path);
    controller.announce(editorT('include.dialog.imported', { path: done.path }));
  };

  const buttons: DialogButton[] = [
    {
      id: 'include',
      label: editorT('include.dialog.insertBlock'),
      role: 'default',
      disabled: chosen === '',
      onPress: () => {
        insert(chosen);
      },
    },
    { id: 'cancel', label: editorT('include.dialog.cancel'), role: 'cancel' },
  ];

  return (
    <ShellDialog
      isOpen
      title={editorT('include.dialog.title')}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        close(false);
      }}
      dialogId="include-file"
    >
      <p className="qe-hint">
        {pkg ? editorT('include.dialog.intro') : editorT('include.dialog.noPackage')}
      </p>
      {pkg ? (
        <>
          <p className="qe-hint">{editorT('include.dialog.kind')}</p>
          <label className="qe-field">
            <span className="qe-field-label">{editorT('include.dialog.choose')}</span>
            <select
              className="qe-input"
              data-control-id="include.dialog.file"
              value={chosen}
              onChange={(e) => {
                setChosen(e.target.value);
              }}
            >
              {fragments.length === 0 ? (
                <option value="">{editorT('include.dialog.none')}</option>
              ) : null}
              {fragments.map((f) => (
                <option key={f.identifier} value={f.path}>
                  {f.path}
                </option>
              ))}
            </select>
          </label>
          <label className="qe-field">
            <span className="qe-field-label">{editorT('include.dialog.where')}</span>
            <select
              className="qe-input"
              value={mode}
              onChange={(e) => {
                setMode(e.target.value === 'inline' ? 'inline' : 'block');
              }}
            >
              <option value="block">{editorT('include.dialog.whereBlock')}</option>
              <option value="inline">{editorT('include.dialog.whereInline')}</option>
            </select>
          </label>
          <p className="qe-field-label">{editorT('include.dialog.import')}</p>
          <div className="qe-graphic-file">
            <button type="button" className="qe-btn" onClick={() => picker.current?.click()}>
              {editorT('include.dialog.importFile')}
            </button>
            <input
              ref={picker}
              type="file"
              accept=".xml,text/xml,application/xml"
              hidden
              tabIndex={-1}
              aria-hidden="true"
              data-testid="include-file-input"
              onChange={(e) => {
                void choose(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>
          {bytes ? (
            <>
              <label className="qe-field">
                <span className="qe-field-label">{editorT('include.dialog.importPath')}</span>
                <input
                  type="text"
                  className="qe-input"
                  value={path}
                  onChange={(e) => {
                    setPath(e.target.value);
                  }}
                />
              </label>
              <button type="button" className="qe-btn" onClick={importIt}>
                {editorT('include.dialog.importDo')}
              </button>
            </>
          ) : null}
          <p role="status">{importedNote}</p>
          {error ? (
            <p role="alert" className="qe-error">
              {error}
            </p>
          ) : null}
        </>
      ) : null}
    </ShellDialog>
  );
}
