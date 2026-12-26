import { quoted } from '@qti3-editor/editor';
import { EditXmlDialog } from './xml/EditXmlDialog';
import { ImportOriginalDialog } from './import/OriginalDialog';
import { SaveNotUndoneDialog } from './import/SaveNotUndoneDialog';
import { ShellDialog, useShellServices, type DialogButton } from '@qti3-editor/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useShell, useShellState } from './context';
import type { PackageFormat } from '@qti3-editor/platform';
import { downloadName, FLAG_SKIP_DOWNLOAD_EXPLAIN } from './controller';
import { editorT } from './editorTexts';
import { applyXmlDraft, discardXmlDraft } from './xml/draftApply';
import { flags } from './flags';
import { PciSaveDialog } from './PciSaveDialog';
import { UpdatesDialog } from './UpdatesDialog';
import { ItemStylesheetsDialog } from './stylesheets/ItemStylesheetsDialog';
import { ExportBlockedDialog } from './a11y/ExportBlockedDialog';
import { activeDoc } from './store';
import { APP_LANGUAGES, languageChoice, setLanguageChoice } from '../i18n';
import { languageTagName } from './contentLanguage';

/** All dialogs of the shell. Each one is mounted while open, so its fields start fresh. */
export function Dialogs() {
  const dialog = useShellState((s) => s.dialog);
  switch (dialog?.kind) {
    case 'save':
      return <SaveDialog />;
    case 'download':
      return <DownloadDialog />;
    // ---- a11y check ----
    case 'exportBlocked':
      return <ExportBlockedDialog />;
    // ---- 3c pci ----
    case 'exportTitle':
      return <ExportTitleDialog />;
    case 'importOriginal':
      return <ImportOriginalDialog text={dialog.text} />;
    case 'saveNotUndone':
      return <SaveNotUndoneDialog />;
    case 'editXml':
      return <EditXmlDialog docId={dialog.docId} {...(dialog.path ? { path: dialog.path } : {})} />;
    case 'saveTitle':
      return <ExportTitleDialog save />;
    case 'addToPackage':
      return <AddToPackageDialog docId={dialog.docId} />;
    case 'pciSave':
      return <PciSaveDialog docId={dialog.docId} />;
    case 'itemStylesheets':
      return <ItemStylesheetsDialog docId={dialog.docId} />;
    case 'closeConfirm':
      return <CloseDialog docId={dialog.docId} />;
    case 'closeWindow':
      return <CloseWindowDialog />;
    case 'closePackage':
      return <ClosePackageDialog />;
    case 'xmlClose':
      return <XmlCloseDialog docId={dialog.docId} />;
    case 'shortcuts':
      return <ShortcutsDialog />;
    case 'about':
      return <AboutDialog />;
    case 'updates':
      return <UpdatesDialog {...(dialog.installFailed ? { installFailed: true } : {})} />;
    case 'settings':
      return <SettingsDialog />;
    default:
      return null;
  }
}

function useClose() {
  const { store } = useShell();
  return () => {
    store.getState().setDialog(null);
  };
}

function ExportTitleDialog({ save = false }: { save?: boolean }) {
  const { t } = useTranslation();
  const { env, controller } = useShell();
  const close = useClose();
  const doc = useShellState((s) => activeDoc(s));
  // The name the package tree already gives the question (its first line of text), to accept or change.
  const [title, setTitle] = useState(() => {
    const name = (doc ? controller.itemNameOf(doc.id) : null) ?? '';
    return name === t('doc.untitledItem') ? '' : name.replace(/…$/, '').trim();
  });
  const buttons: DialogButton[] = [
    {
      id: save ? 'save' : 'export',
      label: editorT(save ? 'page.save.title.save' : 'page.export.title.export'),
      role: 'default',
      disabled: title.trim() === '',
      onPress: () => {
        if (save) controller.saveItemTitled(title);
        else controller.exportItemTitled(title);
      },
    },
    { id: 'cancel', label: t('common.cancel'), role: 'cancel' },
  ];
  return (
    <ShellDialog
      isOpen
      title={editorT('page.export.title.dialog')}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId={save ? 'save-title' : 'export-title'}
    >
      <label className="qe-field">
        <span className="qe-field-label">{editorT('page.export.title.field')}</span>
        <input
          type="text"
          className="qe-input"
          value={title}
          aria-describedby="qe-export-title-help"
          onChange={(e) => {
            setTitle(e.target.value);
          }}
        />
      </label>
      <p id="qe-export-title-help" className="qe-hint">
        {editorT('page.export.title.help')}
      </p>
    </ShellDialog>
  );
}

