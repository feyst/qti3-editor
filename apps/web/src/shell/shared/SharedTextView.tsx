import {
  createPageEditor,
  flowItem,
  sharedText,
  type DialogRequest,
  type PageEditor,
} from '@qti3-editor/editor';
import { PlaneDialogs } from '../format/PlaneDialogs';
import { cp } from '@qti3-editor/qti-model';
import { closeHistory } from '@tiptap/pm/history';
import type { EditorState } from '@tiptap/pm/state';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { CatalogDialog } from '../lazyViews';
import { useShell, useShellState } from '../context';
import type { ShellController } from '../controller';
import { editorT } from '../editorTexts';
import { flowPlane } from '../flowPlane';
import { ObjectMenu } from '../ObjectMenu';
import { stimulusCatalogHost } from '../a11y/stimulusCatalogHost';
import { notInIncludedFiles, notInPlanes } from '../planeMenu';
import { focusSoon } from '../focus';
import { FormulaForm, ImageForm, type DialogTarget } from '../PageDialogs';
import type { Doc } from '../store';
import { filesSince, followTransaction, snapshotFiles, type FilesPatch } from '../undoJournal';
import { pendingWrites } from './pendingWrites';
import { flowFileOf, writeFlowFile } from './flowFile';
import { sharedReload } from './sharedReload';
import { addStimulusMedia, withManifest } from './stimulusMedia';
import { sheetChangeKey } from './state';
import { st } from './texts';
import { useLivePackage } from '../package/usePackageEdit';

const openPackage = (controller: ShellController): cp.QtiPackage | null => {
  const data = controller.packageData();
  return data ? (cp.openPackageData(data).opened?.package ?? null) : null;
};

/**
 * The page of a shared text as it was when its tab was left (ADR 0062 G7): its text, selection and
 * undo history, with the bytes of the file it had written then. Coming back to the tab, the page
 * goes on from there, so Ctrl+Z still takes back what was typed before. When the file changed in
 * the meantime (in the head of a question, by Ctrl+Z on the sheet), the page starts from the file.
 */
const kept = new Map<string, { state: EditorState; bytes: Uint8Array | undefined }>();
const fileBytes = (controller: ShellController, path: string): Uint8Array | undefined =>
  controller.packageData()?.files.find((f) => f.path === path)?.bytes;
const sameBytes = (a: Uint8Array | undefined, b: Uint8Array | undefined): boolean =>
  a === b ||
  (a !== undefined && b !== undefined && a.length === b.length && a.every((x, i) => x === b[i]));

/** "q1, q2": the file names of the items. */
const names = (paths: readonly string[]): string =>
  paths.map((p) => (p.split('/').pop() ?? p).replace(/\.xml$/, '')).join(', ');

/**
 * A shared text opened from the tree (ux P1-2): its own page, without the parts of an item (no
 * questions, no scoring, no tools for students, no margin). The page edits the children of
 * `qti-stimulus-body` (info§4.3; `use` stimulus allows what `StimulusBodyDType` allows, ADR 0050
 * §7) and is the open flow plane, so Insert, Format and Ctrl+Z go to it. Each change is written
 * into the stimulus file of the open package under one change key per opening; Properties shows
 * the shared text (ADR 0057).
 */
