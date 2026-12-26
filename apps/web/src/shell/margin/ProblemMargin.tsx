import { cp, validation, type ItemDocument, type XmlDocument } from '@qti3-editor/qti-model';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useShell, useShellState } from '../context';
import { LANGUAGES } from '../languages';
import { indexPackage } from '../package/lines';
import { computeProblems, severityKey, type Problem, countBySeverity } from '../problems';
import type { Doc } from '../store';
import { ir } from '../import/texts';
import { afterSolved } from './order';
import { fixText, mt } from './texts';
import { languageTagName } from '../contentLanguage';

type Fixes = readonly validation.Fix[];
const EMPTY = new Map<string, Fixes>();
// Every fix is its own step in the history of the item.
let serial = 0;
export const nextChangeKey = (problem: Problem, fixId: string): string => {
  serial += 1;
  return `fix-${problem.ruleId}-${fixId}-${String(serial)}`;
};

/** What makes a note the same note with the same solutions. */
const signatureOf = (p: Problem): string =>
  JSON.stringify([
    p.id,
    p.ruleId,
    p.severity,
    p.message,
    p.pos,
    p.controlId,
    p.source?.path ?? '',
    p.source?.messageKey ?? '',
    p.source?.params ?? {},
  ]);

/**
 * What a part that the QTI 2.x import could not convert offers (ADR 0063): the original as it stood
 * there, read only, and a way to take the marker away.
 */
function ImportMarkerActions({ docId, pos }: { docId: string; pos: number }) {
  const { controller } = useShell();
  const original = controller.page.importMarkers(docId).find((m) => m.pos === pos)?.original;
  return (
    <>
      {original ? (
        <button
          type="button"
          className="qe-btn"
          data-import-original
          onClick={() => {
            controller.showImportOriginal(docId, pos);
          }}
        >
          {ir('original.show')}
        </button>
      ) : null}
      <button
        type="button"
        className="qe-btn"
        data-import-remove
        onClick={() => {
          controller.removeImportMarker(docId, pos);
        }}
      >
        {ir('marker.remove')}
      </button>
    </>
  );
}

/**
 * The fixes of every note, worked out one note at a time after the page has drawn: the model tries
 * each fix on a copy and validates again, which is too much to do at once for thirty notes.
 */
export function useFixes(
  item: XmlDocument | null,
  problems: readonly Problem[],
  context: validation.FixContext,
): Map<string, Fixes> {
  // Kept with the list they belong to: a new list starts empty without a render in between.
  const [found, setFound] = useState<{ of: readonly Problem[]; fixes: Map<string, Fixes> }>({
    of: problems,
    fixes: new Map(),
  });
  useEffect(() => {
    if (!item) return undefined;
    let at = 0;
    let timer = 0;
    const next = () => {
      const problem = problems[at];
      if (!problem) return;
      at += 1;
      let ways: Fixes = [];
      try {
        if (problem.source) ways = validation.fixesFor(item, problem.source, context);
      } catch {
        // A note without a way to solve it is still a note.
      }
      setFound((now) => ({
        of: problems,
        fixes: new Map(now.of === problems ? now.fixes : []).set(problem.id, ways),
      }));
      timer = window.setTimeout(next, 0);
    };
    timer = window.setTimeout(next, 0);
    return () => {
      window.clearTimeout(timer);
    };
  }, [item, problems, context]);
  return found.of === problems ? found.fixes : EMPTY;
}

