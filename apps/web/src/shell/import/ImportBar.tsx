import { useRegion } from '@qti3-editor/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ImportMessage } from '@qti3-editor/qti-import';
import { useShell, useShellState } from '../context';
import type { Doc } from '../store';
import {
  barSummary,
  countsOf,
  groupMessages,
  itemLabels,
  orderItemLines,
  levelLabel,
  plainOf,
  reportAsJson,
  reportAsText,
  sumCounts,
  toCheck,
  whereOf,
} from './report';
import { openOfDoc, useOpenInPackage } from './live';
import { barKey, useImports, type ImportedPackage } from './state';
import { ir } from './texts';
import { i18n } from '../../i18n';
import './import.css';

const ITEM_VIEWS = new Set(['page', 'xml', 'structure', 'preview', 'scoring']);

/**
 * The bar above a document that was converted from QTI 2.x (ADR 0063), like the bar Word shows on a
 * converted document: where it came from, what was changed and what needs a look, with the details
 * one click away and, for each part that could not be converted, a way to the place on the page.
 */
export function ImportBar({ doc }: { doc: Doc }) {
  const { controller } = useShell();
  const context = controller.importContextOf(doc.id);
  const entry = useImports((s) => (context ? s.byKey[context.key] : undefined));
  const dismissed = useImports((s) => s.dismissed);
  if (!context || !entry) return null;
  if (doc.view === 'package') {
    if (dismissed[barKey(context.key, '')]) return null;
    return <PackageBar doc={doc} entry={entry} keyOf={context.key} />;
  }
  if (!ITEM_VIEWS.has(doc.view) || !entry.reports[context.path]) return null;
  if (dismissed[barKey(context.key, context.path)]) return null;
  return <ItemBar doc={doc} entry={entry} keyOf={context.key} path={context.path} />;
}

/** Announced once per bar, when it first shows (the bar is not a live region: a reader hears nothing otherwise). */
const announced = new Set<string>();

/**
 * The bar is a region of its own in the F6 ring (between the package and the document), and its
 * first sentence is announced when it first shows, as Word reads out its message bars.
 */
function useBar(
  ref: React.RefObject<HTMLElement | null>,
  id: string,
  /** `null` while the bar's counts are not in yet: nothing is said before they are. */
  sentence: string | null,
): void {
  const { controller } = useShell();
  useRegion({ id: 'import-bar', order: 3.5 }, ref);
  useEffect(() => {
    if (sentence === null || announced.has(id)) return undefined;
    // After the focus has moved into the document: that announces the tab and the position first.
    // The counts of the bar arrive a moment after the bar shows (the page finds its markers), so
    // the sentence is said once it has stood still for that long, never the first, empty one.
    const timer = window.setTimeout(() => {
      announced.add(id);
      controller.announce(sentence);
    }, 600);
    return () => {
      window.clearTimeout(timer);
    };
  }, [id, sentence, controller]);
}

const barTitle = (entry: ImportedPackage): string =>
  entry.version === null ? ir('bar.titleAny') : ir('bar.title', { version: entry.version });

function Title({ entry }: { entry: ImportedPackage }) {
  return <strong>{barTitle(entry)}</strong>;
}

function Actions({
  open,
  onToggle,
  text,
  json,
  onDismiss,
  area,
  near,
}: {
  open: boolean;
  onToggle: () => void;
  text: () => string;
  json: () => string;
  onDismiss: () => void;
  area: string;
  /** Where the original file is: Save report starts in its folder. */
  near: string | null;
}) {
  const { controller } = useShell();
  return (
    <div className="qe-import-actions">
      <button
        type="button"
        className="qe-btn"
        data-import-details
        aria-expanded={open}
        aria-controls={`qe-import-details-${area}`}
        onClick={onToggle}
      >
        {open ? ir('hideDetails') : ir('details')}
      </button>
      <button
        type="button"
        className="qe-btn"
        data-import-copy
        onClick={() => {
          void navigator.clipboard
            .writeText(text())
            .then(() => {
              controller.announce(ir('copied'));
            })
            .catch(() => undefined);
        }}
      >
        {ir('copy')}
      </button>
      <button
        type="button"
        className="qe-btn"
        data-import-save
        onClick={() => {
          void controller.saveReport({
            suggestedName: `${ir('file.name')}.txt`,
            near,
            filters: [
              { name: ir('file.txt'), extensions: ['txt'] },
              { name: ir('file.json'), extensions: ['json'] },
            ],
            text: (extension) => (extension === 'json' ? json() : text()),
          });
        }}
      >
        {ir('save')}
      </button>
      <button type="button" className="qe-btn" data-import-dismiss onClick={onDismiss}>
        {ir('dismiss')}
      </button>
    </div>
  );
}

