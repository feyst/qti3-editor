import {
  createPageEditor,
  flowItem,
  modalFeedback,
  writeItem,
  type DialogRequest,
  type PageEditor,
} from '@qti3-editor/editor';
import { getAttribute, isElement, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';
import { useEffect, useId, useRef, useState } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import { flowPlane } from '../flowPlane';
import { FormulaForm, ImageForm, type DialogTarget } from '../PageDialogs';
import { pendingWrites } from '../shared/pendingWrites';
import type { Doc } from '../store';
import { PrintedDialog } from '../test/TextPlane';
import { followTransaction } from '../undoJournal';
import { useMediaStep } from '../useMediaStep';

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
          dropPending();
          dropPending = pendingWrites.add(write);
        },
        onSelection: () => undefined,
        onPasteReport: () => undefined,
        requestDialog: (request) => {
          setDialog(request);
        },
        requestBlockMenu: () => undefined,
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
    let off: (() => void) | null = null;
    const enter = () => {
      off ??= flowPlane.register({
        editor,
        openDialog: (request) => {
          setDialog(request);
        },
      });
    };
    const leave = () => {
      off?.();
      off = null;
    };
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
    document.addEventListener('focusin', focused);
    mount.addEventListener('focusout', blurred);
    return () => {
      document.removeEventListener('focusin', focused);
      mount.removeEventListener('focusout', blurred);
      write();
      leave();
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
      <div ref={box} className="qe-sheet-host qe-modal-text" data-modal-text />
      {dialog?.kind === 'formula' ? <FormulaForm target={target} request={dialog} /> : null}
      {dialog?.kind === 'image' ? <ImageForm target={target} request={dialog} /> : null}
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