export function Card({
  docId,
  problem,
  fixes,
  onFix,
  onShow,
  onShowXml,
  onAddModule,
  failed,
}: {
  /** The document of the page; a test's notes have none, so they show no import-marker actions. */
  docId?: string;
  problem: Problem;
  fixes: Fixes | undefined;
  onFix: (fix: validation.Fix, input?: string) => void;
  onShow: () => void;
  /** The XML view at the problem; a test's notes have none. */
  onShowXml?: () => void;
  /** The module list in Properties, for a custom question without a module (PCI-03). */
  onAddModule?: () => void;
  failed: string | null;
}) {
  const { t } = useTranslation();
  const { controller } = useShell();
  const showQtiNames = useShellState((s) => s.showQtiNames);
  const [values, setValues] = useState<Record<string, string>>({});
  const [first, ...others] = fixes ?? [];
  const severity = t(severityKey(problem));
  const button = (fix: validation.Fix, main: boolean) =>
    fix.input ? (
      <span className="qe-note-input" key={fix.id}>
        <label>
          {fixText(fix.input.labelKey)}{' '}
          {fix.input.kind === 'language' ? (
            <select
              className="qe-input"
              data-fix-input={fix.id}
              value={values[fix.id] ?? ''}
              onChange={(e) => {
                const v = e.target.value;
                setValues((all) => ({ ...all, [fix.id]: v }));
              }}
            >
              <option value="">{mt('languageChoose')}</option>
              {LANGUAGES.map((v) => (
                <option key={v} value={v}>
                  {languageTagName(v)}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              className="qe-input"
              data-fix-input={fix.id}
              value={values[fix.id] ?? ''}
              onChange={(e) => {
                const v = e.target.value;
                setValues((all) => ({ ...all, [fix.id]: v }));
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onFix(fix, values[fix.id] ?? '');
              }}
            />
          )}
        </label>
        <button
          type="button"
          className="qe-btn"
          data-fix={fix.id}
          {...(main ? { 'data-fix-main': '' } : {})}
          onClick={() => {
            onFix(fix, values[fix.id] ?? '');
          }}
        >
          {fixText(fix.labelKey, fix.params)}
        </button>
      </span>
    ) : (
      <span className="qe-note-fix" key={fix.id}>
        <button
          type="button"
          className="qe-btn"
          data-fix={fix.id}
          {...(main ? { 'data-fix-main': '' } : {})}
          {...(fix.blocked
            ? { 'aria-disabled': true, 'aria-describedby': `${problem.id}-${fix.id}-why` }
            : {})}
          onClick={() => {
            if (!fix.blocked) onFix(fix);
          }}
        >
          {fixText(fix.labelKey, fix.params)}
        </button>
        {fix.blocked ? (
          <span className="qe-note-why" id={`${problem.id}-${fix.id}-why`} data-fix-blocked>
            {fixText(fix.blocked.reasonKey, fix.blocked.params)}
          </span>
        ) : null}
      </span>
    );
  const refs = problem.category === 'spec' ? (problem.source?.specRef ?? []) : [];
  const spec = refs.length > 0;
  return (
    <li
      className={`qe-note qe-sev-${problem.severity}`}
      data-note={problem.id}
      data-note-rule={problem.ruleId}
      data-note-severity={problem.severity}
      tabIndex={-1}
      onKeyDown={(e) => {
        // Esc in a note goes back to the sheet, like a dialog goes back to its opener.
        if (e.key !== 'Escape' || e.defaultPrevented) return;
        e.preventDefault();
        controller.focusDocument();
      }}
      aria-label={mt('card', { severity, message: problem.message })}
    >
      <p className="qe-note-text">
        <span className="qe-note-sev">{severity}</span> {problem.message}
      </p>
      <p className="qe-note-place">{problem.place}</p>
      {failed !== null ? <p role="alert">{failed}</p> : null}
      <div className="qe-note-actions">
        {fixes === undefined ? <span className="qe-sr">{mt('looking')}</span> : null}
        {first ? button(first, true) : null}
        {docId !== undefined && problem.ruleId === 'IMPORT-01' && problem.pos !== null ? (
          <ImportMarkerActions docId={docId} pos={problem.pos} />
        ) : null}
        {problem.pos !== null || problem.controlId ? (
          <button type="button" className="qe-linkbtn" data-note-show onClick={onShow}>
            {mt('showWhere')}
          </button>
        ) : null}
        {onAddModule && problem.ruleId === 'PCI-03' ? (
          <button type="button" className="qe-btn" data-note-module onClick={onAddModule}>
            {mt('addModule')}
          </button>
        ) : onShowXml && fixes?.length === 0 && problem.severity === 'error' ? (
          <button type="button" className="qe-linkbtn" data-note-xml onClick={onShowXml}>
            {mt('showInXml')}
          </button>
        ) : null}
      </div>
      {others.length > 0 ? (
        <details className="qe-details">
          <summary>{mt('otherWays')}</summary>
          <div className="qe-note-actions">{others.map((f) => button(f, false))}</div>
        </details>
      ) : null}
      <details className="qe-details">
        <summary>{mt('why')}</summary>
        <p>
          {spec ? mt('whySpec') : mt('whyAuthoring')}{' '}
          {/* The editor's own rule (ADR 0013): QTI itself may well be valid. */}
          {problem.todo === true ? `${mt('whyTodo')} ` : null}
          {showQtiNames ? mt('whyRule', { rule: problem.ruleId }) : null}
          {showQtiNames && spec ? ` ${mt('whyRefs', { refs: refs.join(', ') })}` : null}
        </p>
      </details>
    </li>
  );
}

/**
 * "2 problems, 1 to do, 1 tip": a to-do is no problem yet (ADR 0013), and a tip is none either, as
 * in the status bar (desktop walkthrough 2026-12-25, L3). The margin of a test counts the same way.
 */
export function countText(problems: readonly Problem[]): string {
  const { errors, warnings, todo } = countBySeverity(problems);
  const tips = problems.length - errors - warnings - todo;
  const parts = [
    ...(errors + warnings > 0 ? [mt('count', { count: errors + warnings })] : []),
    ...(todo > 0 ? [mt('todoCount', { count: todo })] : []),
    ...(tips > 0 ? [mt('tipCount', { count: tips })] : []),
  ];
  return parts.length > 0 ? parts.join(', ') : mt('count', { count: 0 });
}

/**
 * The margin of the page (ADR 0052): every problem of the item as a note beside the page, with
 * its solution as a button, *Show where* and *Why*. F8 walks the notes, the errors first; after a
 * fix the focus goes to the note that followed.
 */
export function ProblemMargin({ doc }: { doc: Doc }) {
  const { controller } = useShell();
  const showQtiNames = useShellState((s) => s.showQtiNames);
  const computed = useMemo(
    () => computeProblems(doc, showQtiNames),
    // Only the problems count: any other change of the document (the place of F8) must not make
    // a new list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [doc.page.problems, showQtiNames],
  );
  // The page checks again after every transaction, also one that only moves the selection (F8
  // shows the place). The same problems are then the same list: otherwise the solutions would be
  // looked up again, their buttons would be gone for a moment and Tab would pass them by.
  const signature = computed.map(signatureOf).join('\n');
  const problems = useMemo(
    () => computed,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [signature],
  );
  const item = useMemo(
    () => controller.page.currentItem(doc.id),
    // The problems change when the item does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [controller, doc.id, problems],
  );
  // What a fix may need to know of the package the question is in (DECL-04: a test may read an outcome).
  const data = controller.packageData();
  const context = useMemo<validation.FixContext>(() => {
    const pkg = data ? (cp.openPackageData(data).opened?.package ?? null) : null;
    return pkg ? { package: indexPackage(pkg).info, documentPath: doc.id } : {};
  }, [data, doc.id]);
  const fixes = useFixes(item, problems, context);
  const [failed, setFailed] = useState<{ id: string; text: string } | null>(null);
  const [status, setStatus] = useState('');
  // The place in the list of the note that was just solved; the focus goes to what follows it.
  const solvedAt = useRef<number | null>(null);

  useEffect(() => {
    const index = solvedAt.current;
    if (index === null) return;
    solvedAt.current = null;
    const next = afterSolved(problems, index);
    setStatus(problems.length === 0 ? mt('solvedAll') : mt('solved', { count: problems.length }));
    controller.afterProblemSolved(Math.min(index, problems.length - 1));
    if (next) document.querySelector<HTMLElement>(`[data-note="${CSS.escape(next.id)}"]`)?.focus();
    else controller.focusDocument();
  }, [problems, controller]);

  if (problems.length === 0 && status === '') return null;

  const fix = (problem: Problem, index: number, chosen: validation.Fix, input?: string) => {
    const source = problem.source;
    if (!source) return;
    if (chosen.onLabel) {
      // The label in the package list follows the question; the question stays as it is.
      if (!controller.useTitleInLabel(doc.id, chosen.onLabel.from, chosen.onLabel.to)) {
        setFailed({ id: problem.id, text: mt('notSolved') });
        return;
      }
      setFailed(null);
      solvedAt.current = index;
      return;
    }
    const failure: { text: string | null } = { text: null };
    const done = controller.page.replaceItem(
      doc.id,
      (now: ItemDocument) => {
        const result = validation.applyFix(now, source, chosen.id, input, context);
        if (result.error) {
          failure.text = fixText(result.error.code, result.error.params ?? {});
          return null;
        }
        return result.document as ItemDocument;
      },
      nextChangeKey(problem, chosen.id),
    );
    if (!done) {
      setFailed({ id: problem.id, text: failure.text ?? mt('notSolved') });
      return;
    }
    setFailed(null);
    solvedAt.current = index;
  };

  return (
    <section className="qe-margin qe-page-margin" aria-label={mt('title')} data-problem-margin>
      <h2>
        {mt('title')} <span className="qe-muted">{countText(problems)}</span>
      </h2>
      <p role="status" className="qe-sr" data-margin-status>
        {status}
      </p>
      <ol className="qe-margin-list">
        {problems.map((problem, index) => (
          <Card
            key={problem.id}
            docId={doc.id}
            problem={problem}
            fixes={fixes.get(problem.id)}
            failed={failed?.id === problem.id ? failed.text : null}
            onShow={() => {
              controller.goToProblem(problem, undefined, true);
            }}
            onFix={(chosen, input) => {
              fix(problem, index, chosen, input);
            }}
            onAddModule={() => {
              controller.goToProblem(problem, 'pci.moduleAdd');
            }}
            {...(problem.category === 'spec' && problem.source
              ? {
                  onShowXml: () => {
                    if (problem.source) controller.showInXml(problem.source);
                  },
                }
              : {})}
          />
        ))}
      </ol>
    </section>
  );
}
