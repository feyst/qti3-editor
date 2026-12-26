import {
  catalogBlockAt,
  catalogWordTarget,
  createPageEditor,
  flowItem,
  modalFeedback,
  writeItem,
  type CatalogTarget,
  type DialogRequest,
  type PageEditor,
} from '@qti3-editor/editor';
import { PlaneDialogs } from '../format/PlaneDialogs';
import {
  getAttribute,
  isElement,
  type ItemDocument,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { redoDepth, undoDepth } from '@tiptap/pm/history';
import { TextSelection } from '@tiptap/pm/state';
import { useEffect, useId, useRef, useState } from 'react';
import type { CatalogHost } from '../a11y/catalogActions';
import { CatalogDialog } from '../lazyViews';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import { flowPlane } from '../flowPlane';
import { notInPlanes } from '../planeMenu';
import { FormulaForm, ImageForm, type DialogTarget } from '../PageDialogs';
import { pendingWrites } from '../shared/pendingWrites';
import { popupCards } from './popupCards';
import type { Doc } from '../store';
import { PrintedDialog } from '../test/TextPlane';
import { followTransaction } from '../undoJournal';
import { useMediaStep } from '../useMediaStep';

type CatalogRequest = Extract<DialogRequest, { kind: 'catalog' }>;

const bodyOf = (modal: XmlElement | undefined): XmlNode[] => {
  const body = modal?.children.find(
    (c): c is XmlElement => isElement(c) && c.name === 'qti-content-body',
  );
  return body ? [...body.children] : [];
};

/**
 * The text of one pop-up (info§5.93 `qti-content-body`): the same page and the same rules as the
 * text of a feedback block, without questions (`use` modalFeedback). While the author is in it, it
 * is the open flow plane, so Insert, Format and Undo go to it. It is written into the item when the
 * focus leaves it, and before a save.
 */
export function ModalText({
  doc,
  modal,
  index,
  label,
}: {
  doc: Doc;
  modal: XmlElement;
  index: number;
  label: string;
}) {
  const { env, controller } = useShell();
  const box = useRef<HTMLDivElement>(null);
  const editorRef = useRef<PageEditor | null>(null);
  const [dialog, setDialog] = useState<DialogRequest | null>(null);
  /** Counts the times the text changed elsewhere (Undo on the page): the page starts again. */
  const [generation, setGeneration] = useState(0);
  /** The text as this page last read or wrote it. */
  const seen = useRef('');
  const helpId = useId();
  const step = useMediaStep(
    doc,
    (cmd, args, markId) =>
      editorRef.current?.run(cmd, args, markId === undefined ? {} : { markId }) ?? null,
  );
  const now = JSON.stringify(bodyOf(modal));

  /**
   * The catalog of a pop-up is that of the item (info§5.29). The text of the pop-up and the card are
   * written together, as one step of the item, so Ctrl+Z on the page takes both back.
   */
  const withText = (item: ItemDocument): ItemDocument | null => {
    const editor = editorRef.current;
    const pm = controller.page.editor(doc.id)?.view.state.doc;
    if (!editor || !pm) return null;
    const nodes = editor.currentFlow();
    return writeItem(
      modalFeedback.changeModal(item, index, (m) => modalFeedback.withModalBody(m, nodes)),
      pm,
    );
  };
  /** The alternatives dialog of a paragraph; its host is made when the button is pressed. */
  const [catalog, setCatalog] = useState<{ request: CatalogRequest; host: CatalogHost } | null>(
    null,
  );
  /** Where the cursor was: a page that starts again puts it back there. */
  const cursor = useRef<number | null>(null);
  const catalogHost = (): CatalogHost => {
    return {
      // The page starts again after a change: always the one that is there now.
      get editor() {
        return editorRef.current as PageEditor;
      },
      item: () => {
        const item = controller.page.currentItem(doc.id) as ItemDocument;
        return withText(item) ?? item;
      },
      edit: (change, key) => {
        const done = controller.page.editItem(
          doc.id,
          (item) => {
            const next = withText(item);
            return next ? change(next) : null;
          },
          key,
        );
        // The page of the pop-up starts again from the item: its own history cannot bring back a
        // reference whose card is gone.
        if (done) {
          seen.current = '';
          setGeneration((g) => g + 1);
        }
        return done;
      },
    };
  };
  const refocus = useRef(false);
  /** This text was the open plane when its page started again: it stays so (the tab follows it). */
  const replane = useRef(false);
  /** The paragraph or word of this text that points at the catalog; the cursor goes there. */
  const targetOf = (editor: PageEditor, id: string): CatalogTarget | null => {
    const { view } = editor;
    let block: CatalogTarget | null = null;
    let word = -1;
    view.state.doc.descendants((node, pos) => {
      if (block || word >= 0) return false;
      if (node.isTextblock) {
        const found = catalogBlockAt(view.state.doc, pos);
        if (found?.idref === id) block = { kind: 'block', ...found };
      }
      if (node.isText && node.marks.some((m) => JSON.stringify(m.attrs).includes(`"${id}"`)))
        word = pos;
      return true;
    });
    if (word < 0) return block;
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, word + 1)));
    const found = catalogWordTarget(view.state);
    return found ? { ...found, kind: 'word' } : null;
  };
  // Edit in the table of alternatives, for a card this pop-up uses.
  useEffect(
    () =>
      popupCards.subscribe((request) => {
        const editor = editorRef.current;
        if (request.docId !== doc.id || request.index !== index || !editor) return;
        const target = targetOf(editor, request.catalogId);
        if (!target) return;
        const mode =
          target.kind === 'word' && request.support === 'glossary-on-screen'
            ? 'glossary'
            : target.kind === 'word' && request.support === 'keyword-translation'
              ? 'translate'
              : 'alternative';
        setCatalog({
          request: { kind: 'catalog', mode, target, support: request.support },
          host: catalogHost(),
        });
      }),
    // The functions read the editor and the item when they run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [doc.id, index],
  );
  const alternatives = () => {
    const state = editorRef.current?.view.state;
    if (!state) return;
    const { $from } = state.selection;
    const block = $from.depth > 0 ? catalogBlockAt(state.doc, $from.before()) : null;
    if (!block) {
      controller.announce(editorT('a11y.tab.alternativesNone'));
      return;
    }
    setCatalog({
      request: { kind: 'catalog', mode: 'alternative', target: { kind: 'block', ...block } },
      host: catalogHost(),
    });
  };

  useEffect(() => {
    if (editorRef.current && now !== seen.current) setGeneration((g) => g + 1);
  }, [now]);

  useEffect(() => {
    const mount = box.current;
    const item = controller.page.currentItem(doc.id);
    if (!mount || !item) return undefined;
    const lang = doc.attrs['xml:lang'] || 'en';
    const content = bodyOf(modalFeedback.modalFeedbacks(item.root)[index]);
    seen.current = JSON.stringify(content);
    let dirty = false;
    let dropPending: () => void = () => undefined;
    const write = () => {
      dropPending();
      const editor = editorRef.current;
      const pm = controller.page.editor(doc.id)?.view.state.doc;
      if (!dirty || !editor || !pm) return;
      dirty = false;
      const nodes = editor.currentFlow();
      seen.current = JSON.stringify(nodes);
      controller.page.editItem(
        doc.id,
        (it) =>
          writeItem(
            modalFeedback.changeModal(it, index, (m) => modalFeedback.withModalBody(m, nodes)),
            pm,
          ),
        `modal-${String(index)}-text`,
      );
      const written = controller.page.currentItem(doc.id);
      if (written)
        seen.current = JSON.stringify(bodyOf(modalFeedback.modalFeedbacks(written.root)[index]));
    };
    const editor = createPageEditor(mount, {
      item: flowItem(content, lang),
      catalogItem: () => catalogHost().item(),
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
          followTransaction(controller.undoJournal, doc.id, tr);
          dirty = true;
          if (flowPlane.current()?.editor === editorRef.current) flowPlane.changed();
          dropPending();
          dropPending = pendingWrites.add(write);
        },
        onSelection: () => {
          if (flowPlane.current()?.editor === editorRef.current) flowPlane.changed();
        },
        onPasteReport: () => undefined,
        requestDialog: (request) => {
          if (request.kind === 'catalog') setCatalog({ request, host: catalogHost() });
          else setDialog(request);
        },
        requestBlockMenu: (info, anchor) => {
          const made = editorRef.current;
          if (made)
            controller.page.menu.open({
              docId: doc.id,
              info,
              anchor,
              editor: made,
              // A pop-up has no tabs in Properties.
              hidden: (id) => id === 'properties' || id === 'accessibility' || notInPlanes(id),
            });
        },
        requestLeave: () => undefined,
      },
      label,
      describedBy: helpId,
      use: 'modalFeedback',
      outcomes: item.root.children.flatMap((c) =>
        isElement(c) && c.name === 'qti-outcome-declaration'
          ? [getAttribute(c, 'identifier') ?? '']
          : [],
      ),
    });
    editorRef.current = editor;
    if (cursor.current !== null) {
      const { state } = editor.view;
      const at = Math.min(cursor.current, state.doc.content.size);
      editor.view.dispatch(state.tr.setSelection(TextSelection.near(state.doc.resolve(at))));
      cursor.current = null;
    }
    // Read again while it had the focus (a change of the item): the focus stays in the pop-up.
    if (refocus.current) editor.focus();
    refocus.current = false;
    let off: (() => void) | null = null;
    const enter = () => {
      off ??= flowPlane.register({
        editor,
        thenPage: true,
        openDialog: (request) => {
          setDialog(request);
        },
        popup: {
          host: catalogHost,
          openCatalog: (request) => {
            setCatalog({ request, host: catalogHost() });
          },
          write,
        },
      });
    };
    const leave = () => {
      off?.();
      off = null;
    };
    if (replane.current) enter();
    replane.current = false;
    // The focus in a menu or a dialog keeps the plane (their commands are for it); the focus
    // somewhere else in the document gives it back.
    const focused = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (mount.contains(target)) enter();
      else if (target.closest('[data-region="document"], .ProseMirror')) leave();
    };
    const blurred = (event: FocusEvent) => {
      if (event.relatedTarget instanceof Node && mount.contains(event.relatedTarget)) return;
      write();
    };
    // The editor keeps Ctrl+Z and Ctrl+Y to itself, also with no step of its own: then they are
    // for the history of the item.
    const keys = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (!(event.ctrlKey || event.metaKey) || event.altKey || (key !== 'z' && key !== 'y')) return;
      const direction = key === 'y' || event.shiftKey ? 'redo' : 'undo';
      if ((direction === 'undo' ? undoDepth : redoDepth)(editor.view.state) > 0) return;
      event.preventDefault();
      event.stopPropagation();
      controller.undoRedo(direction);
    };
    mount.addEventListener('keydown', keys, true);
    document.addEventListener('focusin', focused);
    mount.addEventListener('focusout', blurred);
    return () => {
      document.removeEventListener('focusin', focused);
      mount.removeEventListener('focusout', blurred);
      mount.removeEventListener('keydown', keys, true);
      write();
      replane.current = flowPlane.current()?.editor === editor;
      cursor.current = editor.view.state.selection.from;
      leave();
      refocus.current = mount.contains(document.activeElement);
      editor.destroy();
      if (editorRef.current === editor) editorRef.current = null;
    };
    // One page per pop-up; `generation` reads it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.id, index, generation]);

  const target: DialogTarget = {
    run: step.run,
    close: () => {
      setDialog(null);
      editorRef.current?.focus();
    },
    addMedia: step.addMedia,
  };

  return (
    <>
      <span id={helpId} className="qe-sr">
        {editorT('feedback.modal.textHelp')}
      </span>
      <div
        ref={box}
        className="qe-sheet-host qe-modal-text"
        data-control-id="feedback.modal.text"
        data-modal-text
      />
      <div>
        <button
          type="button"
          className="qe-btn"
          data-control-id="feedback.modal.alternatives"
          // The text keeps the focus on the way to the click. Leaving it writes the text, a note in
          // the margin goes and the page moves; without scroll anchoring (WebKit) the button then
          // moves from under the pointer and the click is lost.
          onMouseDown={(e) => {
            e.preventDefault();
          }}
          onClick={alternatives}
        >
          {editorT('feedback.modal.alternatives')}
        </button>
      </div>
      {catalog ? (
        <CatalogDialog
          doc={doc}
          request={catalog.request}
          via={{
            host: catalog.host,
            show: (request) => {
              setCatalog({ ...catalog, request });
            },
            close: () => {
              setCatalog(null);
            },
          }}
        />
      ) : null}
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
      {dialog?.kind === 'flowPrinted' ? (
        <PrintedDialog
          os={env.os}
          outcomes={dialog.outcomes}
          onInsert={(identifier) => target.run('insert.printedVariable', { identifier })}
          onClose={() => {
            target.close(false);
          }}
        />
      ) : null}
    </>
  );
}