/**
 * "Add to package…" (A4.1): where the question goes. The open packages are listed, the one in front
 * first and already chosen, so Enter is enough and the author still sees where it goes.
 */
function AddToPackageDialog({ docId }: { docId: string }) {
  const { t } = useTranslation();
  const { env, controller, platform } = useShell();
  const close = useClose();
  const [open] = useState(() => controller.packageTargets(docId));
  const [chosen, setChosen] = useState(() => open[0]?.id ?? 'file');
  const choices = [
    ...open.map((p) => ({ id: p.id, label: p.name })),
    { id: 'file', label: t('menu.file.open') },
    ...(platform.storage.capabilities.openFolder
      ? [{ id: 'folder', label: t('menu.file.openFolder') }]
      : []),
  ];
  const buttons: DialogButton[] = [
    {
      id: 'add',
      label: editorT('testView.add.ok'),
      role: 'default',
      onPress: () => {
        void controller.addToPackage(
          docId,
          chosen === 'file' || chosen === 'folder' ? chosen : { id: chosen },
        );
      },
    },
    { id: 'cancel', label: t('common.cancel'), role: 'cancel' },
  ];
  return (
    <ShellDialog
      isOpen
      title={t('dialog.addToPackage.title')}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="addToPackage"
    >
      <fieldset className="qe-fieldset">
        <legend className="qe-sr">{t('dialog.addToPackage.title')}</legend>
        {choices.map((c, index) => (
          <label key={c.id} className="qe-choice">
            <input
              type="radio"
              name="add-to-package"
              autoFocus={index === 0}
              checked={chosen === c.id}
              onChange={() => {
                setChosen(c.id);
              }}
            />
            <span>{c.label}</span>
          </label>
        ))}
      </fieldset>
    </ShellDialog>
  );
}

function SaveDialog() {
  const { t } = useTranslation();
  const { env, controller } = useShell();
  const doc = useShellState((s) => activeDoc(s));
  const close = useClose();
  const [name, setName] = useState(doc ? controller.suggestedName(doc) : '');
  const [format, setFormat] = useState<PackageFormat>(
    doc ? controller.suggestedFormat(doc.id) : 'zip',
  );
  const [singleOk] = useState(() => (doc ? controller.singleXmlFits(doc.id) : false));
  const choices: { id: PackageFormat; label: string; help: string; disabled?: boolean }[] = [
    { id: 'zip', label: t('dialog.save.package'), help: t('dialog.save.packageHelp') },
    { id: 'folder', label: t('dialog.save.folder'), help: t('dialog.save.folderHelp') },
    {
      id: 'xml',
      label: t('dialog.save.single'),
      help: t('dialog.save.singleHelp'),
      disabled: !singleOk,
    },
  ];
  const buttons: DialogButton[] = [
    {
      id: 'save',
      label: t('dialog.save.save'),
      role: 'default',
      onPress: () => {
        if (doc)
          void controller
            .performSaveAs(doc.id, name.trim() || controller.suggestedName(doc), format)
            .then(() => {
              controller.focusDocument();
            });
      },
    },
    { id: 'cancel', label: t('common.cancel'), role: 'cancel' },
  ];
  return (
    <ShellDialog
      isOpen
      title={t('dialog.save.title')}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="save"
    >
      <label className="qe-field">
        <span className="qe-field-label">{t('dialog.save.name')}</span>
        <input
          type="text"
          className="qe-input"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
          }}
        />
      </label>
      <fieldset className="qe-fieldset">
        <legend className="qe-field-label">{t('dialog.save.saveAs')}</legend>
        {choices.map((c) => (
          <label key={c.id} className="qe-choice">
            <input
              type="radio"
              name="save-format"
              checked={format === c.id}
              disabled={c.disabled ?? false}
              onChange={() => {
                setFormat(c.id);
              }}
            />
            <span>{c.label}</span>
            <small>{c.help}</small>
          </label>
        ))}
      </fieldset>
    </ShellDialog>
  );
}

