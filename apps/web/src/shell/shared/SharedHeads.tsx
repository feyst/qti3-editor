import {
  createPageEditor,
  flowItem,
  syncSelection,
  sharedText,
  type DialogRequest,
  type PageEditor,
} from '@qti3-editor/editor';
import { PlaneDialogs } from '../format/PlaneDialogs';
import { cp, type ItemDocument } from '@qti3-editor/qti-model';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { NodeSelection } from '@tiptap/pm/state';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import { modelMessage } from '../package/actions';
import { flowPlane } from '../flowPlane';
import { focusSoon } from '../focus';
import { itemToXml, tryParseItem } from '../itemModel';
import { FormulaForm, ImageForm, type DialogTarget } from '../PageDialogs';
import type { Doc } from '../store';
import { useHeadStore } from './headState';
import { pendingWrites } from './pendingWrites';
import { filesSince, snapshotFiles } from '../undoJournal';
import { addStimulusMedia, withManifest } from './stimulusMedia';
import { st } from './texts';
import './shared.css';

/** "q1, q2, q3": the file names of the questions, without folder and extension. */
const questionNames = (paths: readonly string[]): string =>
  paths.map((p) => (p.split('/').pop() ?? p).replace(/\.xml$/, '')).join(', ');

/** Where the question shows the shared text (impl§3.7.7, ADR 0040), as `sharedText.placeOf` says. */
function placeIn(item: ItemDocument | null, refIdentifier: string): sharedText.SharedTextPlace {
  return item ? sharedText.placeOf(item, refIdentifier) : 'player';
}

/** The open package with the question as the page has it now, or null. */
function packageNow(controller: ReturnType<typeof useShell>['controller'], docId: string) {
  const data = controller.packageData();
  if (!data?.files.some((f) => f.path === controller.pathOfDoc(docId))) return null;
  return cp.openPackageData(data).opened?.package ?? null;
}

/**
 * The shared texts of the open question, grey above its page like a header in Word (ADR 0050 step
 * 3, variant B). Enter or a double click steps in: the text becomes editable as a flow plane
 * without questions (`StimulusBodyDType`, info§5.137) and the question is inert. The first key in
 * a text that more questions use asks first (ADR 0050 beslispunt 1): change it in all of them, or
 * make a copy for this item only (`cp.copyStimulusForItem`). Changes go into the stimulus file of
 * the open package.
 */
export function SharedHeads({ doc }: { doc: Doc }) {
  const { controller } = useShell();
  const heads = useMemo(() => {
    const pkg = packageNow(controller, doc.id);
    const item = controller.page.currentItem(doc.id);
    return pkg && item ? sharedText.sharedTextsIn(pkg, controller.pathOfDoc(doc.id), item) : [];
    // `doc` changes with every edit of the question and every write into the package.
  }, [controller, doc]);
  // The focus back in the question (or anywhere else in the document): Properties follows the page.
  useEffect(() => {
    const onFocus = (e: FocusEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (!target || target.closest('[data-shared-heads]')) return;
      if (target.closest('#qe-doc-panel')) useHeadStore.getState().select(null);
    };
    document.addEventListener('focusin', onFocus);
    return () => {
      document.removeEventListener('focusin', onFocus);
    };
  }, []);
  if (heads.length === 0) return null;
  const item = controller.page.currentItem(doc.id);
  return (
    <div className="qe-shared-heads" data-shared-heads>
      {heads.map((head) => (
        <SharedHead
          key={head.refIdentifier}
          doc={doc}
          head={head}
          place={placeIn(item, head.refIdentifier)}
        />
      ))}
    </div>
  );
}

