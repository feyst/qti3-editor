import { describe, expect, it } from 'vitest';
import { nameInputs, syncSliders } from './names';

/** An interaction as the player renders it: the field sits in the shadow tree. */
function interaction(tag: string, field: string | null, inner = '', attrs = ''): string {
  return `<${tag} ${attrs} data-field="${field ?? ''}">${inner}</${tag}>`;
}

function mount(html: string): HTMLElement {
  const host = document.createElement('div');
  host.innerHTML = html;
  for (const el of Array.from(host.querySelectorAll('[data-field]'))) {
    const field = el.getAttribute('data-field');
    if (!field) continue;
    const root = el.attachShadow({ mode: 'open' });
    root.innerHTML = field;
  }
  return host;
}

const fieldOf = (host: HTMLElement, tag: string, n = 0): Element | null =>
  host.querySelectorAll(tag)[n]?.shadowRoot?.querySelector('input, textarea') ?? null;

// WCAG 2.2 SC 4.1.2 (Name, Role, Value) and SC 3.3.2 (Labels or Instructions).
describe('an accessible name for every input of the player (WCAG 4.1.2, 3.3.2)', () => {
  it('takes the prompt of the question', () => {
    const host = mount(
      interaction(
        'qti-extended-text-interaction',
        '<textarea></textarea>',
        '<qti-prompt>Why does\n   the ice <b>melt</b>?</qti-prompt>',
      ) +
        interaction(
          'qti-upload-interaction',
          "<input type='file'>",
          '<qti-prompt>Hand in your drawing.</qti-prompt>',
        ) +
        interaction('qti-slider-interaction', null, '<qti-prompt>How warm is it?</qti-prompt>'),
    );
    expect(nameInputs(host)).toEqual([]);
    expect(fieldOf(host, 'qti-extended-text-interaction')?.getAttribute('aria-label')).toBe(
      'Why does the ice melt?',
    );
    expect(fieldOf(host, 'qti-upload-interaction')?.getAttribute('aria-label')).toBe(
      'Hand in your drawing.',
    );
    expect(host.querySelector('qti-slider-interaction')?.getAttribute('aria-label')).toBe(
      'How warm is it?',
    );
  });

  it('prefers the aria-label of the author over the prompt', () => {
    const host = mount(
      interaction(
        'qti-extended-text-interaction',
        '<textarea></textarea>',
        '<qti-prompt>Prompt</qti-prompt>',
        'aria-label="Your reasons"',
      ),
    );
    nameInputs(host);
    expect(fieldOf(host, 'qti-extended-text-interaction')?.getAttribute('aria-label')).toBe(
      'Your reasons',
    );
  });

  it('falls back on the words of the caller, numbered when there are more', () => {
    const names = {
      textEntry: 'Gap',
      extendedText: 'Long answer',
      slider: 'Slider',
      upload: 'File',
      noValue: 'Nothing',
    };
    const host = mount(
      interaction('qti-text-entry-interaction', '<input>') +
        interaction('qti-text-entry-interaction', '<input>') +
        interaction('qti-upload-interaction', "<input type='file'>") +
        interaction('qti-slider-interaction', null),
    );
    nameInputs(host, names);
    expect(fieldOf(host, 'qti-text-entry-interaction', 0)?.getAttribute('aria-label')).toBe(
      'Gap 1',
    );
    expect(fieldOf(host, 'qti-text-entry-interaction', 1)?.getAttribute('aria-label')).toBe(
      'Gap 2',
    );
    expect(fieldOf(host, 'qti-upload-interaction')?.getAttribute('aria-label')).toBe('File');
    expect(host.querySelector('qti-slider-interaction')?.getAttribute('aria-label')).toBe('Slider');
  });

  it('reports an interaction whose field is not rendered yet', () => {
    const host = mount(interaction('qti-text-entry-interaction', null));
    expect(nameInputs(host).map((el) => el.localName)).toEqual(['qti-text-entry-interaction']);
  });

  it('gives a slider the value its role requires, also while it is empty', () => {
    const host = mount(
      interaction('qti-slider-interaction', null, '', 'lower-bound="10" upper-bound="40"'),
    );
    const slider = host.querySelector('qti-slider-interaction') as Element & {
      response?: string | null;
    };
    slider.response = null;
    syncSliders(host);
    expect(slider.getAttribute('aria-valuemin')).toBe('10');
    expect(slider.getAttribute('aria-valuemax')).toBe('40');
    expect(slider.getAttribute('aria-valuenow')).toBe('10');
    expect(slider.getAttribute('aria-valuetext')).toBe('No value');
    slider.response = '25';
    syncSliders(host);
    expect(slider.getAttribute('aria-valuenow')).toBe('25');
    expect(slider.hasAttribute('aria-valuetext')).toBe(false);
  });
});
