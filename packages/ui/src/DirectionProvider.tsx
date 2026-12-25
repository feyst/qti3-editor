import type { ReactNode } from 'react';
import { I18nProvider } from 'react-aria-components';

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
  return <I18nProvider locale={language}>{children}</I18nProvider>;
}