function DownloadDialog() {
  const { t } = useTranslation();
  const { env, controller } = useShell();
  const doc = useShellState((s) => activeDoc(s));
  const close = useClose();
  const [name, setName] = useState(doc ? controller.suggestedName(doc) : '');
  const [dontExplain, setDontExplain] = useState(true);
  const buttons: DialogButton[] = [
    {
      id: 'download',
      label: t('dialog.download.download'),
      role: 'default',
      onPress: () => {
        if (dontExplain) flags.set(FLAG_SKIP_DOWNLOAD_EXPLAIN, true);
        if (doc)
          void controller
            .performSaveAs(doc.id, name.trim() || controller.suggestedName(doc), 'zip')
            .then(() => {
              controller.focusDocument();
            });
      },
    },
    { id: 'cancel', label: t('common.cancel'), role: 'cancel' },
  ];
  return (
    <ShellDialog
      isOpen
      title={t('dialog.download.title')}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="download"
    >
      <p>{t('dialog.download.intro')}</p>
      <ul className="qe-bullets">
        <li>{t('dialog.download.point1')}</li>
        <li>{t('dialog.download.point2')}</li>
      </ul>
      <label className="qe-field">
        <span className="qe-field-label">{t('dialog.download.fileName')}</span>
        <input
          type="text"
          className="qe-input"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
          }}
        />
        <small className="qe-dialog-note">
          {t('dialog.download.example', { name: downloadName(name || '…', new Date()) })}
        </small>
      </label>
      <label className="qe-choice">
        <input
          type="checkbox"
          checked={dontExplain}
          onChange={(e) => {
            setDontExplain(e.target.checked);
          }}
        />
        <span>{t('dialog.download.dontExplain')}</span>
      </label>
    </ShellDialog>
  );
}

function CloseDialog({ docId }: { docId: string }) {
  const { t } = useTranslation();
  const { env, controller } = useShell();
  const doc = useShellState((s) => s.docs.find((d) => d.id === docId));
  const close = useClose();
  if (!doc) return null;
  const title = controller.itemNameOf(doc.id) ?? (doc.attrs.title || t('doc.untitledItem'));
  const inPlace = env.canSaveInPlace;
  const buttons: DialogButton[] = inPlace
    ? [
        {
          id: 'save',
          label: t('dialog.closeConfirm.save'),
          role: 'default',
          onPress: () => {
            void controller.runSave(docId).then((ok) => {
              if (ok) void controller.closeNow(docId);
            });
          },
        },
        {
          id: 'dont-save',
          label: t('dialog.closeConfirm.dontSave'),
          role: 'destructive',
          onPress: () => {
            void controller.closeNow(docId);
          },
        },
        { id: 'cancel', label: t('dialog.closeConfirm.cancel'), role: 'cancel' },
      ]
    : [
        {
          id: 'download',
          label: t('dialog.closeBrowser.download'),
          role: 'default',
          onPress: () => {
            void controller.runSave(docId).then((ok) => {
              if (ok) void controller.closeNow(docId);
            });
          },
        },
        {
          id: 'close',
          label: t('dialog.closeBrowser.close'),
          role: 'destructive',
          onPress: () => {
            void controller.closeNow(docId, { keepRecovery: true });
          },
        },
        { id: 'cancel', label: t('dialog.closeBrowser.cancel'), role: 'cancel' },
      ];
  return (
    <ShellDialog
      isOpen
      title={inPlace ? t('dialog.closeConfirm.title') : t('dialog.closeBrowser.title')}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        close();
        controller.focusDocument();
      }}
      dialogId="close"
    >
      <p>
        {inPlace
          ? t('dialog.closeConfirm.text', { title })
          : t('dialog.closeBrowser.text', { count: doc.changes })}
      </p>
    </ShellDialog>
  );
}

/**
 * Closing the window or leaving the app with work that is not saved (the X of the window, File > Exit, Ctrl+Q):
 * Save / Don't save / Cancel for the whole window, as Word asks.
 */
function CloseWindowDialog() {
  const { t } = useTranslation();
  const { env, controller } = useShell();
  // A few names tell the windows apart; the rest is counted.
  const names = controller.unsavedNames();
  const shown = names.slice(0, 3);
  const more = names.length - shown.length;
  const buttons: DialogButton[] = [
    {
      id: 'save',
      label: t('dialog.closeConfirm.save'),
      role: 'default',
      onPress: () => {
        void controller.answerWindowClose('save');
      },
    },
    {
      id: 'dont-save',
      label: t('dialog.closeConfirm.dontSave'),
      role: 'destructive',
      onPress: () => {
        void controller.answerWindowClose('dont-save');
      },
    },
    { id: 'cancel', label: t('dialog.closeConfirm.cancel'), role: 'cancel' },
  ];
  return (
    <ShellDialog
      isOpen
      title={t('dialog.closeConfirm.title')}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        void controller.answerWindowClose('cancel');
      }}
      dialogId="close-window"
    >
      {names.length === 1 ? (
        <p>{t('dialog.closeConfirm.text', { title: names[0] })}</p>
      ) : (
        <>
          <p>{t('dialog.closeConfirm.windowText')}</p>
          <ul>
            {shown.map((name, i) => (
              <li key={i}>{name}</li>
            ))}
            {more > 0 && <li>{t('dialog.closeConfirm.andMore', { count: more })}</li>}
          </ul>
        </>
      )}
    </ShellDialog>
  );
}

