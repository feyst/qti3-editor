import {
  createPageEditor,
  journalMarks,
  flowItem,
  syncSelection,
  testOutline,
  type DialogRequest,
  type PageEditor,
} from '@qti3-editor/editor';
import { PlaneDialogs } from '../format/PlaneDialogs';
import { getAttribute, rp } from '@qti3-editor/qti-model';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useShell } from '../context';
import { plainTitle } from './format';
import { editorT } from '../editorTexts';
import { flowPlane } from '../flowPlane';
import { focusSoon } from '../focus';
import { FormulaForm, ImageForm, type DialogTarget } from '../PageDialogs';
import type { Doc } from '../store';
import { useTestStore, type TestDocState, type TextPlaneState } from './state';
import { tt } from './texts';
import { focusRow } from './TestView';
import { useMediaStep } from '../useMediaStep';
import { tieToTestStep } from './testFiles';
import { useTest } from './useTest';

const { pathFromKey } = testOutline;

/** The flow nodes the plane opens with. */
function textOf(state: TestDocState, plane: TextPlaneState) {
  return plane.kind === 'instructions'
    ? testOutline.instructionsText(state.doc, pathFromKey(plane.path))
    : testOutline.feedbackText(state.doc, plane.identifier);
}

/** "Text of Instructions — Section A", "Text of Feedback FB_1 — The test". */
function headingOf(state: TestDocState, plane: TextPlaneState): string {
  const { doc } = state;
  if (plane.kind === 'instructions') {
    const owner = pathFromKey(plane.path).slice(0, -1);
    const el = testOutline.elementAt(doc, owner) ?? doc.root;
    return tt('text.headingInstructions', { owner: plainTitle(doc, el) });
  }
  const entry = testOutline.allFeedback(doc).find((f) => f.identifier === plane.identifier);
  const part = entry?.partId
    ? testOutline.elementAt(doc, testOutline.pathOfIdentifier(doc, entry.partId) ?? [])
    : undefined;
  const owner = part ? plainTitle(doc, part) : tt('score.for.test');
  return entry?.title
    ? tt('text.headingFeedback', { name: entry.title, owner })
    : tt('text.headingFeedbackUntitled', { owner });
}

/**
 * The text of instructions or test feedback, edited inside the test tab (ADR 0046 aanvulling
 * 2026-12-05): the page of step 2 without questions (`use` testRubric or testFeedback, info§5.160,
 * info§5.157) in place of the sheet. It is registered as the open flow plane, so Insert and Format
 * go to it and say why a question cannot go in. Each change is written back to the test under one
 * change key, so the whole opening is one undo step of the test; inside the plane the page has its
 * own undo. Esc goes back to the row (or to Test score) with the focus on it.
 */
