import { i18n } from '../../i18n';
import type { XmlEditorDiagnostic, XmlEditorHandle } from '@qti3-editor/editor';
import { prettyXml, validation, type ItemDocument } from '@qti3-editor/qti-model';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useShell } from '../context';
import { LoadFailed } from '../LoadFailed';
import { editorT } from '../editorTexts';
import { messageText } from '../plainParams';
import type { Doc } from '../store';
import { setActiveXmlEditor, showPendingReveal } from './active';
import { useXmlDrafts } from './draft';
import { withXmlEditor } from './load';
import './xml.css';

const CHECK_DELAY_MS = 300;

interface Row {
  readonly key: string;
  readonly severity: 'error' | 'warning' | 'info';
  readonly blocking: boolean;
  readonly text: string;
  readonly from: number | undefined;
}

/** A problem of `checkXmlEdit` in words, with its line ("Line 12, column 5: …"). */
function describe(problem: validation.XmlEditProblem): string {
  const message = messageText(problem.messageKey, problem.params, false);
  return problem.line === undefined
    ? message
    : editorT('xmlEdit.at', { line: problem.line, column: problem.column ?? 1, message });
}

/**
 * View › XML (ADR 0059): the XML of the item as an editor. The text is a draft that is checked a
 * moment after the typing stops; Apply (Ctrl+Enter) puts it into the item as one step of the page.
 * A draft that can be applied is applied when the author leaves the view; one with problems is kept.
 */