function MessageList({
  messages,
  onShow,
  label,
  names,
}: {
  messages: readonly ImportMessage[];
  names: boolean;
  onShow?: (m: ImportMessage) => void;
  label: string;
}) {
  if (messages.length === 0) return <p>{ir('noMessages')}</p>;
  return (
    <ul className="qe-import-list" aria-label={label}>
      {groupMessages(messages).map((g, n) => {
        const m = g.message;
        const where = whereOf(g);
        return (
          <li
            key={n}
            data-import-message
            data-level={m.level}
            data-code={m.code}
            data-count={g.count}
          >
            <span className="qe-import-level" data-level={m.level}>
              {levelLabel(m.level)}:
            </span>{' '}
            {plainOf(m)}
            {names && m.text !== plainOf(m) ? (
              <span className="qe-import-technical" data-import-technical>
                {' '}
                ({m.text})
              </span>
            ) : null}
            {where === '' ? null : <span className="qe-import-where"> ({where})</span>}
            {onShow && m.level === 'error' ? (
              <>
                {' '}
                <button
                  type="button"
                  className="qe-linkbtn"
                  data-import-show
                  onClick={() => {
                    onShow(m);
                  }}
                >
                  {ir('showOnPage')}
                </button>
              </>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** Whether the document has been saved since it was brought in (the status bar says "Saved"). */
function hasBeenSaved(doc: Doc): boolean {
  const s = doc.status;
  return s.kind === 'saved' || s.kind === 'partial' || (s.kind === 'dirty' && s.savedAt !== null);
}

function ItemBar({
  doc,
  entry,
  keyOf,
  path,
}: {
  doc: Doc;
  entry: ImportedPackage;
  keyOf: number;
  path: string;
}) {
  const { controller } = useShell();
  const saved = hasBeenSaved(doc);
  const docId = doc.id;
  const [open, setOpen] = useState(false);
  const names = useShellState((s) => s.showQtiNames);
  const report = entry.reports[path];
  const counts = report ? countsOf(report) : { changed: 0, attention: 0 };
  const now = openOfDoc(doc);
  const draft = entry.drafts.includes(path);
  const elsewhere = useOpenInPackage(doc, true).ofPackage.get(path);
  const summary = barSummary(counts.changed, now, elsewhere, toCheck(report));
  // A part that is not converted is taken away from the page: its message goes with it.
  const messages = useMemo(
    () => (report?.messages ?? []).filter((m) => m.level !== 'error' || now.errors > 0),
    [report, now.errors],
  );
  const ref = useRef<HTMLElement>(null);
  useBar(ref, `${String(keyOf)}:${path}`, `${barTitle(entry)} ${summary}`);
  if (!report) return null;
  return (
    <section
      ref={ref}
      tabIndex={-1}
      className="qe-import-bar"
      data-import-bar="item"
      aria-label={ir('bar.label')}
      data-attention={now.errors + now.warnings > 0 ? 'true' : 'false'}
    >
      <p className="qe-import-line">
        <Title entry={entry} /> {summary} {draft ? ir('bar.draft') : ''}{' '}
        {ir(saved ? 'bar.savedHint' : 'bar.saveHint')}
        {elsewhere ? (
          <>
            {' '}
            <button
              type="button"
              className="qe-linkbtn"
              data-import-not-right
              onClick={() => {
                controller.openPackageList();
              }}
            >
              {ir('showNotRight')}
            </button>
          </>
        ) : null}
      </p>
      <Actions
        area={docId}
        near={entry.sourceLocation ?? null}
        open={open}
        onToggle={() => {
          setOpen(!open);
        }}
        text={() => reportAsText(entry, path, names)}
        json={() => reportAsJson(entry, path)}
        onDismiss={() => {
          useImports.getState().dismiss(keyOf, path);
          controller.announce(ir('dismissed'));
          controller.focusDocument();
        }}
      />
      {open ? (
        <div id={`qe-import-details-${docId}`} className="qe-import-details">
          {now.errors + now.warnings > 0 ? (
            <p data-import-where-open>
              {ir('whereOpen')}{' '}
              <button
                type="button"
                className="qe-linkbtn"
                onClick={() => {
                  controller.setPanel('problems', true);
                }}
              >
                {ir('showProblems')}
              </button>
            </p>
          ) : null}
          <MessageList
            names={names}
            label={ir('messages')}
            messages={messages}
            onShow={(m) => {
              controller.showImportMarker(path, ir('marker', { text: plainOf(m) }));
            }}
          />
        </div>
      ) : null}
    </section>
  );
}

/** "2 errors, 1 warning"; '' when nothing is open. */
const openCounts = ({ errors, warnings }: { errors: number; warnings: number }): string =>
  [
    errors > 0 ? i18n.t('status.errors', { count: errors }) : '',
    warnings > 0 ? i18n.t('status.warnings', { count: warnings }) : '',
  ]
    .filter((part) => part !== '')
    .join(', ');

const sumOpen = (list: readonly { errors: number; warnings: number }[]) => ({
  errors: list.reduce((n, c) => n + c.errors, 0),
  warnings: list.reduce((n, c) => n + c.warnings, 0),
});

function PackageBar({ doc, entry, keyOf }: { doc: Doc; entry: ImportedPackage; keyOf: number }) {
  const { controller } = useShell();
  const saved = hasBeenSaved(doc);
  const pkg = useShellState((s) => s.pkg);
  const names = useShellState((s) => s.showQtiNames);
  const [open, setOpen] = useState(false);
  const paths = Object.keys(entry.reports);
  const none = { changed: 0, attention: 0 };
  const countsAt = (p: string) => {
    const r = entry.reports[p];
    return r ? countsOf(r) : none;
  };
  const { now, byPath: openByPath, general: ofNoFile, ready } = useOpenInPackage(doc);
  const total = sumCounts([
    ...paths.map(countsAt),
    ...(entry.manifest ? [countsOf(entry.manifest)] : []),
  ]);
  const drafts = paths.filter((p) => entry.drafts.includes(p)).length;
  const check = [...paths.map((p) => entry.reports[p]), entry.manifest].reduce(
    (n, r) => n + toCheck(r),
    0,
  );
  const known = new Set(pkg?.items.map((i) => i.id));
  const ref = useRef<HTMLElement>(null);
  useBar(
    ref,
    `${String(keyOf)}:`,
    ready ? `${barTitle(entry)} ${barSummary(total.changed, now, undefined, check)}` : null,
  );
  const titles = new Map(pkg?.items.map((i) => [i.id, i.title]));
  const isTest = (p: string) => pkg?.items.find((i) => i.id === p)?.kind === 'test';
  // What is open in the package itself and in files that have no line in the list (H2).
  const general = sumOpen([
    ofNoFile,
    ...[...openByPath].filter(([p]) => !paths.includes(p)).map(([, c]) => c),
  ]);
  // A document is called by its title, not by the file it is in (woordenlijst, regel 4).
  const labels = itemLabels(paths.map((p) => [p, titles.get(p) ?? p] as const));
  // What is open is the count of the status bar and "Not right yet", not the converter's own.
  const lines = orderItemLines(
    paths.map((path) => ({
      path,
      name: labels.get(path) ?? path,
      changed: countsAt(path).changed,
      errors: openByPath.get(path)?.errors ?? 0,
      warnings: openByPath.get(path)?.warnings ?? 0,
    })),
  );
  return (
    <section
      ref={ref}
      tabIndex={-1}
      className="qe-import-bar"
      data-import-bar="package"
      aria-label={ir('bar.label')}
      data-attention={now.errors + now.warnings > 0 ? 'true' : 'false'}
    >
      <p className="qe-import-line">
        <Title entry={entry} /> {barSummary(total.changed, ready ? now : null, undefined, check)}{' '}
        {drafts > 0 ? ir('bar.draft') : ''} {ir(saved ? 'bar.savedHint' : 'bar.saveHint')}
      </p>
      <Actions
        area="package"
        near={entry.sourceLocation ?? null}
        open={open}
        onToggle={() => {
          setOpen(!open);
        }}
        text={() => reportAsText(entry, undefined, names)}
        json={() => reportAsJson(entry)}
        onDismiss={() => {
          useImports.getState().dismiss(keyOf, '');
          controller.announce(ir('dismissed'));
          controller.focusDocument();
        }}
      />
      {open ? (
        <div id="qe-import-details-package" className="qe-import-details">
          <h3>{ir('package.items')}</h3>
          <ul className="qe-import-list" aria-label={ir('package.items')}>
            {lines.map(({ path, name, changed, errors, warnings }) => {
              // A file that is no document (data of the adaptive engine, say) says what was done with
              // it instead of a count: "1 changed" tells a teacher nothing about a file like that.
              const said = known.has(path)
                ? ''
                : groupMessages(entry.reports[path]?.messages ?? [])
                    .map((g) => plainOf(g.message))
                    .join(' ');
              const counts = [
                changed > 0 ? ir('package.itemChanged', { count: changed }) : '',
                openCounts({ errors, warnings }),
              ]
                .filter((part) => part !== '')
                .join(', ');
              return (
                <li key={path} data-import-item={path}>
                  {said !== ''
                    ? ir('package.item', { name, counts: said })
                    : counts === ''
                      ? ir('package.itemNone', { name })
                      : ir('package.item', { name, counts })}
                  {known.has(path) ? (
                    <>
                      {' '}
                      <button
                        type="button"
                        className="qe-linkbtn"
                        data-import-open={path}
                        aria-label={ir(isTest(path) ? 'openTestNamed' : 'openItemNamed', { name })}
                        onClick={() => {
                          controller.showImportMarker(path, null);
                        }}
                      >
                        {ir(isTest(path) ? 'openTest' : 'openItem')}
                      </button>
                    </>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {general.errors + general.warnings > 0 ? (
            <p data-import-general>{ir('package.manifestOpen', { counts: openCounts(general) })}</p>
          ) : null}
          {entry.manifest && entry.manifest.messages.length > 0 ? (
            <>
              <h3>{ir('package.manifest')}</h3>
              <MessageList
                names={names}
                label={ir('package.manifest')}
                messages={entry.manifest.messages}
              />
            </>
          ) : null}
          {entry.omitted.length > 0 ? (
            <>
              <h3>{ir('package.left')}</h3>
              <ul className="qe-import-list" aria-label={ir('package.left')}>
                {entry.omitted.map((id) => (
                  <li key={id}>{id}</li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
