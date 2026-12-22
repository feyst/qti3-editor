import { useRegion } from '@qti3-editor/ui';
import { useRef, useState } from 'react';
import type { PasteSummary } from '@qti3-editor/editor';
import { useShell } from './context';
import { editorT } from './editorTexts';
import type { Doc } from './store';

const translateLine = (line: { key: string; params: Record<string, string | number> }): string => {
  const params = { ...line.params };
  // The source of the headline is itself a key.
  const source = params['source'];
  if (typeof source === 'string' && source.startsWith('editor.paste.')) {
    params['source'] = editorT(source);
  }
  return editorT(line.key, params);
};

function Details({ summary }: { summary: PasteSummary }) {
  return (
    <details className="qe-details">
      <summary>{editorT('page.pasteDetails')}</summary>
      <ul>
        {summary.details.map((line) => (
          <li key={`${line.group}-${line.key}-${JSON.stringify(line.params)}`}>
            {translateLine(line)} ({line.count})
          </li>
        ))}
      </ul>
    </details>
  );
}

/** The paste report above the page (vlak.md section 7.4): a region that stays until OK. */
export function PasteBar({ doc }: { doc: Doc }) {
  const { controller } = useShell();
  const report = doc.page.pasteReport;
  const [dismissed, setDismissed] = useState<unknown>(null);
  const ref = useRef<HTMLElement>(null);
  // The announcement says "Report above the page (F6)": F6 has to stop here, after the import bar.
  useRegion({ id: 'paste-bar', order: 3.7 }, ref);
  if (!report || dismissed === report) return null;
  const editor = () => controller.page.editor(doc.id);
  const close = () => {
    editor()?.dismissPasteReport();
    setDismissed(report);
    controller.focusDocument();
  };
  return (
    <section
      ref={ref}
      className="qe-pastebar"
      role="region"
      aria-label={editorT('page.pasteReport')}
      data-region-paste
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          close();
        }
      }}
    >
      <p>{report.summary.lines.map(translateLine).join(' ')}</p>
      <Details summary={report.summary} />
      <div className="qe-pastebar-actions">
        {report.needDescription > 0 ? (
          <button
            type="button"
            className="qe-btn"
            onClick={() => {
              controller.goToFirstOfRule('ALT-01');
            }}
          >
            {editorT('page.pasteDescribe')}
          </button>
        ) : null}
        <button
          type="button"
          className="qe-btn"
          onClick={() => {
            editor()?.run('paste.keepTextOnly');
          }}
        >
          {editorT('page.pasteKeepTextOnly')}
        </button>
        {report.canUndo ? (
          <button
            type="button"
            className="qe-btn"
            onClick={() => {
              editor()?.undoPaste();
              controller.focusDocument();
            }}
          >
            {editorT('page.pasteUndo')}
          </button>
        ) : null}
        <button type="button" className="qe-btn" onClick={close}>
          {editorT('page.pasteOk')}
        </button>
      </div>
    </section>
  );
}
