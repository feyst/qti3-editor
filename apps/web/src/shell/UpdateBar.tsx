import { InfoBar } from '@qti3-editor/ui';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useShell } from './context';
import { flags } from './flags';

/** Flag: the author does not want the app to look for updates by itself (the updates dialog). */
export const NO_CHECK_ON_START = 'noUpdateCheckOnStart';
const LAST_CHECK = 'lastUpdateCheck';
const DAY = 24 * 60 * 60 * 1000;
/** Opening the app and a file goes first. */
export const START_DELAY = 5000;

/**
 * Looks for a newer version when the app starts, at most once a day over all windows, and says so in
 * a bar above the document (docs/release.md, ADR 0075). Only in a build with the updater. A check that fails says
 * nothing: the author did not ask for it. Nothing is downloaded before the author chooses to install.
 */
export function UpdateBar() {
  const { t } = useTranslation();
  const { platform, store, controller } = useShell();
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    const updates = platform.updates;
    if (!updates || flags.get(NO_CHECK_ON_START)) return;
    let live = true;
    const timer = window.setTimeout(() => {
      const since = Date.now() - flags.getNumber(LAST_CHECK, 0);
      if (since >= 0 && since < DAY) return;
      flags.setNumber(LAST_CHECK, Date.now());
      updates.check().then(
        (update) => {
          if (live && update) setVersion(update.version);
        },
        () => undefined,
      );
    }, START_DELAY);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [platform]);

  if (version === null) return null;
  return (
    <InfoBar
      label={t('infobar.label')}
      action={{
        label: t('dialog.updates.show'),
        onPress: () => {
          setVersion(null);
          store.getState().setDialog({ kind: 'updates' });
        },
      }}
      dismissLabel={t('dialog.updates.later')}
      onDismiss={() => {
        setVersion(null);
        controller.focusDocument();
      }}
    >
      <span role="status">{t('dialog.updates.found', { version })}</span>
    </InfoBar>
  );
}