export function XmlView({ doc }: { doc: Doc }) {
  const { controller } = useShell();
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<XmlEditorHandle | null>(null);
  const checked = useRef<{ canApply: boolean; unchanged: boolean }>({
    canApply: true,
    unchanged: true,
  });
  const timer = useRef<number | undefined>(undefined);
  const lastCount = useRef(-1);
  const [rows, setRows] = useState<readonly Row[]>([]);
  const [conflict, setConflict] = useState(false);
  // A draft from an earlier session (crash, closed window): the author is asked before it comes back.
  const [kept, setKept] = useState(() => controller.recoveredDraft(doc.id));
  const [cursor, setCursor] = useState({ line: 1, column: 1 });
  const [live, setLive] = useState('');
  // The editor is a chunk of its own (`load.ts`): until it is there, nothing may act on it.
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const docId = doc.id;

  const modelItem = useCallback(
    (): ItemDocument | null => controller.page.currentItem(docId),
    [controller, docId],
  );
  const modelText = useCallback((): string => {
    const item = modelItem();
    return item ? prettyXml(item) : '';
  }, [modelItem]);

  /** Checks the text of the editor now. */
  const check = useCallback(
    (text: string, locate?: validation.ModelPath): validation.XmlEditCheck | null => {
      const item = modelItem();
      if (!item) return null;
      const baseline = controller.page.xmlBaseline(docId);
      return validation.checkXmlEdit(item, text, {
        ...(baseline ? { baseline } : {}),
        ...(locate ? { locate } : {}),
      });
    },
    [controller, docId, modelItem],
  );

  const show = useCallback(
    (result: validation.XmlEditCheck, text: string) => {
      checked.current = { canApply: result.canApply, unchanged: result.unchanged };
      // Without a change there is nothing to report: what was wrong before is for the Problems pane.
      const problems = result.unchanged ? [] : result.problems;
      const list: Row[] = problems.map((p, i) => ({
        key: `${String(i)}-${p.messageKey}`,
        severity: p.severity === 'error' ? 'error' : p.severity === 'warning' ? 'warning' : 'info',
        blocking: p.blocking,
        text: describe(p),
        from: p.from,
      }));
      setRows(list);
      const marks: XmlEditorDiagnostic[] = problems.flatMap((p) =>
        p.from === undefined
          ? []
          : [
              {
                from: p.from,
                to: p.to ?? p.from,
                severity:
                  p.severity === 'error' ? 'error' : p.severity === 'warning' ? 'warning' : 'info',
                message: describe(p),
              },
            ],
      );
      editor.current?.setDiagnostics(marks);
      // The count is said when it changes, not at every key.
      if (list.length !== lastCount.current) {
        lastCount.current = list.length;
        setLive(
          list.length === 0
            ? editorT('xmlEdit.noProblems')
            : editorT('xmlEdit.errors', { count: list.length }),
        );
      }
      const draft = useXmlDrafts.getState().drafts[docId];
      setConflict(draft !== undefined && draft.base !== modelText() && text !== modelText());
    },
    [docId, modelText],
  );

  const schedule = useCallback(
    (text: string, delay = CHECK_DELAY_MS) => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        const result = check(text);
        if (result) show(result, text);
      }, delay);
    },
    [check, show],
  );

  /** Puts the model's XML into the editor and drops the draft and the buffer's own history. */
  const reset = useCallback(() => {
    window.clearTimeout(timer.current);
    const text = modelText();
    editor.current?.setText(text, { keepHistory: false });
    useXmlDrafts.getState().clear(docId);
    lastCount.current = -1;
    const result = check(text);
    if (result) show(result, text);
  }, [check, docId, modelText, show]);

  const apply = useCallback(() => {
    if (!editor.current) return; // still loading
    const text = editor.current.text();
    const result = check(text);
    if (!result) return;
    show(result, text);
    if (!result.canApply) {
      const blocking = result.problems.filter((p) => p.blocking).length;
      controller.announce(editorT('xmlEdit.blocked', { count: blocking }));
      return;
    }
    if (result.unchanged || !result.doc) {
      controller.announce(editorT('xmlEdit.nothingToApply'));
      useXmlDrafts.getState().clear(docId);
      return;
    }
    const next = result.doc as ItemDocument;
    controller.page.replaceItem(docId, () => next, 'xml');
    reset();
    controller.announce(editorT('xmlEdit.applied'));
  }, [check, controller, docId, reset, show]);
  const applyRef = useRef(apply);
  useEffect(() => {
    applyRef.current = apply;
  });

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let cancelled = false;
    let leave: (() => void) | null = null;
    withXmlEditor(
      ({ createXmlEditor }) => {
        if (cancelled) return;
        // Read now, not before the load: an undo or a draft in between is what the editor shows.
        const draft = useXmlDrafts.getState().drafts[docId];
        const start = draft?.text ?? modelText();
        const handle = createXmlEditor({
          host: element,
          text: start,
          label: editorT('xmlEdit.label', {
            title: controller.itemNameOf(docId) ?? (doc.attrs.title || i18n.t('doc.untitledItem')),
          }),
          onChange: (text) => {
            const model = modelText();
            if (text === model) useXmlDrafts.getState().clear(docId);
            else
              useXmlDrafts.getState().set(docId, {
                text,
                base: useXmlDrafts.getState().drafts[docId]?.base ?? model,
              });
            schedule(text);
          },
          onApply: () => {
            applyRef.current();
          },
          onCursor: (line, column) => {
            setCursor({ line, column });
          },
        });
        editor.current = handle;
        setActiveXmlEditor(handle);
        setReady(true);
        schedule(start, 0);
        showPendingReveal(docId, handle, (locate) => check(start, locate));
        leave = () => {
          window.clearTimeout(timer.current);
          const text = handle.text();
          editor.current = null;
          setActiveXmlEditor(null);
          // A draft that can be applied is applied when the view is left; one with problems stays.
          const result = check(text);
          if (result?.canApply && !result.unchanged && result.doc) {
            const next = result.doc as ItemDocument;
            controller.page.replaceItem(docId, () => next, 'xml');
            useXmlDrafts.getState().clear(docId);
            controller.announce(editorT('xmlEdit.leftApplied'));
          } else if (result && !result.canApply) controller.announce(editorT('xmlEdit.leftKept'));
          handle.destroy();
        };
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
      leave?.();
      setReady(false);
    };
    // The editor is made once per document (and per Try again); what it needs afterwards comes
    // through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docId, attempt]);

  const errors = rows.filter((r) => r.blocking).length;
  return (
    <div className="qe-xmledit">
      {/* The text of the item as the model has it: a hook for the tests and tools that read the XML. */}
      <textarea
        hidden
        readOnly
        tabIndex={-1}
        data-xml-view
        aria-hidden="true"
        value={modelText()}
        onChange={() => undefined}
      />
      {failed ? (
        <LoadFailed
          inline
          onRetry={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
        />
      ) : null}
      {kept && ready ? (
        <div className="qe-xml-conflict" role="alert" data-xml-kept>
          <span>{editorT('xmlEdit.keptQuestion')}</span>
          <button
            type="button"
            className="qe-btn"
            onClick={() => {
              editor.current?.setText(kept.text);
              controller.dropRecoveredDraft(docId);
              setKept(null);
              editor.current?.focus();
            }}
          >
            {editorT('xmlEdit.keptRestore')}
          </button>
          <button
            type="button"
            className="qe-btn"
            onClick={() => {
              controller.dropRecoveredDraft(docId);
              setKept(null);
            }}
          >
            {editorT('xmlEdit.discard')}
          </button>
        </div>
      ) : null}
      {conflict ? (
        <div className="qe-xml-conflict" role="alert">
          <span>{editorT('xmlEdit.conflict')}</span>
          <button type="button" className="qe-btn" onClick={apply}>
            {editorT('xmlEdit.applyMine')}
          </button>
          <button
            type="button"
            className="qe-btn"
            onClick={() => {
              reset();
              controller.announce(editorT('xmlEdit.reloaded'));
            }}
          >
            {editorT('xmlEdit.reload')}
          </button>
        </div>
      ) : null}
      <div ref={host} className="qe-xml-host" data-xml-editor />
      <div className="qe-xml-foot">
        <button
          type="button"
          className="qe-btn qe-btn-default"
          aria-disabled={errors > 0 ? 'true' : undefined}
          onClick={apply}
        >
          {editorT('xmlEdit.apply')}
        </button>
        {errors > 0 ? (
          <span className="qe-xml-why">{editorT('xmlEdit.blocked', { count: errors })}</span>
        ) : null}
        <span className="qe-xml-cursor">
          {editorT('xmlEdit.cursor', { line: cursor.line, column: cursor.column })}
        </span>
        <span className="qe-xml-help">{editorT('xmlEdit.help')}</span>
      </div>
      <div role="status" aria-live="polite" className="qe-sr">
        {live}
      </div>
      {rows.length > 0 ? (
        <section aria-label={editorT('xmlEdit.problemsHeading')} className="qe-xml-problems">
          <ul>
            {rows.map((row) => (
              <li key={row.key} data-severity={row.severity}>
                <button
                  type="button"
                  className="qe-linkbtn"
                  onClick={() => {
                    if (row.from !== undefined) editor.current?.goTo(row.from);
                    editor.current?.focus();
                  }}
                >
                  <span className="qe-xml-sev">
                    {row.severity === 'error' ? '✖' : row.severity === 'warning' ? '▲' : 'ℹ'}
                  </span>{' '}
                  {row.text}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
