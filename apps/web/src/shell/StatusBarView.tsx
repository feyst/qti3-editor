import { ProblemCounter, StatusBar, StatusSegment, ToolMenuButton } from '@qti3-editor/ui';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LANGUAGES } from './PropertiesPanel';
import { languageTagName } from './contentLanguage';
import { useShell, useShellState } from './context';
import { editorT } from './editorTexts';
import { formatTime } from './controller';
import { computeProblems, countBySeverity } from './problems';
import { usePackageProblemCounts } from './package/problemCounts';
import { activeDoc, type View } from './store';
import { useLayout } from './useNarrow';
import { useXmlDrafts } from './xml/draft';
import { isTestTab } from './test/testDocs';

const VIEWS = ['page', 'structure', 'xml', 'scoring', 'preview'] as const satisfies readonly View[];
const LANG_KEY = {
  'en-GB': 'props.languageOption.enGB',
  'en-US': 'props.languageOption.enUS',
  nl: 'props.languageOption.nl',
  de: 'props.languageOption.de',
  fr: 'props.languageOption.fr',
} as const;

export function StatusBarView() {
  const { t, i18n } = useTranslation();
  const { controller, store } = useShell();
  const pageZoom = useShellState((s) => s.pageZoom);
  const doc = useShellState((s) => activeDoc(s));
  const pkg = useShellState((s) => s.pkg);
  const docs = useShellState((s) => s.docs);
  const scale = useShellState((s) => s.interfaceScale);
  const statusNote = useShellState((s) => s.statusNote);
  const note =
    doc && statusNote?.docId === doc.id && statusNote.edits === doc.edits ? statusNote.text : null;
  // Below 700 px the status bar keeps the problems and the save message; the rest opens from one button.
  const { compact } = useLayout(scale);
  const [open, setOpen] = useState(false);
  const moreId = useId();
  const folded = compact && !open;

  const xmlPending = useXmlDrafts((s) => (doc ? doc.id in s.drafts : false));
  // On the packing list, the sheet and a test the counts are those of the package (one answer in
  // the status bar, the Problems panel and "Not right yet").
  const pc = usePackageProblemCounts(doc);
  const problems = doc && !pc ? computeProblems(doc) : [];
  const own = countBySeverity(problems);
  const errors = pc ? pc.errors : own.errors;
  const warnings = pc ? pc.warnings : own.warnings;
  const todo = pc ? pc.todo : own.todo;
  const showProblems = (severity: 'error' | 'warning') => {
    if (pc) controller.setPanel('problems', true);
    else controller.goToFirstOfSeverity(severity);
  };

  let position = t('status.noDocument');
  if (doc) {
    // Counted among the documents of the same kind: "Shared text 1 of 2" (ux P1-2).
    const kind = pkg?.items.find((i) => i.id === controller.pathOfDoc(doc.id))?.kind ?? 'item';
    const same = pkg?.items.filter((i) => (i.kind ?? 'item') === kind) ?? [];
    const inPackage = same.findIndex((i) => i.id === controller.pathOfDoc(doc.id));
    // A new test or item is not in the package yet: a test counts as a test, after those of the package.
    const positionOutsidePackage = () => {
      const test = isTestTab(doc.id);
      const open = docs.filter((d) => isTestTab(d.id) === test);
      const before = test ? (pkg?.items.filter((i) => i.kind === 'test').length ?? 0) : 0;
      return t(test ? 'status.positionTest' : 'status.position', {
        n: before + open.findIndex((d) => d.id === doc.id) + 1,
        total: before + open.length,
      });
    };
    position =
      doc.view === 'package'
        ? (pkg?.name ?? '')
        : doc.view === 'sharedText' && inPackage < 0
          ? t('status.positionFile') // an included file is not one of the documents (M2)
          : inPackage >= 0
            ? t(
                kind === 'stimulus'
                  ? 'status.positionStimulus'
                  : kind === 'test'
                    ? 'status.positionTest'
                    : 'status.position',
                {
                  n: inPackage + 1,
                  total: same.length,
                },
              )
            : positionOutsidePackage();
  }

  let saveText = '';
  let downloadButton = false;
  if (doc) {
    const st = doc.status;
    switch (st.kind) {
      case 'never':
        saveText = t('status.save.never');
        break;
      case 'saved':
        saveText = st.savedAt
          ? t('status.save.saved', { time: formatTime(st.savedAt) })
          : t('status.save.savedNoTime');
        break;
      case 'dirty':
        // A tab without work of its own is not unsaved, as in Word; the package says so.
        saveText =
          doc.changes === 0 && docs.some((d) => d.id !== doc.id && d.changes > 0)
            ? t('status.save.otherTabs')
            : t(st.kept ? 'status.save.dirty' : 'status.save.dirtyNotKept');
        break;
      case 'partial':
        saveText = t('status.save.partial', {
          time: formatTime(st.savedAt),
          count: st.pendingChanges,
          reason: st.reason ?? '',
        });
        break;
      case 'kept-never':
        saveText =
          st.changes > 0
            ? st.kept
              ? t('status.kept.dirtyNever', { count: st.changes })
              : t('status.save.dirtyNotKept')
            : t('status.kept.never');
        downloadButton = true;
        break;
      case 'kept-dirty':
        saveText = st.kept
          ? t('status.kept.dirty', { count: st.changes, time: formatTime(st.lastDownloadAt) })
          : t('status.save.dirtyNotKept');
        downloadButton = true;
        break;
      case 'kept-clean':
        saveText = t('status.kept.clean', { time: formatTime(st.downloadedAt) });
        break;
    }
  }

  const lang = doc ? doc.attrs['xml:lang'] : null;
  const langKey =
    lang && (LANGUAGES as readonly string[]).includes(lang)
      ? LANG_KEY[lang as keyof typeof LANG_KEY]
      : null;

  return (
    <StatusBar label={t('status.region')}>
      {doc ? (
        <StatusSegment>
          {errors > 0 ? (
            <ProblemCounter
              kind="error"
              hint={t('status.problemsHint')}
              label={t('status.errors', { count: errors })}
              onPress={() => {
                showProblems('error');
              }}
            />
          ) : null}
          {warnings > 0 ? (
            <ProblemCounter
              kind="warning"
              hint={t('status.problemsHint')}
              label={t('status.warnings', { count: warnings })}
              onPress={() => {
                showProblems('warning');
              }}
            />
          ) : null}
          {doc.page.checkFailed ? (
            <ProblemCounter
              kind="error"
              hint={t('status.problemsHint')}
              label={editorT('page.checkFailed')}
              onPress={() => {
                controller.setPanel('problems', true);
              }}
            />
          ) : null}
          {todo > 0 ? (
            <ProblemCounter
              kind="note"
              hint={t('status.problemsHint')}
              label={t('status.todo', { count: todo })}
              onPress={() => {
                controller.setPanel('problems', true);
              }}
            />
          ) : null}
          {errors + warnings + todo === 0 && !pc?.pending && !doc.page.checkFailed ? (
            <ProblemCounter
              kind="none"
              hint={t('status.problemsHint')}
              label={t('status.noProblems')}
              onPress={() => {
                controller.setPanel('problems', true);
              }}
            />
          ) : null}
        </StatusSegment>
      ) : null}
      <StatusSegment grow>
        <span role="status" aria-live="polite" data-save-status>
          {saveText}
        </span>
        {note ? <span data-status-note>{note}</span> : null}
        {xmlPending ? <span data-xml-pending>{editorT('xmlEdit.pending')}</span> : null}
        {downloadButton ? (
          <button type="button" className="qe-linkbtn" onClick={() => void controller.save()}>
            {t('status.download')}
          </button>
        ) : null}
      </StatusSegment>
      {compact ? (
        <StatusSegment>
          <button
            type="button"
            className="qe-linkbtn"
            aria-expanded={open}
            aria-controls={moreId}
            data-status-more
            onClick={() => {
              setOpen(!open);
            }}
          >
            {t('status.more')}
          </button>
        </StatusSegment>
      ) : null}
      <div id={moreId} className="qe-status-more" hidden={folded}>
        <StatusSegment>{position}</StatusSegment>
        {doc && lang ? (
          <StatusSegment>
            {/* The language of the document, named in the language of the app. */}
            {langKey && i18n.language.startsWith('en') ? t(langKey) : languageTagName(lang)}
          </StatusSegment>
        ) : null}
        <StatusSegment>
          <div role="group" aria-label={t('status.views')} className="qe-segment">
            {VIEWS.map((view) => (
              <button
                key={view}
                type="button"
                // ---- 8 test, 9 shared: an outline or the package sheet only ----
                disabled={
                  !doc ||
                  doc.view === 'test' ||
                  doc.view === 'shared' ||
                  doc.view === 'sharedText' ||
                  doc.view === 'package'
                } // ---- 10 package ----
                aria-pressed={doc?.view === view}
                onClick={() => {
                  controller.setView(view);
                }}
              >
                {t(`status.view.${view}`)}
              </button>
            ))}
          </div>
        </StatusSegment>
        <StatusSegment>
          <ToolMenuButton
            label={t('status.pageZoom', { percent: Math.round(pageZoom * 100) })}
            text={t('status.pageZoom', { percent: Math.round(pageZoom * 100) })}
            controlId="status.pageZoom"
            items={[0.75, 1, 1.25, 1.5, 2].map((z) => ({
              id: String(z),
              label: `${String(z * 100)}%`,
              onAction: () => {
                store.getState().set({ pageZoom: z });
              },
            }))}
          />
        </StatusSegment>
      </div>
    </StatusBar>
  );
}
