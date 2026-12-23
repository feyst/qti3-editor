import {
  A11Y_RULES,
  accessibilityFindings,
  blockLabel,
  catalogBlockAt,
  imageName,
  markPictureDecorative,
  removeCatalogReference,
  skipFormulaInReadAloud,
  type Finding,
  type FixId,
} from '@qti3-editor/editor';
import { IconError, IconNote, IconWarning, ProblemsList } from '@qti3-editor/ui';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { useShell } from '../context';
import { editorT, type AppTextKey } from '../editorTexts';
import { severityKey, type Problem } from '../problems';
import type { Doc } from '../store';
import { groupImported } from '../import/report';
import { ir } from '../import/texts';
import './check.css';

/**
 * The Accessibility check (ADR 0043, design B): the accessibility problems of the validation layer plus
 * the tips, each with its recommended action as a button. Sits in the problems panel above the other
 * problems. The check is the layer's `validate` on the item as it would be written; a rule the layer
 * does not have is not shown here.
 */

/** Where "Say how it sounds" goes: the voice control of a formula (speech part). One place to change. */
const FORMULA_VOICE_CONTROL = 'speech.formula.reading';

const LANGUAGES = [
  ['en-GB', 'props.languageOption.enGB'],
  ['en-US', 'props.languageOption.enUS'],
  ['nl', 'props.languageOption.nl'],
  ['de', 'props.languageOption.de'],
  ['fr', 'props.languageOption.fr'],
] as const;

/** The rule of a part that could not be converted from QTI 2.x (`importProblems`). */
const IMPORT_RULE = 'IMPORT-01';

const FIX_KEY: Record<FixId, AppTextKey> = {
  describe: 'page.a11y.fix.describe',
  decorative: 'page.a11y.fix.decorative',
  setLanguage: 'page.a11y.fix.setLanguage',
  removeLink: 'page.a11y.fix.removeLink',
  sayHowItSounds: 'page.a11y.fix.sayHowItSounds',
  dontRead: 'page.a11y.fix.dontRead',
  editAlternative: 'page.a11y.fix.editAlternative',
};

/** The name of what a finding is about, to put in the accessible name of its buttons. */
function objectName(
  finding: Finding,
  doc: Doc,
  node: import('@tiptap/pm/model').Node | null | undefined,
): string {
  switch (finding.object) {
    case 'item':
      return editorT('page.a11y.object.item');
    case 'picture': {
      const name = node ? imageName(node.attrs) : '';
      return name === ''
        ? editorT('page.a11y.object.pictureUnnamed')
        : editorT('page.a11y.object.picture', { name });
    }
    case 'formula':
      return editorT('page.a11y.object.formula');
    case 'alternative':
      return editorT('page.a11y.object.alternative', { support: finding.support ?? '' });
    default: {
      if (!node) return doc.attrs.title || editorT('page.a11y.object.item');
      const { key, params } = blockLabel(node);
      return editorT(key, params);
    }
  }
}

const sevLabel = (t: TFunction, finding: Finding): string =>
  finding.severity === 'tip'
    ? editorT('page.a11y.check.sev.tip')
    : t(`problems.severity.${finding.severity}`);

function SeverityIcon({ severity }: { severity: Finding['severity'] }) {
  return severity === 'error' ? (
    <IconError />
  ) : severity === 'warning' ? (
    <IconWarning />
  ) : (
    <IconNote />
  );
}

