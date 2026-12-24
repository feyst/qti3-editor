import { moduleFiles, moduleNameFor, modulePathOf, packageContext } from '@qti3-editor/editor';
import { cp } from '@qti3-editor/qti-model';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useRef, useState } from 'react';
import { useShell } from './context';
import { editorT } from './editorTexts';
import type { Doc } from './store';
import { useMediaStep } from './useMediaStep';
import { afterDialogFrame } from './focus';

const TYPE = /^[a-z][a-z0-9+.-]*:\S+$/i;

/** The module file: one the package has, or one from the computer that goes in with the question. */
type ModuleFile = { kind: 'package'; path: string } | { kind: 'new'; file: File } | null;

/**
 * Insert: Custom question (PCI), overige.md 2.6. The module and the question type come from what
 * the other items of the package already use, or are typed. The module file is one of the package
 * or is added from a file; the question then lists it in `qti-interaction-modules` (info§5.77).
 */
export function PciInsertDialog({ doc }: { doc: Doc }) {
  const { env, controller } = useShell();
  const { modules: known } = packageContext();
  const scripts = moduleFiles();
  const media = useMediaStep(doc);
  const picker = useRef<HTMLInputElement>(null);
  const fileFor = (path: string | undefined): ModuleFile =>
    path !== undefined && scripts.includes(path) ? { kind: 'package', path } : null;
  const [module, setModule] = useState(known[0]?.id ?? '');
  const [type, setType] = useState(known[0]?.type ?? '');
  const [file, setFile] = useState<ModuleFile>(() => fileFor(known[0]?.path));
  const [refused, setRefused] = useState<string | null>(null);
  const typeOk = TYPE.test(type.trim());
  const ready = module.trim() !== '' && typeOk;

  const choose = (chosen: File | undefined) => {
    if (!chosen) return;
    const script = /\.js$/i.test(chosen.name);
    setRefused(script ? null : chosen.name);
    if (!script) return;
    setFile({ kind: 'new', file: chosen });
    setModule(moduleNameFor(chosen.name));
  };

  const close = () => {
    controller.page.closeDialog(doc.id);
    afterDialogFrame(() => {
      if (document.activeElement === document.body || !document.activeElement)
        controller.focusDocument();
    });
  };
  const insert = async () => {
    let path: string | undefined;
    if (file?.kind === 'package') path = modulePathOf(cp.relativeReference('', file.path));
    if (file?.kind === 'new') {
      const name = `${moduleNameFor(file.file.name)}.js`;
      path = modulePathOf(await media.addMedia(new File([file.file], name), 'modules'));
    }
    controller.page.closeDialog(doc.id);
    window.requestAnimationFrame(() => {
      media.run('insert.interaction', {
        kind: 'pci',
        module: module.trim(),
        type: type.trim(),
        ...(path === undefined ? {} : { path }),
      });
    });
  };
  const apply = () => {
    if (ready) void insert();
  };
  const buttons: DialogButton[] = [
    {
      id: 'insert',
      label: editorT('page.props.pci.insert'),
      role: 'default',
      disabled: !ready,
      onPress: apply,
      keepOpen: true,
    },
    { id: 'cancel', label: editorT('page.props.pci.cancel'), role: 'cancel' },
  ];
  return (
    <ShellDialog
      isOpen
      title={editorT('page.props.pci.insertTitle')}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="pci-insert"
    >
      <fieldset className="qe-field">
        <legend className="qe-field-label">{editorT('page.props.pci.insertKnown')}</legend>
        {known.length === 0 ? (
          <p className="qe-hint">{editorT('page.props.pci.insertNoneKnown')}</p>
        ) : (
          known.map((m) => (
            <label key={`${m.id}|${m.type}`} className="qe-check">
              <input
                type="radio"
                name="pci-known"
                data-autofocus={m === known[0] ? true : undefined}
                checked={module === m.id && type === m.type}
                onChange={() => {
                  setModule(m.id);
                  setType(m.type);
                  setFile(fileFor(m.path));
                }}
              />
              <span>
                <code>{m.id}</code> · {m.type}
              </span>
            </label>
          ))
        )}
      </fieldset>
      <label className="qe-field">
        <span className="qe-field-label">{editorT('page.props.pci.insertModule')}</span>
        <input
          className="qe-input"
          data-ix="pci-insert-module"
          data-autofocus={known.length === 0 ? true : undefined}
          spellCheck={false}
          value={module}
          onChange={(e) => {
            setModule(e.target.value);
          }}
        />
      </label>
      <label className="qe-field">
        <span className="qe-field-label">{editorT('page.props.pci.insertType')}</span>
        <input
          className="qe-input"
          data-ix="pci-insert-type"
          spellCheck={false}
          aria-invalid={type !== '' && !typeOk ? true : undefined}
          value={type}
          onChange={(e) => {
            setType(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              apply();
            }
          }}
        />
      </label>
      {type !== '' && !typeOk ? (
        <p className="qe-hint" role="status">
          {editorT('page.props.pci.insertTypeBad')}
        </p>
      ) : null}
      {scripts.length > 0 ? (
        <label className="qe-field">
          <span className="qe-field-label">{editorT('page.props.pci.insertFile')}</span>
          <select
            className="qe-input"
            data-ix="pci-insert-file"
            value={file?.kind === 'package' ? file.path : ''}
            onChange={(e) => {
              const path = e.target.value;
              setFile(path === '' ? null : { kind: 'package', path });
              if (path !== '') setModule(moduleNameFor(path));
            }}
          >
            <option value="">{editorT('page.props.pci.insertFileNone')}</option>
            {scripts.map((path) => (
              <option key={path} value={path}>
                {path}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <p>
        <button type="button" className="qe-btn" onClick={() => picker.current?.click()}>
          {editorT('page.props.pci.insertAddModule')}
        </button>
        <input
          ref={picker}
          type="file"
          accept=".js,text/javascript"
          hidden
          tabIndex={-1}
          aria-hidden="true"
          data-ix="pci-insert-upload"
          onChange={(e) => {
            choose(e.target.files?.[0]);
            e.target.value = '';
          }}
        />{' '}
        <span role="status" className="qe-hint">
          {refused !== null
            ? editorT('page.props.pci.insertNotScript', { name: refused })
            : file?.kind === 'new'
              ? editorT('page.props.pci.insertFileChosen', { name: file.file.name })
              : ''}
        </span>
      </p>
      <p className="qe-hint">{editorT('page.props.pci.insertNote')}</p>
    </ShellDialog>
  );
}
