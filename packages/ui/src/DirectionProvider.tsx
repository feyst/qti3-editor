import type { ReactNode } from 'react';
import { I18nProvider } from 'react-aria-components';
import { PSEUDO_RTL } from './i18n/languages';

/**
 * Tells react-aria the language of the app: its menus, tabs and toolbars then run from right to left
 * with it, not with the language of the browser.
 */
export function DirectionProvider({
  language,
  children,
}: {
  language: string;
  children: ReactNode;
}) {
  // WebKit reads the pseudo-language of the tests (region XA) as an unknown locale, left to right.
  const locale = language === PSEUDO_RTL.code ? 'ar' : language;
  return <I18nProvider locale={locale}>{children}</I18nProvider>;
}
