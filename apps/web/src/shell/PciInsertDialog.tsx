import { packageContext } from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useState } from 'react';
import { useShell } from './context';
import { editorT } from './editorTexts';
import type { Doc } from './store';
import { afterDialogFrame } from './focus';

const TYPE = /^[a-z][a-z0-9+.-]*:\S+$/i;

/**
 * Insert: Custom question (PCI), overige.md 2.6. The module and the question type come from what
 * the other items of the package already use, or are typed. Adding a module to the package is
 * step 10 and is shown as unavailable, with the reason.
 */
export function PciInsertDialog({ doc }: { doc: Doc }) {
  const { env, controller } = useShell();
  const known = packageContext().modules;
  const [module, setModule] = useState(known[0]?.id ?? '');
  const [type, setType] = useState(known[0]?.type ?? '');
  const typeOk = TYPE.test(type.trim());
  const ready = module.trim() !== '' && typeOk;

  const close = () => {
    controller.page.closeDialog(doc.id);
    afterDialogFrame(() => {
      if (document.activeElement === document.body || !document.activeElement)
        controller.focusDocument();
    });
  };
  const apply = () => {
    if (!ready) return;
    controller.page.closeDialog(doc.id);
    window.requestAnimationFrame(() => {
      controller.page.run(doc.id, 'insert.interaction', {
        kind: 'pci',
        module: module.trim(),
        type: type.trim(),
      });
    });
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
      <p>
        <button type="button" className="qe-button" disabled aria-describedby="pci-add-why">
          {editorT('page.props.pci.insertAddModule')}
        </button>{' '}
        <span id="pci-add-why" className="qe-hint">
          {editorT('page.props.pci.insertAddModuleWhy')}
        </span>
      </p>
      <p className="qe-hint">{editorT('page.props.pci.insertNote')}</p>
    </ShellDialog>
  );
}
