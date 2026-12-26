/**
 * The player draws a choice as a custom element with a mark inside its shadow root and no role, so
 * a screen reader says "Rhine" and nothing else: not that it is one of several, nor whether it is
 * chosen. This gives each choice its role (radio, or checkbox when several may be chosen), its
 * checked state, on the element that takes the focus, and the interaction its group role, named by
 * its prompt.
 *
 * It only sets attributes on the player's elements and changes nothing of how the player works.
 */

import { DEFAULT_ACCESS_WORDS, type AccessWords } from './access';

interface ChoiceElement extends HTMLElement {
  checked?: boolean;
  disabled?: boolean;
}

let promptCounter = 0;

function sync(host: HTMLElement, words: AccessWords): void {
  for (const group of Array.from(host.querySelectorAll<HTMLElement>('qti-choice-interaction'))) {
    const max = Number(group.getAttribute('max-choices') ?? '1');
    const single = max === 1;
    group.setAttribute('role', single ? 'radiogroup' : 'group');
    const prompt = group.querySelector<HTMLElement>('qti-prompt');
    if (prompt && prompt.textContent.trim() !== '') {
      prompt.id ||= `qe-player-prompt-${String(++promptCounter)}`;
      group.setAttribute('aria-labelledby', prompt.id);
    }
    for (const choice of Array.from(group.querySelectorAll<ChoiceElement>('qti-simple-choice'))) {
      // The player focuses a control inside the choice: that one is the radio or checkbox, or a
      // screen reader lands on an element without role or name.
      const control = choice.shadowRoot?.querySelector<HTMLElement>('[part="control"][tabindex]');
      const target = control ?? choice;
      if (control) choice.setAttribute('role', 'none');
      target.setAttribute('role', single ? 'radio' : 'checkbox');
      // WebKit does not take the name from what the choice slots into its shadow root, and an answer
      // without text or picture description (the author has not filled it in yet) has none at all.
      const alts = Array.from(
        choice.querySelectorAll('img[alt]'),
        (i) => i.getAttribute('alt') ?? '',
      );
      const text = [choice.textContent, ...alts].join(' ').replace(/\s+/g, ' ').trim();
      target.setAttribute('aria-label', text !== '' ? text : words.emptyAnswer);
      target.setAttribute('aria-checked', String(choice.checked === true));
      if (choice.disabled === true) target.setAttribute('aria-disabled', 'true');
      else target.removeAttribute('aria-disabled');
    }
  }
}

/** Keeps the roles and checked states of the choices in `host` current; returns the stop function. */
export function exposeChoices(
  host: HTMLElement,
  words: AccessWords = DEFAULT_ACCESS_WORDS,
): () => void {
  let frame = 0;
  const later = (): void => {
    if (frame !== 0) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      sync(host, words);
    });
  };
  const events = ['click', 'keyup', 'change', 'qti-interaction-response'] as const;
  for (const e of events) host.addEventListener(e, later);
  const watch = new MutationObserver(later);
  watch.observe(host, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['disabled', 'checked'],
  });
  sync(host, words);
  later();
  return () => {
    for (const e of events) host.removeEventListener(e, later);
    watch.disconnect();
    if (frame !== 0) cancelAnimationFrame(frame);
  };
}