function SharedHead({
  doc,
  head,
  place,
}: {
  doc: Doc;
  head: sharedText.SharedTextHead;
  place: sharedText.SharedTextPlace;
}) {
  const { env, controller } = useShell();
  const editing = useHeadStore((s) =>
    s.editing?.docId === doc.id && s.editing.refIdentifier === head.refIdentifier
      ? s.editing
      : null,
  );
  const [warn, setWarn] = useState(false);
  // The formula and picture dialogs of the text (ADR 0050 step 3b, DialogTarget of ADR 0046 3c-2).
  const [dialog, setDialog] = useState<DialogRequest | null>(null);
  // The editor is made once; it calls the dialog of the latest render.
  const openDialogRef = useRef<(request: DialogRequest) => void>(() => undefined);
  const groupRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<PageEditor | null>(null);
  const editingRef = useRef(editing);
  useEffect(() => {
    editingRef.current = editing;
  });
  const timer = useRef<number | undefined>(undefined);
  const dropPending = useRef<() => void>(() => undefined);
  // The files of the package when the head was opened (ADR 0062 §2e).
  const since = useRef<ReadonlyMap<string, Uint8Array> | null>(null);
  const ids = useId();
  const count = head.usedBy.length;
  const label = head.missing
    ? st('head.missing', { title: head.title })
    : count > 1
      ? st('head.label', { title: head.title, count })
      : st('head.labelOne', { title: head.title });

  // The text as read; kept while editing, so writing it back does not rebuild the editor.
  const signature = JSON.stringify(head.body);
  const [shown, setShown] = useState({ signature, body: head.body });
  if (!editing && shown.signature !== signature) setShown({ signature, body: head.body });

  /** Writes the text into the stimulus file of the open package. */
  const writeBack = () => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    dropPending.current();
    const open = editingRef.current;
    const editor = editorRef.current;
    if (!open || !editor) return;
    const pkg = packageNow(controller, doc.id);
    const manifest = controller
      .packageData()
      ?.files.find((f) => f.path === sharedText.MANIFEST)?.bytes;
    if (!pkg || !sharedText.setSharedTextBody(pkg, open.path, editor.currentFlow())) return;
    controller.setPackageFiles(withManifest(pkg, open.path, manifest), doc.id, open.key);
  };

  useEffect(() => {
    const mount = hostRef.current;
    if (!mount || head.missing) return undefined;
    const lang = head.lang || doc.attrs['xml:lang'] || 'en';
    const editor = createPageEditor(mount, {
      item: flowItem([...shown.body], lang),
      t: editorT,
      itemLanguage: lang,
      callbacks: {
        announce: (text) => {
          controller.announce(text);
        },
        status: (text) => {
          controller.announce(text);
        },
        onChange: () => {
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(writeBack, 300);
          // Save right after typing flushes it (see pendingWrites).
          dropPending.current();
          dropPending.current = pendingWrites.add(writeBack);
        },
        onSelection: () => undefined,
        onPasteReport: () => undefined,
        requestDialog: (request) => {
          openDialogRef.current(request);
        },
        requestBlockMenu: () => undefined,
        requestLeave: () => undefined,
      },
      label: head.title,
      describedBy: `${ids}-help`,
      use: 'stimulus',
    });
    editor.view.setProps({ editable: () => editingRef.current !== null });
    editorRef.current = editor;
    return () => {
      if (timer.current !== undefined) writeBack();
      editor.destroy();
      if (editorRef.current === editor) editorRef.current = null;
    };
    // One editor per text as read (see `shown`).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown.signature, head.missing]);

  // Stepping in and out: editable, the flow plane, the focus.
  const editingKey = editing?.key ?? '';
  useEffect(() => {
    const editor = editorRef.current;
    if (!editingKey || !editor) return undefined;
    editor.view.setProps({ editable: () => true });
    const off = flowPlane.register({
      editor,
      openDialog: (request) => {
        openDialogRef.current(request);
      },
    });
    controller.announce(st('head.opened', { title: head.title }));
    focusSoon(() => editor.view.dom);
    // ADR 0062 §2e (G6): the text has its own undo while the head is open; closing it makes what
    // it wrote into the package one step of the question, so Ctrl+Z there puts the files back.
    since.current = snapshotFiles(controller.packageData()?.files);
    return () => {
      off();
      if (timer.current !== undefined) writeBack();
      const then = since.current;
      since.current = null;
      if (then)
        controller.recordFiles(
          doc.id,
          filesSince(then, snapshotFiles(controller.packageData()?.files)),
        );
      // The editor may be gone already (a new text was read in the same render).
      if (editorRef.current === editor) editor.view.setProps({ editable: () => false });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingKey]);

  const open = () => {
    if (head.missing || !head.path || editing) return;
    useHeadStore
      .getState()
      .open({ docId: doc.id, path: head.path, refIdentifier: head.refIdentifier });
  };
  const close = () => {
    writeBack();
    useHeadStore.getState().close();
    controller.announce(st('head.closed'));
    focusSoon(() => groupRef.current);
  };

  const needsWarning = (): boolean =>
    editing !== null && count > 1 && !useHeadStore.getState().confirmed.has(editing.path);
  /** A dialog changes the text too: the warning of a text used by more questions comes first. */
  function openDialog(request: DialogRequest): void {
    if (needsWarning()) setWarn(true);
    else setDialog(request);
  }
  useEffect(() => {
    openDialogRef.current = openDialog;
  });
  const target: DialogTarget = {
    run: (cmd, args) => editorRef.current?.run(cmd, args) ?? null,
    close: () => {
      setDialog(null);
      editorRef.current?.focus();
    },
    // A picture goes into the package next to the shared text, not next to the question.
    addMedia: (file) => {
      const open = editingRef.current;
      if (!open) return Promise.reject(new Error('not editing'));
      return addStimulusMedia(controller, open.path, doc.id, open.key, file);
    },
  };

  const isEdit = (e: KeyboardEvent): boolean => {
    if (e.altKey) return false;
    if (e.ctrlKey || e.metaKey) return ['v', 'x'].includes(e.key.toLowerCase());
    return e.key.length === 1 || ['Enter', 'Backspace', 'Delete'].includes(e.key);
  };
  const plainEscape = (e: KeyboardEvent): boolean =>
    e.key === 'Escape' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && !warn && !dialog;

  const onKeyDownCapture = (e: KeyboardEvent) => {
    if (!editing || warn) return;
    const view = editorRef.current?.view;
    if (!view?.dom.contains(e.target as Node)) return;
    syncSelection(view);
    if (needsWarning() && isEdit(e)) {
      e.preventDefault();
      e.stopPropagation();
      setWarn(true);
      return;
    }
    // Esc selects the block, as on a page; Esc on a selected block goes back to the question.
    const { selection } = view.state;
    if (plainEscape(e) && selection instanceof NodeSelection && selection.$from.depth === 0) {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.defaultPrevented) return;
    if (!editing) {
      if (e.key === 'Enter' && e.target === groupRef.current) {
        e.preventDefault();
        open();
      }
      return;
    }
    if (plainEscape(e)) {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };
  const guardInput = (e: { preventDefault: () => void }) => {
    if (needsWarning()) {
      e.preventDefault();
      if (editorRef.current) syncSelection(editorRef.current.view);
      setWarn(true);
    }
  };

  const makeCopy = () => {
    const open = editingRef.current;
    const pkg = packageNow(controller, doc.id);
    const item = controller.page.currentItem(doc.id);
    if (!open || !pkg || !item) return;
    pkg.files.set(controller.pathOfDoc(doc.id), cp.textToBytes(itemToXml(item)));
    const before = new Map(pkg.files);
    const result = cp.copyStimulusForItem(pkg, controller.pathOfDoc(doc.id), head.refIdentifier);
    const next = tryParseItem(
      cp.bytesToText(pkg.files.get(controller.pathOfDoc(doc.id)) ?? new Uint8Array()),
    );
    if (!result.ok || !result.stimulusPath || !next) {
      const m = result.messages.find((x) => x.severity === 'error');
      const reason = m ? modelMessage(m) : '';
      controller.announce(st('head.copyFailed', { reason }));
      return;
    }
    // The text typed so far goes into the copy, not into the original.
    const editor = editorRef.current;
    if (editor) sharedText.setSharedTextBody(pkg, result.stimulusPath, editor.currentFlow());
    const files = new Map<string, Uint8Array | null>();
    for (const [path, bytes] of pkg.files)
      if (path !== controller.pathOfDoc(doc.id) && before.get(path) !== bytes)
        files.set(path, bytes);
    const manifest = cp
      .toPackageData(pkg, { finalize: false })
      .data.files.find((f) => f.path === sharedText.MANIFEST)?.bytes;
    if (manifest) files.set(sharedText.MANIFEST, manifest);
    // What the head wrote into the original so far is a step of its own; then the copy is one step
    // of the question (G6): the item and the files of the copy go back together.
    const then = snapshotFiles(controller.packageData()?.files);
    if (since.current) controller.recordFiles(doc.id, filesSince(since.current, then));
    const markId = controller.undoJournal.newId();
    controller.page.editItem(doc.id, () => next, open.key, { markId });
    controller.setPackageFiles(files, doc.id, open.key);
    controller.recordFiles(
      doc.id,
      filesSince(then, snapshotFiles(controller.packageData()?.files)),
      markId,
    );
    // What was typed before the copy belongs to the original (written already); from here on the
    // head writes into the copy.
    since.current = snapshotFiles(controller.packageData()?.files);
    window.clearTimeout(timer.current);
    timer.current = undefined;
    useHeadStore.setState({ editing: { ...open, path: result.stimulusPath } });
    controller.announce(st('head.copied', { path: result.stimulusPath }));
  };

  const closeWarn = () => {
    setWarn(false);
    editorRef.current?.focus();
  };
  const warnButtons: DialogButton[] = [
    {
      id: 'all',
      label: st('head.warnAll', { count }),
      role: 'default',
      onPress: () => {
        if (editing) useHeadStore.getState().confirm(editing.path);
      },
    },
    { id: 'copy', label: st('head.warnCopy'), role: 'normal', onPress: makeCopy },
    { id: 'cancel', label: st('dialog.cancel'), role: 'cancel' },
  ];

  const placeText = st(`head.place.${place}`);
  return (
    <section
      ref={groupRef}
      className="qe-shared-head"
      data-shared-head={head.refIdentifier}
      data-missing={head.missing || undefined}
      data-editing={editing ? true : undefined}
      tabIndex={editing ? -1 : 0}
      aria-label={label}
      aria-describedby={`${ids}-hint`}
      onKeyDownCapture={onKeyDownCapture}
      onKeyDown={onKeyDown}
      onPasteCapture={guardInput}
      onCutCapture={guardInput}
      onDropCapture={guardInput}
      onDoubleClick={open}
      onFocus={(e) => {
        if (e.target === groupRef.current)
          useHeadStore.getState().select({ docId: doc.id, refIdentifier: head.refIdentifier });
      }}
    >
      <p className="qe-shared-head-label" aria-hidden="true">
        {label}
      </p>
      {editing ? (
        <div className="qe-shared-head-bar">
          <span>
            {st('head.editing', { title: head.title, questions: questionNames(head.usedBy) })}
          </span>
          <button type="button" className="qe-btn" aria-keyshortcuts="Escape" onClick={close}>
            {st('head.back')}
          </button>
        </div>
      ) : null}
      <p id={`${ids}-hint`} className="qe-shared-head-hint">
        {head.missing
          ? st('head.missingHint')
          : `${placeText} ${editing ? '' : st('head.hint')}`.trim()}
      </p>
      <p id={`${ids}-help`} className="qe-sr">
        {st('head.help')}
      </p>
      {head.missing ? null : <div ref={hostRef} className="qe-shared-head-text" />}
      {dialog?.kind === 'formula' ? <FormulaForm target={target} request={dialog} /> : null}
      {dialog?.kind === 'image' ? <ImageForm target={target} request={dialog} /> : null}
      <PlaneDialogs
        request={dialog}
        editor={() => editorRef.current}
        close={() => {
          setDialog(null);
          editorRef.current?.focus();
        }}
      />
      {warn ? (
        <ShellDialog
          isOpen
          title={st('head.warnTitle')}
          os={env.os}
          buttons={warnButtons}
          onClose={closeWarn}
          dialogId="shared-head-warn"
        >
          <p>{st('head.warnBody', { count, questions: questionNames(head.usedBy) })}</p>
        </ShellDialog>
      ) : null}
    </section>
  );
}
