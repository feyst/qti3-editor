import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useShell } from './context';

/**
 * A part of the app that loads on demand (`lazyViews.tsx`, the XML editor) did not load, also not
 * on the second try: on the web after a new release removed the old files, or without a
 * connection. Try again loads it once more; Close leaves the place empty. The XML editor shows it
 * inline, in its own place.
 */
export function LoadFailed({
  onRetry,
  inline = false,
}: {
  onRetry: () => void;
  /** In the place of the part itself (the XML editor in its view or dialog), not as a dialog. */
  inline?: boolean;
}) {
  const { t } = useTranslation();
  const { env } = useShell();
  const [closed, setClosed] = useState(false);
  if (inline)
    return (
      <div className="qe-xml-conflict" role="alert" data-load-failed>
        <span>{t('loadFailed.text')}</span>
        <button type="button" className="qe-btn" onClick={onRetry}>
          {t('loadFailed.retry')}
        </button>
      </div>
    );
  if (closed) return null;
  const close = () => {
    setClosed(true);
  };
  const buttons: DialogButton[] = [
    {
      id: 'retry',
      label: t('loadFailed.retry'),
      role: 'default',
      onPress: onRetry,
      keepOpen: true,
    },
    { id: 'close', label: t('common.close'), role: 'cancel' },
  ];
  return (
    <ShellDialog
      isOpen
      title={t('loadFailed.title')}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="load-failed"
    >
      <p data-load-failed>{t('loadFailed.text')}</p>
    </ShellDialog>
  );
}
