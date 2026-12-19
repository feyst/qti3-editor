import { useMemo, useState } from 'react';
import type { ImportMessage } from '@qti3-editor/qti-import';
import { useShell, useShellState } from '../context';
import type { Doc } from '../store';
import { countsOf, levelLabel, reportAsJson, reportAsText, sumCounts, summaryOf } from './report';
import { barKey, useImports, type ImportedPackage } from './state';
import { ir } from './texts';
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
    return <PackageBar entry={entry} keyOf={context.key} />;
  }
  if (!ITEM_VIEWS.has(doc.view) || !entry.reports[context.path]) return null;
  if (dismissed[barKey(context.key, context.path)]) return null;
  return <ItemBar docId={doc.id} entry={entry} keyOf={context.key} path={context.path} />;
}

function Title({ entry }: { entry: ImportedPackage }) {
  return (
    <strong>
      {entry.version === null ? ir('bar.titleAny') : ir('bar.title', { version: entry.version })}
    </strong>
  );
}

function Actions({
  open,
  onToggle,
  text,
  json,
  onDismiss,
  area,
}: {
  open: boolean;
  onToggle: () => void;
  text: () => string;
  json: () => string;
  onDismiss: () => void;
  area: string;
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
            suggestedName: ir('file.name'),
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
}: {
  messages: readonly ImportMessage[];
  onShow?: (m: ImportMessage) => void;
  label: string;
}) {
  if (messages.length === 0) return <p>{ir('noMessages')}</p>;
  return (
    <ul className="qe-import-list" aria-label={label}>
      {messages.map((m, n) => (
        <li key={n} data-import-message data-level={m.level} data-code={m.code}>
          <span className="qe-import-level" data-level={m.level}>
            {levelLabel(m.level)}:
          </span>{' '}
          {m.text}
          {m.line === undefined ? null : (
            <span className="qe-import-where"> ({ir('line', { line: m.line })})</span>
          )}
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
      ))}
    </ul>
  );
}

function ItemBar({
  docId,
  entry,
  keyOf,
  path,
}: {
  docId: string;
  entry: ImportedPackage;
  keyOf: number;
  path: string;
}) {
  const { controller } = useShell();
  const [open, setOpen] = useState(false);
  const report = entry.reports[path];
  const counts = report ? countsOf(report) : { changed: 0, attention: 0 };
  const draft = entry.drafts.includes(path);
  const messages = useMemo(() => report?.messages ?? [], [report]);
  if (!report) return null;
  return (
    <section
      className="qe-import-bar"
      data-import-bar="item"
      aria-label={ir('bar.label')}
      data-attention={counts.attention > 0 ? 'true' : 'false'}
    >
      <p className="qe-import-line">
        <Title entry={entry} /> {summaryOf(counts)} {draft ? ir('bar.draft') : ''}{' '}
        {ir('bar.saveHint')}
      </p>
      <Actions
        area={docId}
        open={open}
        onToggle={() => {
          setOpen(!open);
        }}
        text={() => reportAsText(entry, path)}
        json={() => reportAsJson(entry, path)}
        onDismiss={() => {
          useImports.getState().dismiss(keyOf, path);
          controller.announce(ir('dismissed'));
          controller.focusDocument();
        }}
      />
      {open ? (
        <div id={`qe-import-details-${docId}`} className="qe-import-details">
          <MessageList
            label={ir('messages')}
            messages={messages}
            onShow={(m) => {
              controller.showImportMarker(path, ir('marker', { text: m.text }));
            }}
          />
        </div>
      ) : null}
    </section>
  );
}

function PackageBar({ entry, keyOf }: { entry: ImportedPackage; keyOf: number }) {
  const { controller } = useShell();
  const pkg = useShellState((s) => s.pkg);
  const [open, setOpen] = useState(false);
  const paths = Object.keys(entry.reports);
  const none = { changed: 0, attention: 0 };
  const countsAt = (p: string) => {
    const r = entry.reports[p];
    return r ? countsOf(r) : none;
  };
  const total = sumCounts([
    ...paths.map(countsAt),
    ...(entry.manifest ? [countsOf(entry.manifest)] : []),
  ]);
  const drafts = paths.filter((p) => entry.drafts.includes(p)).length;
  const known = new Set(pkg?.items.map((i) => i.id));
  return (
    <section
      className="qe-import-bar"
      data-import-bar="package"
      aria-label={ir('bar.label')}
      data-attention={total.attention > 0 ? 'true' : 'false'}
    >
      <p className="qe-import-line">
        <Title entry={entry} /> {summaryOf(total)} {drafts > 0 ? ir('bar.draft') : ''}{' '}
        {ir('bar.saveHint')}
      </p>
      <Actions
        area="package"
        open={open}
        onToggle={() => {
          setOpen(!open);
        }}
        text={() => reportAsText(entry)}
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
            {paths.map((path) => {
              const c = countsAt(path);
              return (
                <li key={path} data-import-item={path}>
                  {c.changed === 0 && c.attention === 0
                    ? ir('package.itemNone', { path })
                    : ir('package.item', {
                        path,
                        changed: c.changed,
                        attention: c.attention,
                      })}
                  {known.has(path) ? (
                    <>
                      {' '}
                      <button
                        type="button"
                        className="qe-linkbtn"
                        data-import-open={path}
                        onClick={() => {
                          controller.showImportMarker(path, null);
                        }}
                      >
                        {c.attention > 0 ? ir('showOnPage') : ir('openItem')}
                      </button>
                    </>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {entry.manifest && entry.manifest.messages.length > 0 ? (
            <>
              <h3>{ir('package.manifest')}</h3>
              <MessageList label={ir('package.manifest')} messages={entry.manifest.messages} />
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