export function TextPlane({ doc }: { doc: Doc }) {
  const { env, controller } = useShell();
  const { state, apply, patch } = useTest(doc);
  const plane = state?.textPlane ?? null;
  const hostRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<PageEditor | null>(null);
  const [dialog, setDialog] = useState<DialogRequest | null>(null);
  const helpId = useId();
  const id = doc.id;
  const planeKey = plane?.key ?? '';
  const step = useMediaStep(
    doc,
    (cmd, args, markId) =>
      editorRef.current?.run(cmd, args, markId === undefined ? {} : { markId }) ?? null,
  );

  useEffect(() => {
    const mount = hostRef.current;
    const opened = useTestStore.getState().docs[id];
    const p = opened?.textPlane;
    if (!mount || !opened || !p) return undefined;
    const lang = getAttribute(opened.doc.root, 'xml:lang') ?? 'en';
    // ---- ADR 0062 §2c ---- the marks this opening placed, and the tree its last change made: on
    // closing, the files of those marks go over to that step of the test (one opening, one step).
    const marksHere: string[] = [];
    let madeTree: testOutline.TestDocument | null = null;
    const editor = createPageEditor(mount, {
      item: flowItem([...textOf(opened, p)], lang),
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
          // ---- ADR 0062 §2c ---- a picture file follows the undo and redo of its step in the plane
          const history = tr.getMeta('history$') as { redo?: boolean } | undefined;
          const marks = journalMarks(tr);
          if (history) controller.undoJournal.stepped(id, history.redo ? 'redo' : 'undo', marks);
          else {
            controller.undoJournal.placed(marks);
            marksHere.push(...marks);
          }
          const now = useTestStore.getState().docs[id];
          const at = now?.textPlane;
          const current = editorRef.current;
          if (!now || !at || at.key !== p.key || !current) return;
          const nodes = current.currentFlow();
          const result =
            at.kind === 'instructions'
              ? testOutline.setInstructionsText(now.doc, pathFromKey(at.path), nodes)
              : {
                  ...testOutline.setFeedbackText(now.doc, at.identifier, nodes),
                  selected: pathFromKey(now.selected),
                };
          if (apply(result, at.key)) madeTree = useTestStore.getState().docs[id]?.doc ?? madeTree;
        },
        onSelection: () => undefined,
        onPasteReport: () => undefined,
        requestDialog: (request) => {
          setDialog(request);
        },
        requestBlockMenu: () => undefined,
        requestLeave: () => undefined,
      },
      label: tt('text.label'),
      describedBy: helpId,
      use: p.kind === 'instructions' ? 'testRubric' : 'testFeedback',
      outcomes: rp.readTestOutcomes(opened.doc.root).map((o) => o.identifier),
    });
    editorRef.current = editor;
    const off = flowPlane.register({
      editor,
      openDialog: (request) => {
        setDialog(request);
      },
    });
    controller.announce(tt('text.opened', { heading: headingOf(opened, p) }));
    focusSoon(() => editor.view.dom);
    return () => {
      off();
      editor.destroy();
      const files = controller.undoJournal.take(id, marksHere);
      if (files && madeTree) tieToTestStep(id, madeTree, files);
      if (editorRef.current === editor) editorRef.current = null;
    };
    // One editor per opening: the key changes when another text is opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, planeKey]);

  if (!state || !plane) return null;
  const heading = headingOf(state, plane);
  const toScore = plane.kind === 'feedback';

  const close = () => {
    patch({ textPlane: null, ...(toScore ? { sheet: 'score' as const } : {}) });
    controller.announce(tt('text.closed'));
    if (plane.kind === 'instructions') {
      patch({ selected: plane.path });
      focusRow(plane.path);
    } else {
      const name = plane.identifier;
      focusSoon(() =>
        document.querySelector<HTMLElement>(`[data-feedback-text="${CSS.escape(name)}"]`),
      );
    }
  };

  const plainEscape = (e: KeyboardEvent): boolean =>
    e.key === 'Escape' &&
    !e.altKey &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.shiftKey &&
    !dialog &&
    e.target instanceof Node &&
    e.currentTarget.contains(e.target);
  const goBack = (e: KeyboardEvent) => {
    e.preventDefault();
    e.stopPropagation();
    close();
  };
  /**
   * On the page Esc selects the block around the cursor (and Esc on a selected block goes back into
   * the text). Here the second Esc goes back: a selected block at the top level closes the plane
   * before the page sees the key. Enter still goes back into the text.
   */
  const onKeyDownCapture = (e: KeyboardEvent) => {
    const view = editorRef.current?.view;
    if (!plainEscape(e) || !view?.dom.contains(e.target as Node)) return;
    syncSelection(view);
    const { selection } = view.state;
    if (selection instanceof NodeSelection && selection.$from.depth === 0) goBack(e);
    // One Esc is enough from a plain paragraph or heading (walkthrough 23 Dec, K3); inside a list or
    // a table Esc still selects the block around the cursor, as on a page. A selected value or
    // picture in such a paragraph counts as its text: right after Insert the value is selected, and
    // the page learns of a caret moved by End only a moment later.
    else if (
      selection.$from.depth === 1 &&
      (selection instanceof TextSelection ||
        (selection instanceof NodeSelection && selection.node.isInline))
    )
      goBack(e);
  };
  /** Esc outside the page (the heading, the button) goes back too. */
  const onKeyDown = (e: KeyboardEvent) => {
    if (!plainEscape(e) || e.defaultPrevented) return;
    goBack(e);
  };

  const target: DialogTarget = {
    run: step.run,
    close: () => {
      setDialog(null);
      editorRef.current?.focus();
    },
    // A picture in the text of a test goes into the package next to the test.
    addMedia: step.addMedia,
  };

  return (
    <div
      className="qe-to-text"
      data-test-text
      onKeyDownCapture={onKeyDownCapture}
      onKeyDown={onKeyDown}
    >
      <div className="qe-to-bar">
        <h2 className="qe-to-h">{heading}</h2>
        <button
          type="button"
          className="qe-btn qe-to-btn"
          aria-keyshortcuts="Escape"
          onClick={close}
        >
          {tt(toScore ? 'text.backScore' : 'text.backOutline')}
        </button>
      </div>
      <p id={helpId} className="qe-to-note">
        {tt('text.help')}
      </p>
      <div className="qe-pageview">
        <article className="qe-page" aria-label={heading}>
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
    </div>
  );
}

/**
 * Insert › Printed variable in the text of a test: one of the test's outcomes (impl§4.8.4). The
 * page puts it inside a paragraph, never directly in the content body (info§5.161).
 */
export function PrintedDialog({
  os,
  outcomes,
  onInsert,
  onClose,
}: {
  os: Parameters<typeof ShellDialog>[0]['os'];
  outcomes: readonly string[];
  onInsert: (identifier: string) => { ok: boolean } | null;
  onClose: () => void;
}) {
  const [chosen, setChosen] = useState(outcomes[0] ?? '');
  const ids = useId();
  const buttons: DialogButton[] = [
    {
      id: 'insert',
      label: tt('text.printedInsert'),
      role: 'default',
      disabled: chosen === '',
      onPress: () => {
        onInsert(chosen);
      },
    },
    { id: 'cancel', label: tt('text.cancel'), role: 'cancel' },
  ];
  return (
    <ShellDialog
      isOpen
      title={tt('text.printedTitle')}
      os={os}
      buttons={buttons}
      onClose={onClose}
      dialogId="test-text-printed"
    >
      {outcomes.length === 0 ? (
        <p className="qe-to-note">{tt('text.printedNone')}</p>
      ) : (
        <label className="qe-field" htmlFor={`${ids}-var`}>
          <span>{tt('text.printedLabel')}</span>
          <select
            id={`${ids}-var`}
            className="qe-input"
            value={chosen}
            onChange={(e) => {
              setChosen(e.target.value);
            }}
          >
            {outcomes.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </label>
      )}
    </ShellDialog>
  );
}
