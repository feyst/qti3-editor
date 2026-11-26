/** DOM helpers for interaction objects: small, no framework, elements are reused between draws. */

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  attrs: Record<string, string> = {},
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

export function setAttr(el: Element, name: string, value: string | null): void {
  if (value === null) {
    if (el.hasAttribute(name)) el.removeAttribute(name);
  } else if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

/** Sets the value of an input unless it already shows it (keeps the caret while typing). */
export function setValue(input: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  if (input.value !== value) input.value = value;
}

export function setText(el: Element, value: string): void {
  if (el.textContent !== value) el.textContent = value;
}

/**
 * Makes the children of `parent` match `items`, reusing the element that already stands for an
 * item (matched on `data-id`). New items are made with `create`; every item is then `patch`ed.
 */
export function syncList<T>(
  parent: HTMLElement,
  items: readonly T[],
  idOf: (item: T) => string,
  create: (item: T) => HTMLElement,
  patch: (el: HTMLElement, item: T, index: number) => void,
): void {
  const existing = new Map<string, HTMLElement>();
  for (const child of Array.from(parent.children)) {
    if (child instanceof HTMLElement && child.dataset['id'] !== undefined)
      existing.set(child.dataset['id'], child);
  }
  const wanted: HTMLElement[] = [];
  items.forEach((item, index) => {
    const id = idOf(item);
    let el = existing.get(id);
    if (el) existing.delete(id);
    else {
      el = create(item);
      el.dataset['id'] = id;
    }
    patch(el, item, index);
    wanted.push(el);
  });
  for (const el of existing.values()) el.remove();
  wanted.forEach((el, i) => {
    if (parent.children[i] !== el) parent.insertBefore(el, parent.children[i] ?? null);
  });
}
