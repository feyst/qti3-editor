// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_ACCESS_WORDS } from './access';
import { exposeChoices } from './choice-roles';

/** A choice as the player draws it: its focusable control is inside the shadow root. */
function choice(text: string, focusable: boolean): HTMLElement {
  const el = document.createElement('qti-simple-choice');
  el.textContent = text;
  el.setAttribute('tabindex', '0');
  const root = el.attachShadow({ mode: 'open' });
  root.innerHTML = `<div part="control"${focusable ? ' tabindex="0"' : ''}></div><slot></slot>`;
  return el;
}

function mount(focusable: boolean, max = '1'): HTMLElement[] {
  const group = document.createElement('qti-choice-interaction');
  group.setAttribute('max-choices', max);
  const choices = [choice('Yes', focusable), choice('No', focusable)];
  group.append(...choices);
  document.body.append(group);
  return choices;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('[WCAG 2.2 SC 4.1.2] exposeChoices', () => {
  it('gives role, name and state to the element that takes the focus', () => {
    const [yes] = mount(true);
    exposeChoices(document.body)();
    const control = yes?.shadowRoot?.querySelector('[part="control"]');
    expect(control?.getAttribute('role')).toBe('radio');
    expect(control?.getAttribute('aria-label')).toBe('Yes');
    expect(control?.getAttribute('aria-checked')).toBe('false');
    // Not a second radio around it.
    expect(yes?.getAttribute('role')).toBe('none');
    expect(yes?.hasAttribute('aria-label')).toBe(false);
  });

  it('keeps them on the choice when nothing inside it takes the focus', () => {
    const [yes] = mount(false, '0');
    exposeChoices(document.body)();
    expect(yes?.getAttribute('role')).toBe('checkbox');
    expect(yes?.getAttribute('aria-label')).toBe('Yes');
  });

  it('names an answer without text in the words of the editor', () => {
    const [yes] = mount(true);
    if (yes) yes.textContent = '';
    exposeChoices(document.body, { ...DEFAULT_ACCESS_WORDS, emptyAnswer: 'Leeg antwoord' })();
    const control = yes?.shadowRoot?.querySelector('[part="control"]');
    expect(control?.getAttribute('aria-label')).toBe('Leeg antwoord');
  });
});
