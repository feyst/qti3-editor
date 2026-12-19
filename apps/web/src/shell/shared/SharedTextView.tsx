import {
  createPageEditor,
  flowItem,
  sharedText,
  type DialogRequest,
  type PageEditor,
} from '@qti3-editor/editor';
import { cp } from '@qti3-editor/qti-model';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useShell, useShellState } from '../context';
import type { ShellController } from '../controller';
import { editorT } from '../editorTexts';
import { flowPlane } from '../flowPlane';
import { focusSoon } from '../focus';
import { FormulaForm, ImageForm, type DialogTarget } from '../PageDialogs';
import type { Doc } from '../store';
import { pendingWrites } from './pendingWrites';
import { addStimulusMedia, withManifest } from './stimulusMedia';
import { sheetChangeKey } from './state';
import { st } from './texts';

const openPackage = (controller: ShellController): cp.QtiPackage | null => {
  const data = controller.packageData();
  return data ? (cp.openPackageData(data).opened?.package ?? null) : null;
};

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
  const helpId = useId();
  const path = doc.id;
  // Re-read when the package changes (a new title in Properties, a new user): every change of
  // its files gives a new summary.
  const summary = useShellState((s) => s.pkg);
  const info = useMemo(() => {
    const pkg = summary ? openPackage(controller) : null;
    const root = pkg ? sharedText.stimulusElement(pkg, path) : null;
    if (!pkg || !root) return null;
    return {
      title: root.attributes['title'] ?? path,
      lang: root.attributes['xml:lang'] ?? '',
      users: cp.usedBy(pkg, path).items,
    };
  }, [controller, path, summary]);
  const readable = info !== null;

  useEffect(() => {
    const mount = hostRef.current;
    const pkg = openPackage(controller);
    const root = pkg ? sharedText.stimulusElement(pkg, path) : null;
    if (!mount || !pkg || !root) return undefined;
    const body = sharedText.stimulusBodyElement(pkg, path);
    const lang = root.attributes['xml:lang'] || 'en';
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
      if (!editor || !now || !sharedText.setSharedTextBody(now, path, editor.currentFlow())) return;
      controller.setPackageFiles(withManifest(now, path, manifest), path, key);
    };
    const editor = createPageEditor(mount, {
      item: flowItem([...(body?.children ?? [])], lang),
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
          setDialog(request);
        },
        requestBlockMenu: () => undefined,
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
    controller.announce(st('view.opened', { title: root.attributes['title'] ?? path }));
    focusSoon(() => editor.view.dom);
    return () => {
      off();
      if (timer.current !== undefined) writeBack();
      editor.destroy();
      if (editorRef.current === editor) editorRef.current = null;
    };
    // One editor per opening of this shared text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, readable]);

  if (!info)
    return (
      <div className="qe-pageview" data-shared-text-view>
        <p className="qe-empty">{st('view.unreadable', { path })}</p>
      </div>
    );

  const target: DialogTarget = {
    run: (cmd, args) => editorRef.current?.run(cmd, args) ?? null,
    close: () => {
      setDialog(null);
      editorRef.current?.focus();
    },
    addMedia: (file) =>
      addStimulusMedia(controller, path, path, sheetChangeKey(`media-${path}`), file),
  };
  const heading = st('view.heading', { title: info.title });
  const used =
    info.users.length === 0
      ? st('view.usedByNone')
      : st('view.usedBy', { count: info.users.length, names: names(info.users) });

  return (
    <div className="qe-to-text" data-shared-text-view>
      <div className="qe-to-bar">
        <h2 className="qe-to-h">{heading}</h2>
      </div>
      <p className="qe-to-note" data-shared-text-used-by>
        {used}
      </p>
      <p id={helpId} className="qe-to-note">
        {st('view.help')}
      </p>
      <div className="qe-pageview">
        <article className="qe-page" aria-label={heading} lang={info.lang || undefined}>
          <div ref={hostRef} className="qe-sheet-host" />
        </article>
      </div>
      {dialog?.kind === 'formula' ? <FormulaForm target={target} request={dialog} /> : null}
      {dialog?.kind === 'image' ? <ImageForm target={target} request={dialog} /> : null}
    </div>
  );
}