/** File > Close package with changes that are not saved: Save / Don't save / Cancel, for the whole package. */
function ClosePackageDialog() {
  const { t } = useTranslation();
  const { env, controller } = useShell();
  const close = useClose();
  const info = controller.packageToClose();
  const inPlace = env.canSaveInPlace;
  const closeAll = (keepRecovery: boolean) => {
    close();
    void controller.closePackageNow(keepRecovery ? { keepRecovery: true } : {});
  };
  const saveThenClose = () => {
    if (info.docId === null) return;
    void controller.runSave(info.docId).then((ok) => {
      if (ok) closeAll(false);
    });
  };
  const buttons: DialogButton[] = inPlace
    ? [
        {
          id: 'save',
          label: t('dialog.closeConfirm.save'),
          role: 'default',
          onPress: saveThenClose,
        },
        {
          id: 'dont-save',
          label: t('dialog.closeConfirm.dontSave'),
          role: 'destructive',
          onPress: () => {
            closeAll(false);
          },
        },
        { id: 'cancel', label: t('dialog.closeConfirm.cancel'), role: 'cancel' },
      ]
    : [
        {
          id: 'download',
          label: t('dialog.closeBrowser.download'),
          role: 'default',
          onPress: saveThenClose,
        },
        {
          id: 'close',
          label: t('dialog.closeBrowser.close'),
          role: 'destructive',
          onPress: () => {
            closeAll(true);
          },
        },
        { id: 'cancel', label: t('dialog.closeBrowser.cancel'), role: 'cancel' },
      ];
  return (
    <ShellDialog
      isOpen
      title={inPlace ? t('dialog.closeConfirm.title') : t('dialog.closeBrowser.title')}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        close();
        controller.focusDocument();
      }}
      dialogId="close-package"
    >
      <p>
        {inPlace
          ? t('dialog.closePackage.text', { name: info.name })
          : t('dialog.closeBrowser.text', { count: info.changes })}
      </p>
    </ShellDialog>
  );
}

function XmlCloseDialog({ docId }: { docId: string }) {
  const { env, controller } = useShell();
  const close = useClose();
  const doc = useShellState((s) => s.docs.find((d) => d.id === docId));
  if (!doc) return null;
  const buttons: DialogButton[] = [
    {
      id: 'apply',
      label: editorT('xmlEdit.apply'),
      role: 'default',
      onPress: () => {
        const outcome = applyXmlDraft(controller.page, docId);
        if (outcome === 'blocked') {
          // The draft has errors: back to the XML view to fix them, nothing is closed.
          controller.announce(editorT('xmlEdit.closeBlocked'));
          controller.setView('xml');
          return;
        }
        controller.requestClose(docId);
      },
    },
    {
      id: 'discard',
      label: editorT('xmlEdit.discard'),
      role: 'destructive',
      onPress: () => {
        discardXmlDraft(docId);
        controller.requestClose(docId);
      },
    },
    { id: 'cancel', label: editorT('xmlEdit.cancel'), role: 'cancel' },
  ];
  return (
    <ShellDialog
      isOpen
      title={editorT('xmlEdit.closeTitle')}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        close();
        controller.focusDocument();
      }}
      dialogId="xml-close"
    >
      <p>
        {editorT('xmlEdit.closeText', {
          title: quoted(editorT, doc.attrs.title || editorT('doc.untitledItem')),
        })}
      </p>
    </ShellDialog>
  );
}

