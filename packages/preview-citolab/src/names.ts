/**
 * An accessible name for every input of the player (WCAG 2.2 SC 4.1.2, 3.3.2).
 *
 * The player renders the field of a text entry, a long answer and an upload inside the shadow tree
 * of its interaction without a label, and gives a slider the role `slider` without a name. A label
 * cannot point into a shadow tree and `aria-labelledby` cannot point out of one, so the name is
 * written as `aria-label`: on the field in the shadow tree, and on the slider itself.
 *
 * The name is, in this order: the `aria-label` the author gave the interaction, the text of its
 * `qti-prompt`, or the words of the caller for that kind of input (numbered when the item has more
 * than one without a name of its own).
 *
 * A slider keeps its value in ElementInternals, which is empty while the candidate has not moved
 * it; `aria-valuenow` is required for the role. `syncSliders` writes the value as attributes: the
 * lower bound with `aria-valuetext` "no value" while it is empty.
 */

/** The words for an input without a prompt, and for a slider without a value. */
export interface InputNames {
  textEntry: string;
  extendedText: string;
  slider: string;
  upload: string;
  noValue: string;
}

export const DEFAULT_INPUT_NAMES: InputNames = {
  textEntry: 'Answer',
  extendedText: 'Answer',
  slider: 'Slider',
  upload: 'Choose a file',
  noValue: 'No value',
};

type Kind = Exclude<keyof InputNames, 'noValue'>;

const KINDS: Readonly<Record<string, { kind: Kind; field: string | null }>> = {
  'qti-text-entry-interaction': { kind: 'textEntry', field: 'input' },
  'qti-extended-text-interaction': { kind: 'extendedText', field: 'textarea' },
  'qti-upload-interaction': { kind: 'upload', field: 'input[type="file"]' },
  'qti-slider-interaction': { kind: 'slider', field: null },
};

const SELECTOR = Object.keys(KINDS).join(',');

const ownName = (el: Element): string => {
  const given = el.getAttribute('aria-label')?.trim();
  if (given) return given;
  const prompt = Array.from(el.children).find((c) => c.localName === 'qti-prompt');
  return (prompt?.textContent ?? '').replace(/\s+/g, ' ').trim();
};

/**
 * Names the inputs under `host`. Returns the interactions whose field is not there (yet), so the
 * caller can try again after their next render.
 */
export function nameInputs(host: ParentNode, names: InputNames = DEFAULT_INPUT_NAMES): Element[] {
  const all = Array.from(host.querySelectorAll(SELECTOR));
  const unnamed: Record<Kind, number> = { textEntry: 0, extendedText: 0, slider: 0, upload: 0 };
  for (const el of all) {
    const k = KINDS[el.localName];
    if (k && ownName(el) === '') unnamed[k.kind] += 1;
  }
  const seen: Record<Kind, number> = { textEntry: 0, extendedText: 0, slider: 0, upload: 0 };
  const missing: Element[] = [];
  for (const el of all) {
    const k = KINDS[el.localName];
    if (!k) continue;
    let name = ownName(el);
    if (name === '') {
      seen[k.kind] += 1;
      name = unnamed[k.kind] > 1 ? `${names[k.kind]} ${String(seen[k.kind])}` : names[k.kind];
    }
    if (k.field === null) {
      el.setAttribute('aria-label', name);
      continue;
    }
    const field = el.shadowRoot?.querySelector(k.field);
    if (field) field.setAttribute('aria-label', name);
    else missing.push(el);
  }
  return missing;
}

/** A slider as this module reads it. */
interface SliderLike extends Element {
  response?: string | string[] | null;
}

/** Writes the value of every slider under `host` as attributes of its role. */
export function syncSliders(host: ParentNode, names: InputNames = DEFAULT_INPUT_NAMES): void {
  for (const el of Array.from(host.querySelectorAll<SliderLike>('qti-slider-interaction'))) {
    const min = el.getAttribute('lower-bound') ?? '0';
    const max = el.getAttribute('upper-bound') ?? '100';
    const value = typeof el.response === 'string' && el.response !== '' ? el.response : null;
    el.setAttribute('aria-valuemin', min);
    el.setAttribute('aria-valuemax', max);
    el.setAttribute('aria-valuenow', value ?? min);
    if (value === null) el.setAttribute('aria-valuetext', names.noValue);
    else el.removeAttribute('aria-valuetext');
  }
}
