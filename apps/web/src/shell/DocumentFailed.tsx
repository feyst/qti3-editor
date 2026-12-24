import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

/** What a tab shows when its document could not be drawn: what happened and what can still be done. */
export function DocumentFailed({
  onOpenXml,
  onClose,
}: {
  /** Absent when this document has no XML view, or the XML view itself failed. */
  onOpenXml?: (() => void) | undefined;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  // The focus was in the part that is gone.
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <div ref={ref} className="qe-doc-failed" role="alert" tabIndex={-1}>
      <h3>{t('documentFailed.title')}</h3>
      <p>{t('documentFailed.what')}</p>
      <p>{t('documentFailed.kept')}</p>
      <p>
        {onOpenXml ? (
          <button type="button" className="qe-btn" onClick={onOpenXml}>
            {t('documentFailed.openXml')}
          </button>
        ) : null}{' '}
        <button type="button" className="qe-btn" onClick={onClose}>
          {t('documentFailed.close')}
        </button>
      </p>
    </div>
  );
}
