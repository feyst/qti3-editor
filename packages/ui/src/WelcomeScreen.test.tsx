import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it } from 'vitest';
import { createI18n } from './i18n';
import { WelcomeScreen } from './WelcomeScreen';

describe('WelcomeScreen', () => {
  it('renders the translated English texts', () => {
    render(
      <I18nextProvider i18n={createI18n()}>
        <WelcomeScreen />
      </I18nextProvider>,
    );
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('QTI 3 Editor');
    expect(screen.getByText(/No document is open/)).toBeTruthy();
  });
});
