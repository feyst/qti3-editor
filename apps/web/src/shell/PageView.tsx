import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useShell, useShellState } from './context';
import { editorT } from './editorTexts';
import { ProblemMargin } from './margin/ProblemMargin';
import { ObjectMenu } from './ObjectMenu';
import { ReadAloudBar } from './a11y/ReadAloud'; // ---- a11y speech ----
import { PageDialogs } from './PageDialogs';
import { PasteBar } from './PasteBar';
import { FindBar } from './find/FindBar';
import { ShowBar } from './ShowBar';
import { activeDoc, type Doc } from './store';
import { WhoSeesPanel } from './feedback/WhoSeesPanel'; // ---- 5 feedback ----
import { DrawsPanel } from './template/DrawsPanel'; // ---- 6 template ----
import { ModalFeedbackPanel } from './feedback/ModalFeedbackPanel'; // ---- 5 feedback ----
import { SharedHeads } from './shared/SharedHeads'; // ---- 9 shared ----
import { useHeadStore } from './shared/headState'; // ---- 9 shared ----

/**
 * The item page (vlak.md): one ProseMirror view for the item body. The editor lives in the
 * controller's page host; this component only gives it a place and the chrome around it
 * (Show as, the paste report, the formula and picture dialogs).
 */
export function PageView({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const { controller } = useShell();
  const hostRef = useRef<HTMLDivElement>(null);
  const barsRef = useRef<HTMLDivElement>(null);
  const id = doc.id;
  // ---- 9 shared ---- while a shared text of this question is edited, the question is inert
  const inHead = useHeadStore((s) => s.editing?.docId === id);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return undefined;
    controller.page.mount(id, el);
    return () => {
      controller.page.unmount(id);
    };
  }, [controller, id]);

  // Show hidden is a state of the document; the page follows it, also after it was mounted again.
  const showHidden = doc.page.showHidden;
  useEffect(() => {
    controller.page.editor(id)?.setShowHidden(showHidden);
  }, [controller, id, showHidden]);

  // What sticks to the top of the document, so that scrolling something into view stays below it.
  useEffect(() => {
    const bars = barsRef.current;
    const scroller = bars?.closest<HTMLElement>('.qe-doc');
    if (!bars || !scroller || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => {
      scroller.style.setProperty('--qe-pagebars-h', `${String(bars.offsetHeight)}px`);
    });
    observer.observe(bars);
    return () => {
      observer.disconnect();
      scroller.style.removeProperty('--qe-pagebars-h');
    };
  }, []);

  return (
    <div className="qe-pageview">
      <div ref={barsRef} className="qe-pagebars">
        <FindBar doc={doc} />
        <ShowBar doc={doc} />
        <PasteBar doc={doc} />
        <ReadAloudBar doc={doc} />
      </div>
      <p id="qe-page-help" className="qe-sr">
        {editorT('page.keyboardHelp')}
      </p>
      <SharedHeads doc={doc} /> {/* ---- 9 shared ---- */}
      <div className="qe-page-row">
        <article className="qe-page" aria-label={t('doc.paragraphLabel')} inert={inHead}>
          <div ref={hostRef} className="qe-sheet-host" />
        </article>
        <ProblemMargin doc={doc} />
      </div>
      <DrawsPanel doc={doc} />
      <ModalFeedbackPanel doc={doc} />
      <WhoSeesPanel doc={doc} /> {/* ---- 5 feedback (ADR 0042) ---- */}
      <PageDialogs doc={doc} />
      <ObjectMenu doc={doc} />
    </div>
  );
}

export function usePageDoc(): Doc | null {
  return useShellState((s) => activeDoc(s));
}
