import type { UpdateInfo } from '@qti3-editor/platform';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useShell } from './context';

type Step =
  | { readonly kind: 'checking' }
  | { readonly kind: 'latest' }
  | { readonly kind: 'found'; readonly update: UpdateInfo }
  | { readonly kind: 'failed' }
  | { readonly kind: 'installing'; readonly update: UpdateInfo }
  | { readonly kind: 'installFailed'; readonly update: UpdateInfo };

/**
 * Help › Check for updates… (desktop build with the updater, docs/release.md): asks the endpoint,
 * says what it found and installs on request. Installing restarts the app.
 */
export function UpdatesDialog() {
  const { t } = useTranslation();
  const { env, platform, store } = useShell();
  // Without the updater (a test, or a build without the feature) there is nothing to ask.
  const [step, setStep] = useState<Step>(() =>
    platform.updates ? { kind: 'checking' } : { kind: 'failed' },
  );
  const close = () => {
    store.getState().setDialog(null);
  };

  useEffect(() => {
    let live = true;
    const updates = platform.updates;
    if (!updates) return;
    updates.check().then(
      (update) => {
        if (live) setStep(update ? { kind: 'found', update } : { kind: 'latest' });
      },
      () => {
        if (live) setStep({ kind: 'failed' });
      },
    );
    return () => {
      live = false;
    };
  }, [platform]);

  const install = (update: UpdateInfo) => {
    setStep({ kind: 'installing', update });
    // On success the app restarts and this page is gone.
    platform.updates?.install().catch(() => {
      setStep({ kind: 'installFailed', update });
    });
  };

  const closeButton: DialogButton = { id: 'close', label: t('common.close'), role: 'default' };
  const buttons: DialogButton[] =
    step.kind === 'found'
      ? [
          {
            id: 'install',
            label: t('dialog.updates.install'),
            role: 'default',
            keepOpen: true,
            onPress: () => {
              install(step.update);
            },
          },
          { id: 'later', label: t('dialog.updates.later'), role: 'cancel' },
        ]
      : step.kind === 'installing'
        ? [{ ...closeButton, disabled: true }]
        : [closeButton];

  return (
    <ShellDialog
      isOpen
      title={t('dialog.updates.title')}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="updates"
    >
      <p role="status" data-updates-step={step.kind}>
        {step.kind === 'checking'
          ? t('dialog.updates.checking')
          : step.kind === 'latest'
            ? t('dialog.updates.latest')
            : step.kind === 'failed'
              ? t('dialog.updates.failed')
              : step.kind === 'installing'
                ? t('dialog.updates.installing')
                : step.kind === 'installFailed'
                  ? t('dialog.updates.installFailed')
                  : t('dialog.updates.found', { version: step.update.version })}
      </p>
      {step.kind === 'found' && step.update.notes ? (
        <>
          <p className="qe-hint">{t('dialog.updates.notes')}</p>
          <p data-updates-notes>{step.update.notes}</p>
        </>
      ) : null}
      {step.kind === 'found' ? <p>{t('dialog.updates.restart')}</p> : null}
    </ShellDialog>
  );
}
