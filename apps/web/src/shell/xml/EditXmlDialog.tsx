import type { XmlEditorHandle } from '@qti3-editor/editor';
import {
  inScopeNamespaces,
  prettyXml,
  prettyXmlNodes,
  resolvePath,
  validation,
  type ModelPath,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import { messageText } from '../plainParams';
import { setActiveXmlEditor, showPendingReveal } from './active';
import { withXmlEditor } from './load';
import { LoadFailed } from '../LoadFailed';
import { xmlSourceOf } from './source';
import './xml.css';

/** Text of a cancelled dialog, kept so the Cancel that was meant as "no" loses nothing. */
const kept = new Map<string, string>();

const CHECK_DELAY_MS = 300;

interface Row {
  readonly key: string;
  readonly severity: 'error' | 'warning' | 'info';
  readonly text: string;
  readonly from: number | undefined;
}

const describe = (problem: validation.XmlEditProblem): string => {
  const message = messageText(problem.messageKey, problem.params, false);
  return problem.line === undefined
    ? message
    : editorT('xmlEdit.at', { line: problem.line, column: problem.column ?? 1, message });
};

/** The ancestors of `target` below the root, root first (the last one is its parent). */
function parentOf(root: XmlElement, target: XmlElement): XmlElement | undefined {
  const find = (el: XmlElement): XmlElement | undefined => {
    for (const c of el.children) {
      if (c.kind !== 'element') continue;
      if (c === target) return el;
      const deeper = find(c);
      if (deeper) return deeper;
    }
    return undefined;
  };
  return find(root);
}

/**
 * Edit › Edit XML of selection… (ADR 0059): the XML of one element in a dialog. What the author
 * writes replaces that element (0..n nodes) and has to fit where the element stands; Apply is one
 * step of the page. Without `path` it is the XML of the whole document (a test, a shared text).
 */
export function EditXmlDialog({ docId, path }: { docId: string; path?: ModelPath }) {
  const { env, controller, store, platform } = useShell();
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<XmlEditorHandle | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const lastCount = useRef(-1);
  const [rows, setRows] = useState<readonly Row[]>([]);
  const [canApply, setCanApply] = useState(true);
  const [live, setLive] = useState('');
  const [original, setOriginal] = useState('');
  // The editor is a chunk of its own (`load.ts`); a load that fails twice offers Try again.
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const key = `${docId}:${JSON.stringify(path?.steps ?? [])}`;
  const source = useCallback(
    () => xmlSourceOf(controller, store, docId),
    [controller, store, docId],
  );

  const close = useCallback(() => {
    store.getState().setDialog(null);
    controller.focusDocument();
  }, [controller, store]);

  const check = useCallback(
    (text: string, locate?: validation.ModelPath) => {
      const from = source();
      const current = from?.current();
      if (!current) return null;
      const baseline = from?.baseline();
      return validation.checkXmlEdit(current, text, {
        ...(path ? { target: path } : {}),
        ...(baseline ? { baseline } : {}),
        ...(locate ? { locate } : {}),
      });
    },
    [source, path],
  );

  const show = useCallback((result: validation.XmlEditCheck) => {
    setCanApply(result.canApply);
    const problems = result.unchanged ? [] : result.problems;
    const sev = (p: validation.XmlEditProblem) =>
      p.severity === 'error' ? 'error' : p.severity === 'warning' ? 'warning' : 'info';
    setRows(
      problems.map((p, i) => ({
        key: `${String(i)}-${p.messageKey}`,
        severity: sev(p),
        text: describe(p),
        from: p.from,
      })),
    );
    editor.current?.setDiagnostics(
      problems.flatMap((p) =>
        p.from === undefined
          ? []
          : [{ from: p.from, to: p.to ?? p.from, severity: sev(p), message: describe(p) }],
      ),
    );
    if (problems.length !== lastCount.current) {
      lastCount.current = problems.length;
      setLive(
        problems.length === 0
          ? editorT('xmlEdit.noProblems')
          : editorT('xmlEdit.errors', { count: problems.length }),
      );
    }
  }, []);

  const apply = useCallback(() => {
    if (!editor.current) return; // still loading
    const text = editor.current.text();
    const result = check(text);
    if (!result) return;
    show(result);
    if (!result.canApply) {
      controller.announce(
        editorT('xmlEdit.blocked', { count: result.problems.filter((p) => p.blocking).length }),
      );
      return;
    }
    if (result.unchanged || !result.doc) {
      controller.announce(editorT('xmlEdit.nothingToApply'));
    } else {
      source()?.replace(result.doc);
      controller.announce(editorT('xmlEdit.applied'));
    }
    kept.delete(key);
    close();
  }, [check, close, controller, key, show, source]);
  const applyRef = useRef(apply);
  useEffect(() => {
    applyRef.current = apply;
  });

  useEffect(() => {
    const element = host.current;
    const current = source()?.current();
    if (!element || !current) return;
    const target = path ? resolvePath(current, path) : undefined;
    const parent = target ? parentOf(current.root, target) : undefined;
    const scope = target ? inScopeNamespaces(current.root, target) : undefined;
    const part = target && parent && scope ? prettyXmlNodes([target], { parent, scope }) : '';
    const text = path ? part : prettyXml(current);
    const start = kept.get(key) ?? text;
    // `original` is only used to tell whether the author changed anything.
    setOriginal(text);
    let cancelled = false;
    let handle: XmlEditorHandle | null = null;
    withXmlEditor(
      ({ createXmlEditor }) => {
        if (cancelled) return;
        const created = createXmlEditor({
          host: element,
          text: start,
          label: editorT('xmlEdit.selectionLabel', { name: target?.name ?? current.root.name }),
          onChange: (changed) => {
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => {
              const result = check(changed);
              if (result) show(result);
            }, CHECK_DELAY_MS);
          },
          onApply: () => {
            applyRef.current();
          },
        });
        handle = created;
        editor.current = created;
        setActiveXmlEditor(created);
        created.focus();
        showPendingReveal(docId, created, (locate) => check(start, locate));
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
      window.clearTimeout(timer.current);
      editor.current = null;
      setActiveXmlEditor(null);
      handle?.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docId, key, attempt]);

  /** Cancel and Esc: with changes, ask first; the text is kept when the answer is "keep editing". */
  const cancel = useCallback(() => {
    if (!editor.current) {
      close(); // still loading (or not loaded): nothing was changed
      return;
    }
    const text = editor.current.text();
    if (text === original) {
      kept.delete(key);
      close();
      return;
    }
    kept.set(key, text);
    void platform.dialogs
      .confirm({
        title: editorT('xmlEdit.discardTitle'),
        message: editorT('xmlEdit.discardText'),
        okLabel: editorT('xmlEdit.discard'),
        cancelLabel: editorT('xmlEdit.keepEditing'),
      })
      .then((discard) => {
        if (discard) {
          kept.delete(key);
          close();
        } else store.getState().setDialog({ kind: 'editXml', docId, ...(path ? { path } : {}) });
      });
  }, [close, docId, key, original, path, platform, store]);

  const errors = rows.filter((r) => r.severity === 'error').length;
  const buttons: DialogButton[] = [
    {
      id: 'apply',
      label: editorT('xmlEdit.apply'),
      role: 'default',
      keepOpen: true,
      onPress: apply,
      controlId: 'edit.xml.apply',
    },
    {
      id: 'cancel',
      label: editorT('xmlEdit.cancel'),
      role: 'cancel',
      keepOpen: true,
      onPress: cancel,
    },
  ];
  return (
    <ShellDialog
      isOpen
      title={editorT(path ? 'xmlEdit.selectionTitle' : 'xmlEdit.documentTitle')}
      os={env.os}
      buttons={buttons}
      onClose={cancel}
      dialogId="edit-xml"
    >
      <div className="qe-xmledit qe-xml-dialog">
        {failed ? (
          <LoadFailed
            inline
            onRetry={() => {
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
          />
        ) : null}
        <div ref={host} className="qe-xml-host" data-xml-editor="selection" />
        <div className="qe-xml-foot">
          {errors > 0 || !canApply ? (
            <span className="qe-xml-why">
              {editorT('xmlEdit.blocked', { count: Math.max(errors, 1) })}
            </span>
          ) : null}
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
    </ShellDialog>
  );
}
