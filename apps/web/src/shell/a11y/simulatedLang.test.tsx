// @vitest-environment jsdom
import { parseItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ShellContextProvider, type ShellContextValue } from '../context';
import { SimulatedBlocks } from './SimulatedBlocks';

// The view reads the item it is given: the shell is not asked for anything.
const shell = { controller: {} } as ShellContextValue;

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item =
  parseItem(`<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false" xml:lang="en">
<qti-catalog-info><qti-catalog id="c1">
<qti-card support="glossary-on-screen"><qti-html-content xml:lang="fr">Vitesse.</qti-html-content></qti-card></qti-catalog>
<qti-catalog id="c2"><qti-card support="linguistic-guidance"><qti-html-content xml:lang="nl">Snelheid.</qti-html-content></qti-card></qti-catalog></qti-catalog-info>
<qti-item-body><p data-catalog-idref="c2">The <span data-catalog-idref="c1">speed</span>.</p></qti-item-body></qti-assessment-item>`);

afterEach(cleanup);

describe('the alternatives a student gets, on screen (WCAG 3.1.2)', () => {
  it('[WCAG 3.1.2 | info§5.63.1] the text of a card and a definition carry their own language', () => {
    render(
      <ShellContextProvider value={shell}>
        <SimulatedBlocks item={item} supports={['glossary-on-screen', 'linguistic-guidance']} />
      </ShellContextProvider>,
    );
    expect(screen.getByText('Snelheid.').getAttribute('lang')).toBe('nl');
    fireEvent.click(screen.getByRole('button', { name: 'speed' }));
    expect(screen.getByText('Vitesse.').closest('[lang]')?.getAttribute('lang')).toBe('fr');
  });
});