export function SharedTextView({ doc }: { doc: Doc }) {
  const { controller, store } = useShell();
  const hostRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<PageEditor | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const [dialog, setDialog] = useState<DialogRequest | null>(null);
  /** A picture file put in the package by the open dialog, waiting for its step (ADR 0062 G8). */
  const media = useRef<FilesPatch | null>(null);
  const helpId = useId();
  const path = doc.id;
  // Re-read when the package changes (a new title in Properties, a new user): every change of
  // its files gives a new summary.
  const summary = useShellState((s) => s.pkg);
  // The users as they read now: an item that includes the file and is not saved yet counts too
  // (walkthrough 2026-12-25c, M2).
  const live = useLivePackage();
  const info = useMemo(() => {
    const pkg = summary ? openPackage(controller) : null;
    const file = pkg ? flowFileOf(pkg, path) : null;
    if (!pkg || !file) return null;
    const { kind, title, lang } = file;
    return { kind, title, lang, users: cp.usedBy(live?.pkg ?? pkg, path).items };
  }, [controller, path, summary, live]);
  const readable = info !== null;
  // The file changed under the tab by a step of the package: read the page from it again.
  const reload = sharedReload.use(doc.id);
  const seenReload = useRef(reload);

  useEffect(() => {
    const mount = hostRef.current;
    const pkg = openPackage(controller);
    const file = pkg ? flowFileOf(pkg, path) : null;
    if (!mount || !pkg || !file) return undefined;
    const lang = file.lang || 'en';
    const key = sheetChangeKey(`text-${path}`);
    let dropPending: () => void = () => undefined;
    const writeBack = () => {
      window.clearTimeout(timer.current);
      timer.current = undefined;
      dropPending();
      const editor = editorRef.current;
      const now = openPackage(controller);
      const manifest = controller
        .packageData()
        ?.files.find((f) => f.path === sharedText.MANIFEST)?.bytes;
      if (!editor || !now || !writeFlowFile(now, path, editor.currentFlow())) return;
      controller.setPackageFiles(withManifest(now, path, manifest), path, key);
      written = fileBytes(controller, path);
    };
    // Read again for a step of the package: the focus stays where it was (the bar of Find).
    const reread = seenReload.current !== reload;
    seenReload.current = reload;
    const before = kept.get(doc.id);
    kept.delete(doc.id);
    // The bytes this page last wrote; the file may change under it (a step of the package).
    let written = fileBytes(controller, path);
    const resume =
      before && sameBytes(before.bytes, fileBytes(controller, path)) ? before.state : null;
    // A new history: the files tied to steps of the old one stay as they are (ADR 0062 §2c).
    if (!resume) controller.undoJournal.forget(doc.id);
    const flow = flowItem(file.nodes, lang);
    const editor = createPageEditor(mount, {
      item: flow,
      catalogItem: () => stimulusCatalogHost(controller, path)?.item() ?? flow,
      ...(resume ? { state: resume } : {}),
      t: editorT,
      itemLanguage: lang,
      callbacks: {
        announce: (text) => {
          controller.announce(text);
        },
        status: (text) => {
          controller.announce(text);
        },
        onChange: (_doc, tr) => {
          // ---- ADR 0062 §2c ---- a picture file follows the undo and redo of its step
          followTransaction(controller.undoJournal, doc.id, tr);
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(writeBack, 300);
          dropPending();
          dropPending = pendingWrites.add(writeBack);
        },
        // Properties and its Accessibility tab follow the selection in the text.
        onSelection: (info) => {
          store.getState().update(doc.id, (d) => {
            d.page.selection = info;
          });
        },
        onPasteReport: () => undefined,
        requestDialog: (request) => {
          if (request.kind === 'catalog') {
            store.getState().update(doc.id, (d) => {
              d.page.dialog = request;
            });
          } else setDialog(request);
        },
        requestBlockMenu: (info, anchor) => {
          const made = editorRef.current;
          if (made)
            controller.page.menu.open({
              docId: doc.id,
              info,
              anchor,
              editor: made,
              hidden: file.kind === 'stimulus' ? notInPlanes : notInIncludedFiles,
            });
        },
        requestLeave: () => undefined,
      },
      label: st('view.label'),
      describedBy: helpId,
      use: 'stimulus',
    });
    editorRef.current = editor;
    const off = flowPlane.register({
      editor,
      openDialog: (request) => {
        setDialog(request);
      },
    });
    if (!reread) {
      controller.announce(
        st(file.kind === 'fragment' ? 'view.openedFile' : 'view.opened', { title: file.title }),
      );
      focusSoon(() => editor.view.dom);
    }
    return () => {
      off();
      if (timer.current !== undefined) writeBack();
      // The tab may come back: keep its page with what the file is now (G7).
      if (store.getState().docs.some((d) => d.id === doc.id))
        kept.set(doc.id, { state: editor.view.state, bytes: written });
      editor.destroy();
      if (editorRef.current === editor) editorRef.current = null;
    };
    // One editor per opening of this shared text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, readable, reload]);

  if (!info)
    return (
      <div className="qe-pageview" data-shared-text-view>
        <p className="qe-empty">{st('view.unreadable', { path })}</p>
      </div>
    );

  const target: DialogTarget = {
    run: (cmd, args) => {
      const editor = editorRef.current;
      if (!editor) return null;
      // The picture's file belongs to the step that put the picture in (ADR 0062 G8): Ctrl+Z in
      // this tab, also after leaving it and coming back, takes the file out of the package again.
      const patch = media.current;
      media.current = null;
      if (!patch) return editor.run(cmd, args);
      const markId = controller.undoJournal.newId();
      const result = editor.run(cmd, args, { markId });
      if (result.ok) controller.undoJournal.record(doc.id, markId, patch);
      return result;
    },
    close: () => {
      setDialog(null);
      editorRef.current?.focus();
    },
    addMedia: async (file) => {
      const then = snapshotFiles(controller.packageData()?.files);
      const href = await addStimulusMedia(
        controller,
        path,
        path,
        sheetChangeKey(`media-${path}`),
        file,
      );
      media.current = filesSince(then, snapshotFiles(controller.packageData()?.files));
      // The picture is a step of its own, not part of what was typed just before.
      const view = editorRef.current?.view;
      if (view) view.dispatch(closeHistory(view.state.tr));
      return href;
    },
  };
  const heading = st(info.kind === 'fragment' ? 'view.headingFile' : 'view.heading', {
    title: info.title,
  });
  // An included file is not a shared text: it is included, not used next to the items (M2).
  const file = info.kind === 'fragment';
  const used =
    info.users.length === 0
      ? st(file ? 'view.includedByNone' : 'view.usedByNone')
      : st(file ? 'view.includedBy' : 'view.usedBy', {
          count: info.users.length,
          names: names(info.users),
        });

  return (
    <div className="qe-to-text" data-shared-text-view>
      <div className="qe-to-bar">
        <h2 className="qe-to-h">{heading}</h2>
      </div>
      <p className="qe-to-note" data-shared-text-used-by>
        {used}
      </p>
      <p id={helpId} className="qe-to-note">
        {st(file ? 'view.helpFile' : 'view.help')}
      </p>
      <div className="qe-pageview">
        <article className="qe-page" aria-label={heading} lang={info.lang || undefined}>
          <div ref={hostRef} className="qe-sheet-host" />
        </article>
      </div>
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
      <ObjectMenu doc={doc} />
      {/* Opened from Shift+F10 or the Accessibility tab. */}
      {doc.page.dialog?.kind === 'catalog' ? (
        <CatalogDialog doc={doc} request={doc.page.dialog} />
      ) : null}
    </div>
  );
}
