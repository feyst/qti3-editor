import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useShell, useShellState } from './context';
import { editorT } from './editorTexts';
import { ObjectMenu } from './ObjectMenu';
import { PageDialogs } from './PageDialogs';
import { PasteBar } from './PasteBar';
import { ShowBar } from './ShowBar';
import { activeDoc, type Doc } from './store';

/**
 * The item page (vlak.md): one ProseMirror view for the item body. The editor lives in the
 * controller's page host; this component only gives it a place and the chrome around it
 * (Show as, the paste report, the formula and picture dialogs).
 */
export function PageView({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const { controller } = useShell();
  const hostRef = useRef<HTMLDivElement>(null);
  const id = doc.id;

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return undefined;
    controller.page.mount(id, el);
    return () => {
      controller.page.unmount(id);
    };
  }, [controller, id]);

  return (
    <div className="qe-pageview">
      <div className="qe-pagebars">
        <ShowBar doc={doc} />
        <PasteBar doc={doc} />
      </div>
      <p id="qe-page-help" className="qe-sr">
        {editorT('page.keyboardHelp')}
      </p>
      <article className="qe-page" aria-label={t('doc.paragraphLabel')}>
        <div ref={hostRef} className="qe-sheet-host" />
      </article>
      <PageDialogs doc={doc} />
      <ObjectMenu doc={doc} />
    </div>
  );
}

export function usePageDoc(): Doc | null {
  return useShellState((s) => activeDoc(s));
}
