// @vitest-environment jsdom
import { parseItem } from '@qti3-editor/qti-model';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ShellContextProvider, type ShellContextValue } from '../context';
import { CardSummary } from './CatalogSection';
import { SimulatedBlocks } from './SimulatedBlocks';
import { VoiceReads } from './VoiceReads';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item =
  parseItem(`<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false" xml:lang="en">
<qti-catalog-info><qti-catalog id="c1"><qti-card support="spoken"><qti-html-content xml:lang="nl">snel</qti-html-content></qti-card></qti-catalog></qti-catalog-info>
<qti-item-body><p>Go <span data-catalog-idref="c1">fast</span> now</p></qti-item-body></qti-assessment-item>`);
const shell = { controller: {} } as ShellContextValue;

afterEach(cleanup);

describe('the language of the words of an alternative on screen (WCAG 3.1.2)', () => {
  it('[WCAG 3.1.2 | info§5.63.1] the line "Read aloud" marks the words of the card', () => {
    render(
      <ShellContextProvider value={shell}>
        <SimulatedBlocks
          item={item}
          supports={['spoken']}
          profile={{ reader: 'computer-read-aloud' }}
        />
      </ShellContextProvider>,
    );
    const marked = [...document.querySelectorAll('[data-simulated-spoken] [lang]')];
    expect(marked.map((e) => [e.textContent.trim(), e.getAttribute('lang')])).toEqual([
      ['snel', 'nl'],
    ]);
  });

  it('[WCAG 3.1.2 | info§5.63.1] the list "The voice reads" counts with the supports of the student', () => {
    render(
      <ShellContextProvider value={shell}>
        <VoiceReads item={item} supports={['spoken']} />
      </ShellContextProvider>,
    );
    const list = document.querySelector('[data-voice-block]') as HTMLElement;
    expect(list.querySelector('[lang="nl"]')?.textContent).toBe('snel');
  });

  it('[WCAG 3.1.2 | info§5.63.1] the line of a card in Properties marks its text, per language version', () => {
    const none = { lang: '', contentLang: '', files: [], entries: [], text: '' };
    const card = (part: object) => ({ ...none, support: 'keyword-translation', ...part });
    render(
      <>
        <CardSummary card={card({ text: 'Vitesse.', contentLang: 'fr' }) as never} />
        <CardSummary
          card={card({ entries: [{ lang: 'es', contentLang: '', text: 'rápido' }] }) as never}
        />
      </>,
    );
    expect(screen.getByText('Vitesse.').getAttribute('lang')).toBe('fr');
    expect(screen.getByText('rápido').getAttribute('lang')).toBe('es');
  });
});
