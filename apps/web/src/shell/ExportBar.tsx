import { useRegion } from '@qti3-editor/ui';
import { useRef } from 'react';
import { useShell, useShellState } from './context';
import { editorT } from './editorTexts';

/**
 * What "Export for delivery…" did, above the page until it is put away: the file name, where it went
 * and, on the desktop, "Show in folder". The same sentence is announced when the export ends.
 */
export function ExportBar() {
  const { controller, env } = useShell();
  const done = useShellState((s) => s.exportDone);
  const ref = useRef<HTMLElement>(null);
  // F6 stops here, after the paste report.
  useRegion({ id: 'export-bar', order: 3.8 }, ref);
  if (!done) return null;
  const canShow = env.runtime === 'tauri' && done.path !== null;
  return (
    <section
      ref={ref}
      className="qe-pastebar"
      role="region"
      aria-label={editorT('page.export.bar')}
      data-export-bar
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          controller.dismissExportDone();
        }
      }}
    >
      <p>
        {done.path === null
          ? editorT('page.export.barDownloaded', { name: done.fileName })
          : editorT('page.export.barDone', { name: done.fileName, place: done.path })}
      </p>
      <div className="qe-pastebar-actions">
        {canShow ? (
          <button
            type="button"
            className="qe-btn"
            data-export-show
            onClick={() => {
              void controller.showExportedFile();
            }}
          >
            {editorT('page.export.show')}
          </button>
        ) : null}
        <button
          type="button"
          className="qe-btn"
          data-export-ok
          onClick={() => {
            controller.dismissExportDone();
          }}
        >
          {editorT('page.export.ok')}
        </button>
      </div>
    </section>
  );
}
