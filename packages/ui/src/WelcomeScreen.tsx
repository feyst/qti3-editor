import { useTranslation } from 'react-i18next';

/** Shown when no document is open. */
export function WelcomeScreen() {
  const { t } = useTranslation();
  return (
    <main>
      <h1>{t('app.name')}</h1>
      <p>{t('welcome.noDocument')}</p>
    </main>
  );
}