function ShortcutsDialog() {
  const { t } = useTranslation();
  const { env } = useShell();
  const close = useClose();
  const { keymap, bindings } = useShellServices();
  const rows = keymap
    .filter((entry) => bindings.has(entry.id))
    .map((entry) => ({
      id: entry.id,
      label: t(entry.i18n),
      shortcut: bindings.get(entry.id)?.label ?? '',
    }));
  const buttons: DialogButton[] = [{ id: 'close', label: t('common.close'), role: 'default' }];
  return (
    <ShellDialog
      isOpen
      title={t('dialog.shortcuts.title')}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="shortcuts"
    >
      {/* The list scrolls, not the dialog, and it has the focus first: the dialog opens at the top. */}
      <div
        className="qe-shortcuts-list"
        role="region"
        aria-label={t('dialog.shortcuts.title')}
        tabIndex={0}
        data-autofocus
      >
        <table className="qe-shortcuts">
          <thead>
            <tr>
              <th scope="col">{t('dialog.shortcuts.command')}</th>
              <th scope="col">{t('dialog.shortcuts.shortcut')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">{row.label}</th>
                <td>
                  {/* Keys are written from left to right in every language. */}
                  <bdi dir="ltr">{row.shortcut}</bdi>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ShellDialog>
  );
}

function AboutDialog() {
  const { t } = useTranslation();
  const { env } = useShell();
  const close = useClose();
  const buttons: DialogButton[] = [{ id: 'close', label: t('common.close'), role: 'default' }];
  return (
    <ShellDialog
      isOpen
      title={t('dialog.about.title')}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="about"
    >
      <p>{t('dialog.about.text')}</p>
      <p data-about-player>{t('dialog.about.player')}</p>
    </ShellDialog>
  );
}

const SIZES = [1, 1.25, 1.5, 1.75, 2] as const;

/** Lower case and without accents, so that "francais" finds "Français". */
const plain = (text: string): string =>
  text.normalize('NFD').replaceAll(/\p{M}/gu, '').toLowerCase();

/** The language of the app: a list to search by the own, the English or the local name. */
function LanguageField() {
  const { t, i18n } = useTranslation();
  const [choice, setChoice] = useState(languageChoice);
  const [query, setQuery] = useState('');
  // What a language is called here, next to its own name: in the language of the app.
  const named = APP_LANGUAGES.map((l) => ({
    ...l,
    here: i18n.language.startsWith('en') ? l.english : languageTagName(l.code, i18n.language),
  }));
  const found = named.filter((l) =>
    plain(`${l.name} ${l.english} ${l.here}`).includes(plain(query)),
  );
  return (
    <div className="qe-field">
      <label className="qe-field-label" htmlFor="qe-language">
        {t('settings.language')}
      </label>
      <input
        type="search"
        className="qe-input"
        aria-label={t('settings.languageSearch')}
        placeholder={t('settings.languageSearch')}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
        }}
      />
      <select
        id="qe-language"
        className="qe-input"
        size={6}
        data-control-id="settings.language"
        value={choice}
        onChange={(e) => {
          setLanguageChoice(e.target.value);
          setChoice(e.target.value);
        }}
      >
        {query === '' ? <option value="system">{t('settings.languageSystem')}</option> : null}
        {found.map((l) => (
          <option key={l.code} value={l.code} lang={l.code}>
            {l.name === l.here ? l.name : `${l.name} — ${l.here}`}
          </option>
        ))}
      </select>
      <small className="qe-dialog-note" role="status">
        {found.length === 0 ? t('settings.languageNone') : t('settings.languageNote')}
      </small>
    </div>
  );
}

function SettingsDialog() {
  const { t } = useTranslation();
  const { env, controller, store } = useShell();
  const scale = useShellState((s) => s.interfaceScale);
  const theme = useShellState((s) => s.theme);
  const close = useClose();
  const buttons: DialogButton[] = [{ id: 'close', label: t('settings.close'), role: 'default' }];
  return (
    <ShellDialog
      isOpen
      title={t('settings.title')}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="settings"
    >
      <label className="qe-field">
        <span className="qe-field-label">{t('settings.interfaceSize')}</span>
        <select
          className="qe-input"
          data-autofocus
          data-control-id="settings.interfaceSize"
          value={String(scale)}
          onChange={(e) => {
            controller.setInterfaceScale(Number(e.target.value));
          }}
        >
          {SIZES.map((size) => (
            <option key={size} value={String(size)}>{`${String(size * 100)}%`}</option>
          ))}
        </select>
        <small className="qe-dialog-note">{t('settings.interfaceSizeHelp')}</small>
      </label>
      <label className="qe-field">
        <span className="qe-field-label">{t('settings.theme')}</span>
        <select
          className="qe-input"
          data-control-id="settings.theme"
          value={theme}
          onChange={(e) => {
            store.getState().set({ theme: e.target.value as 'system' | 'light' | 'dark' });
          }}
        >
          <option value="system">{t('menu.view.themeMenu.system')}</option>
          <option value="light">{t('menu.view.themeMenu.light')}</option>
          <option value="dark">{t('menu.view.themeMenu.dark')}</option>
        </select>
      </label>
      <LanguageField />
    </ShellDialog>
  );
}
