import { useShell } from './context';
import { editorT } from './editorTexts';
import { AUTHOR, type Situation } from '@qti3-editor/editor';
import type { Doc } from './store';

/** "Show as" list, the margin switch and the fixed banner outside Author (vlak.md section 8). */
export function ShowBar({ doc }: { doc: Doc }) {
  const { controller } = useShell();
  const { situation, situations, margin, showHidden } = doc.page;
  const label = (s: Situation) => controller.page.situationLabel(s);
  const author = situation.kind === 'author';
  return (
    <div className="qe-showbar">
      <div className="qe-showbar-row">
        <label className="qe-showbar-label">
          <span>{editorT('page.showAs')}</span>
          <select
            className="qe-input qe-showas"
            data-control-id="page.showAs"
            value={situation.key}
            onChange={(e) => {
              const next = situations.find((s) => s.key === e.target.value) ?? AUTHOR;
              controller.page.setSituation(doc.id, next);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && !author) {
                e.preventDefault();
                controller.page.setSituation(doc.id, AUTHOR);
              }
            }}
          >
            {situations.map((s) => (
              <option key={s.key} value={s.key}>
                {label(s)}
              </option>
            ))}
          </select>
        </label>
        <label className="qe-showbar-margin">
          <input
            type="checkbox"
            className="qe-checkbox"
            data-control-id="page.margin"
            checked={margin}
            onChange={(e) => {
              controller.page.setMargin(doc.id, e.target.checked);
            }}
          />
          <span>{editorT('page.margin')}</span>
        </label>
        <label className="qe-showbar-margin">
          <input
            type="checkbox"
            className="qe-checkbox"
            data-control-id="page.showHidden"
            aria-keyshortcuts="Control+Shift+8"
            checked={showHidden}
            onChange={() => {
              controller.toggleShowHidden();
            }}
          />
          <span>{editorT('page.showHidden')}</span>
        </label>
      </div>
      {!author ? (
        <div className="qe-banner" role="note" data-show-banner>
          <span>{editorT('page.showBanner', { situation: label(situation) })}</span>
          <button
            type="button"
            className="qe-btn"
            onClick={() => {
              controller.page.setSituation(doc.id, AUTHOR);
              controller.focusDocument();
            }}
          >
            {editorT('page.showEverything')}
          </button>
        </div>
      ) : null}
    </div>
  );
}
