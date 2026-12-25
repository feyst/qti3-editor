// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { useLocale } from 'react-aria-components';
import { describe, expect, it } from 'vitest';
import { DirectionProvider } from './DirectionProvider';
import { PSEUDO_RTL } from './i18n/languages';

describe('the direction react-aria gets', () => {
  it('is right to left for the pseudo-language: menus at a point open the other way', () => {
    function Side() {
      return <output>{useLocale().direction}</output>;
    }
    render(
      <DirectionProvider language={PSEUDO_RTL.code}>
        <Side />
      </DirectionProvider>,
    );
    expect(screen.getByRole('status').textContent).toBe('rtl');
  });
});