export function AccessibilityCheck({
  doc,
  problems,
  emptyText,
}: {
  doc: Doc;
  problems: readonly Problem[];
  /** Shown when there is nothing at all to list (the panel's "No problems"). */
  emptyText: string;
}) {
  const { t } = useTranslation();
  const { controller, store } = useShell();
  const editor = controller.page.editor(doc.id);
  const pmDoc = editor?.view.state.doc ?? null;
  const findings = accessibilityFindings(
    doc.page.problems,
    pmDoc,
    editor ? controller.page.currentItem(doc.id) : null,
  );
  const root = useRef<HTMLElement>(null);
  const [language, setLanguage] = useState('');
  // Index of the finding that was fixed: after the list has changed, the focus goes to the one now at that place.
  const pending = useRef<number | null>(null);
  const signature = findings.map((f) => f.id).join('|');

  useEffect(() => {
    if (pending.current === null) return;
    const index = pending.current;
    pending.current = null;
    const rows = root.current?.querySelectorAll<HTMLElement>('.qe-problem') ?? [];
    const target = rows[Math.min(index, rows.length - 1)];
    if (target) {
      target.focus();
      return;
    }
    // Nothing left: the problems panel itself is the logical place.
    document.querySelector<HTMLElement>('[data-region="problems"]')?.focus();
    controller.announce(editorT('page.a11y.announce.fixedLast'));
  }, [signature, controller]);

  const shellProblem = (finding: Finding): Problem => {
    const known = problems.find((p) => p.id === finding.id);
    if (known) return known;
    return {
      id: finding.id,
      severity: 'note',
      category: 'authoring',
      ruleId: finding.ruleId,
      message: editorT(finding.messageKey, { ...finding.params }),
      place: '',
      pos: finding.pos,
      controlId: null,
    };
  };

  const afterFix = (index: number, announcement: string) => {
    pending.current = index;
    controller.page.refresh(doc.id);
    controller.announce(announcement);
  };

  const run = (finding: Finding, fix: FixId, index: number) => {
    const view = editor?.view;
    const pos = finding.pos;
    switch (fix) {
      case 'describe':
        controller.goToProblem({ ...shellProblem(finding), controlId: 'page.image.description' });
        return;
      case 'sayHowItSounds':
        controller.goToProblem({ ...shellProblem(finding), controlId: FORMULA_VOICE_CONTROL });
        return;
      case 'editAlternative': {
        const block =
          pmDoc && finding.hostPos !== undefined ? catalogBlockAt(pmDoc, finding.hostPos) : null;
        if (!block || finding.support === undefined) return;
        const support = finding.support;
        store.getState().update(doc.id, (d) => {
          d.page.dialog = {
            kind: 'catalog',
            mode: 'alternative',
            target: { kind: 'block', ...block },
            support,
          };
        });
        return;
      }
      case 'decorative':
        if (view && pos !== null && markPictureDecorative(view, pos))
          afterFix(index, editorT('editor.a11y.announce.decorative'));
        return;
      case 'removeLink':
        if (view && pos !== null && finding.catalogId !== undefined) {
          if (removeCatalogReference(view, pos, finding.catalogId) > 0)
            afterFix(index, editorT('page.a11y.announce.linkRemoved'));
        }
        return;
      case 'dontRead':
        if (view && pos !== null && skipFormulaInReadAloud(view, pos))
          afterFix(index, editorT('page.a11y.announce.formulaSkipped'));
        return;
      case 'setLanguage': {
        if (language === '') return;
        controller.setAttrs(doc.id, { 'xml:lang': language }, 'attr-xml:lang');
        const known = LANGUAGES.find(([v]) => v === language);
        afterFix(
          index,
          editorT('page.a11y.announce.languageSet', { language: known ? t(known[1]) : language }),
        );
        return;
      }
    }
  };

  // What could not be converted from QTI 2.x is no accessibility problem: it has its own heading.
  const imported = problems.filter((p) => p.ruleId === IMPORT_RULE);
  const others = problems.filter((p) => !A11Y_RULES.has(p.ruleId) && p.ruleId !== IMPORT_RULE);
  // One list, one count: the head counts what the list below shows, the findings and the other problems.
  const counts = {
    errors:
      findings.filter((f) => f.severity === 'error').length +
      others.filter((p) => p.severity === 'error').length,
    warnings:
      findings.filter((f) => f.severity === 'warning').length +
      others.filter((p) => p.severity === 'warning').length,
    tips:
      findings.filter((f) => f.severity === 'tip').length +
      others.filter((p) => p.severity === 'note' && p.todo !== true).length,
    todo: others.filter((p) => p.todo === true).length,
  };
  const headId = `qe-a11y-check-${doc.id}`;

  if (findings.length === 0 && others.length === 0 && imported.length === 0)
    return <ProblemsList emptyText={emptyText} severityLabel={() => ''} problems={[]} />;

  return (
    <>
      {findings.length > 0 || others.length > 0 ? (
        <section ref={root} className="qe-a11y-check" aria-labelledby={headId} data-a11y-check>
          <h3 id={headId} className="qe-a11y-check-head">
            {editorT('page.a11y.check.title')}
            <span className="qe-a11y-check-counts">
              {editorT('page.a11y.check.errors', { n: counts.errors })} ·{' '}
              {editorT('page.a11y.check.warnings', { n: counts.warnings })} ·{' '}
              {editorT('page.a11y.check.tips', { n: counts.tips })}
              {counts.todo > 0 ? (
                <> · {editorT('page.a11y.check.todo', { n: counts.todo })}</>
              ) : null}
            </span>
          </h3>
          {findings.length === 0 && others.length === 0 ? (
            <p className="qe-empty">{editorT('page.a11y.check.none')}</p>
          ) : null}
          {/* One list for the findings and the other problems, so the panel has a single `.qe-problems`. */}
          <ul className="qe-problems">
            {findings.map((finding, index) => {
              const problem = shellProblem(finding);
              const node =
                finding.pos === null || !pmDoc || finding.pos > pmDoc.content.size
                  ? null
                  : pmDoc.nodeAt(finding.pos);
              const object = objectName(finding, doc, node);
              return (
                <li key={finding.id} className="qe-a11y-finding" data-finding={finding.ruleId}>
                  <button
                    type="button"
                    className={`qe-problem qe-sev-${finding.severity}`}
                    data-problem-id={finding.id}
                    onClick={() => {
                      controller.goToProblem(problem);
                    }}
                  >
                    <span className="qe-problem-sev">
                      <SeverityIcon severity={finding.severity} />
                      <span>{sevLabel(t, finding)}</span>
                    </span>
                    <span className="qe-problem-msg">{problem.message}</span>
                    <span className="qe-problem-place">{problem.place}</span>
                  </button>
                  {finding.fixes.length > 0 || finding.blocksExport ? (
                    <div
                      role="group"
                      className="qe-a11y-fixes"
                      aria-label={editorT('page.a11y.check.fixes', { message: problem.message })}
                    >
                      {finding.fixes.map((fix) =>
                        fix === 'setLanguage' ? (
                          <span key={fix} className="qe-a11y-fixes">
                            <label className="qe-sr" htmlFor={`${headId}-lang`}>
                              {editorT('page.a11y.fix.languageLabel')}
                            </label>
                            <select
                              id={`${headId}-lang`}
                              className="qe-input"
                              data-control-id="check.setLanguage"
                              value={language}
                              onChange={(e) => {
                                setLanguage(e.target.value);
                              }}
                            >
                              <option value="">{editorT('page.a11y.fix.languageChoose')}</option>
                              {LANGUAGES.map(([v, key]) => (
                                <option key={v} value={v}>
                                  {t(key)}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              className="qe-btn"
                              disabled={language === ''}
                              aria-label={editorT('page.a11y.fix.setLanguage.name', { object })}
                              data-fix={fix}
                              onClick={() => {
                                run(finding, fix, index);
                              }}
                            >
                              {editorT(FIX_KEY[fix])}
                            </button>
                          </span>
                        ) : (
                          <button
                            key={fix}
                            type="button"
                            className="qe-btn"
                            aria-label={editorT(`${FIX_KEY[fix]}.name` as AppTextKey, { object })}
                            data-fix={fix}
                            onClick={() => {
                              run(finding, fix, index);
                            }}
                          >
                            {editorT(FIX_KEY[fix])}
                          </button>
                        ),
                      )}
                      {finding.blocksExport ? (
                        <span className="qe-a11y-blocks">
                          {editorT('page.a11y.check.blocksExport')}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
            {others.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className={`qe-problem qe-sev-${p.severity}`}
                  data-problem-id={p.id}
                  onClick={() => {
                    controller.goToProblem(p);
                  }}
                >
                  <span className="qe-problem-sev">
                    <SeverityIcon severity={p.severity === 'note' ? 'tip' : p.severity} />
                    <span>{t(severityKey(p))}</span>
                  </span>
                  <span className="qe-problem-msg">{p.message}</span>
                  <span className="qe-problem-place">{p.place}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {imported.length > 0 ? (
        <section
          className="qe-a11y-check"
          aria-labelledby={`${headId}-import`}
          data-import-problems
        >
          <h3 id={`${headId}-import`} className="qe-a11y-check-head">
            {ir('problems.title')}
          </h3>
          <ul className="qe-problems">
            {groupImported(imported).map(({ problem: p, count }) => (
              <li key={p.id} data-count={count}>
                <button
                  type="button"
                  className={`qe-problem qe-sev-${p.severity}`}
                  data-problem-id={p.id}
                  onClick={() => {
                    controller.goToProblem(p);
                  }}
                >
                  <span className="qe-problem-sev">
                    <SeverityIcon severity={p.severity === 'note' ? 'tip' : p.severity} />
                    <span>{t(severityKey(p))}</span>
                  </span>
                  <span className="qe-problem-msg">
                    {p.message}
                    {count > 1 ? ` (${ir('group.count', { count })})` : ''}
                  </span>
                  <span className="qe-problem-place">{p.place}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
