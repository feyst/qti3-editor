/**
 * Names, roles and keys for the interactions of the player that have none of their own
 * (WCAG 2.2 SC 1.3.1, 2.1.1, 4.1.2; patterns of the WAI-ARIA Authoring Practices):
 *
 * - order, match, associate, gap match and graphic gap match: the player can drag by keyboard,
 *   but its choices and places are anonymous and it says nothing while dragging. Choices become
 *   buttons, places named groups, and a status line says what is picked up and where it is;
 * - hotspot and graphic order: an area without a label of its own is "Area n";
 * - slider: the arrow, Page, Home and End keys of the slider pattern;
 * - select point, position object, graphic associate: a tab stop and keys, where the player only
 *   listens to the mouse;
 * - media without `controls` gets them, so it can be played.
 *
 * It sets attributes on the player's elements and answers through the same `response` and
 * `saveResponse` the player uses itself. The item of the author is never touched.
 */

/** The words; `{n}`, `{m}`, `{name}`, `{x}` and `{y}` are filled in. */
export interface AccessWords {
  answer: string;
  /** An answer of a question of the choice kind that has no text yet. */
  emptyAnswer: string;
  area: string;
  gap: string;
  position: string;
  pairPlace: string;
  empty: string;
  holds: string;
  inOrder: string;
  joined: string;
  dragHint: string;
  joinHint: string;
  pickedUp: string;
  over: string;
  placed: string;
  notPlaced: string;
  point: string;
  pointAt: string;
  pointPlaced: string;
  pointRemoved: string;
  pointsFull: string;
  removePoint: string;
  move: string;
  chooseAnswer: string;
  nothingChosen: string;
}

export const DEFAULT_ACCESS_WORDS: AccessWords = {
  answer: 'Answer {n}',
  emptyAnswer: 'Empty answer',
  area: 'Area {n}',
  gap: 'Gap {n}',
  position: 'Position {n}',
  pairPlace: 'Pair {n}, place {m}',
  empty: '{name}, empty',
  holds: '{name}: {m}',
  inOrder: '{name}, number {n} in your order',
  joined: '{name}, joined to {m}',
  dragHint:
    'Press Space or Enter to pick up an answer, the arrow keys to choose a place, Space, Enter or Tab to put it there, Escape to cancel.',
  joinHint: 'Press Enter on two areas to join them. Delete removes the lines of an area.',
  pickedUp: 'Picked up {name}.',
  over: 'Over {name}.',
  placed: '{name} put in {m}.',
  notPlaced: '{name} put back.',
  point:
    'Point on the picture. Arrow keys move it, with Shift in small steps. Enter places a point, Delete removes the last one.',
  pointAt: '{x} across, {y} down.',
  pointPlaced: 'Point placed at {x} across, {y} down.',
  pointRemoved: 'Point removed.',
  pointsFull: 'No more points. Delete removes one.',
  removePoint: 'Remove the point at {x} across, {y} down',
  move: '{name}. Arrow keys move it, with Shift in small steps.',
  chooseAnswer: 'Choose an answer',
  nothingChosen: 'nothing chosen',
};

const SETTLE_MS = 150;

interface Player extends HTMLElement {
  response?: string | string[] | null;
  saveResponse?: (value: unknown) => void;
  disabled?: boolean;
  readonly?: boolean;
}

const DRAG = [
  'qti-order-interaction',
  'qti-match-interaction',
  'qti-associate-interaction',
  'qti-gap-match-interaction',
  'qti-graphic-gap-match-interaction',
];
/** The interactions that are a group named by their prompt. */
const GROUPS = [
  ...DRAG,
  'qti-hotspot-interaction',
  'qti-graphic-order-interaction',
  'qti-graphic-associate-interaction',
  'qti-select-point-interaction',
];

const fill = (text: string, values: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (all, key: string) => String(values[key] ?? all));

/** All elements below `root`, those in shadow roots included. */
function deep(root: Element | ShadowRoot): HTMLElement[] {
  const out: HTMLElement[] = [];
  if (root instanceof Element && root.shadowRoot) out.push(...deep(root.shadowRoot));
  for (const el of Array.from(root.children) as HTMLElement[]) out.push(el, ...deep(el));
  return out;
}

const set = (el: Element, name: string, value: string): void => {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
};

/** The words of an element: its text, and the descriptions of its pictures. */
function textOf(el: Element): string {
  const alts = Array.from(el.querySelectorAll('img[alt]'), (i) => i.getAttribute('alt') ?? '');
  return [el.textContent, ...alts].join(' ').replace(/\s+/g, ' ').trim();
}

/** The element that takes the focus for `el`: its control when it hands the focus on. */
const focusOf = (el: HTMLElement): HTMLElement =>
  el.shadowRoot?.querySelector<HTMLElement>('[part~="control"][tabindex]') ?? el;

const isChip = (el: Element): boolean =>
  el.localName !== 'div' &&
  (el.getAttribute('qti-draggable') === 'true' || el.hasAttribute('data-keyboard-dragging'));

/** The chips put in a place. */
const inPlace = (place: HTMLElement): HTMLElement[] =>
  deep(place).filter((el) => el.getAttribute('part')?.split(' ').includes('drag'));

interface Place {
  el: HTMLElement;
  name: string;
}

/** The places of a drag interaction with their names, in reading order. */
function placesOf(interaction: HTMLElement, words: AccessWords): Place[] {
  const all = deep(interaction);
  const numbered = (els: HTMLElement[], word: string): Place[] =>
    els.map((el, i) => ({ el, name: fill(word, { n: i + 1 }) }));
  switch (interaction.localName) {
    case 'qti-gap-match-interaction':
      return numbered(
        all.filter((el) => el.localName === 'qti-gap'),
        words.gap,
      );
    case 'qti-graphic-gap-match-interaction':
      return numbered(
        all.filter((el) => el.localName === 'qti-associable-hotspot'),
        words.area,
      );
    case 'qti-match-interaction': {
      const sets = all.filter((el) => el.localName === 'qti-simple-match-set');
      const last = sets[sets.length - 1];
      return last
        ? Array.from(last.children as HTMLCollectionOf<HTMLElement>).map((el) => ({
            el,
            name: Array.from(el.childNodes, (n) => n.textContent ?? '')
              .join(' ')
              .replace(/\s+/g, ' ')
              .trim(),
          }))
        : [];
    }
    default:
      return all
        .filter(
          (el) => el.localName === 'div' && /^droplist/.test(el.getAttribute('identifier') ?? ''),
        )
        .map((el) => {
          const [, n = '0', side] =
            /^droplist(\d+)(?:_(left|right))?/.exec(el.getAttribute('identifier') ?? '') ?? [];
          return {
            el,
            name: side
              ? fill(words.pairPlace, { n: Number(n) + 1, m: side === 'left' ? 1 : 2 })
              : fill(words.position, { n: Number(n) + 1 }),
          };
        });
  }
}

/** Keeps the player in `host` usable by keyboard and screen reader; returns the stop function. */
export function exposeInteractions(
  host: HTMLElement,
  words: AccessWords = DEFAULT_ACCESS_WORDS,
): () => void {
  const doc = host.ownerDocument;
  const live = doc.createElement('div');
  live.className = 'qe-player-status';
  live.setAttribute('role', 'status');
  const style = doc.createElement('style');
  style.textContent =
    '.qe-player-status{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}' +
    'qti-associable-hotspot:focus-visible,qti-position-object-interaction img:focus-visible,.qe-player-point:focus-visible{outline:2px solid #000;box-shadow:0 0 0 4px #fff}' +
    '.qe-player-point{position:absolute;width:24px;height:24px;margin:-12px 0 0 -12px;border:2px solid #000;border-radius:50%;box-shadow:0 0 0 2px #fff;pointer-events:none}';
  host.append(style, live);
  const say = (text: string): void => {
    live.textContent = text;
  };

  let counter = 0;
  let frame = 0;
  let settle: ReturnType<typeof setTimeout> | undefined;
  /** The first of the two areas of a line in a graphic associate. */
  const joining = new WeakMap<Element, Element>();
  /** The drag going on: the chip's name and identifier, and the place it is over. */
  let drag: { interaction: HTMLElement; name: string; id: string; over: Place | null } | null =
    null;
  const cursors = new WeakMap<Element, { x: number; y: number }>();
  const watched = new WeakSet<Node>();

  const later = (): void => {
    if (frame !== 0) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      sync();
    });
  };
  const observer = new MutationObserver(later);
  const watch = (node: Node): void => {
    if (watched.has(node)) return;
    watched.add(node);
    observer.observe(node, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        'disabled',
        'hover',
        'filled',
        'qti-draggable',
        'data-keyboard-dragging',
        'aria-ordervalue',
      ],
    });
  };

  const group = (interaction: HTMLElement): void => {
    const prompt = interaction.querySelector<HTMLElement>(':scope > qti-prompt');
    if (!prompt || prompt.textContent.trim() === '') return;
    prompt.id ||= `qe-player-group-${String(++counter)}`;
    const single =
      interaction.localName === 'qti-hotspot-interaction' &&
      (interaction.getAttribute('max-choices') ?? '1') === '1';
    set(interaction, 'role', single ? 'radiogroup' : 'group');
    set(interaction, 'aria-labelledby', prompt.id);
  };

  const syncDrag = (interaction: HTMLElement): void => {
    set(interaction, 'aria-description', words.dragHint);
    let number = 0;
    let dragged: HTMLElement | null = null;
    for (const el of deep(interaction)) {
      if (el.localName !== 'qti-simple-choice' && !/^qti-(gap-|simple-assoc)/.test(el.localName))
        continue;
      const target = focusOf(el);
      if (isChip(el)) {
        number += 1;
        const name = textOf(el) || fill(words.answer, { n: number });
        set(target, 'role', 'button');
        set(target, 'aria-label', name);
        set(target, 'aria-pressed', String(el.hasAttribute('data-keyboard-dragging')));
        if (el.hasAttribute('data-keyboard-dragging')) dragged = el;
      } else if (target.getAttribute('role') === 'button') {
        for (const a of ['role', 'aria-label', 'aria-pressed']) target.removeAttribute(a);
      }
    }
    const places = placesOf(interaction, words);
    for (const { el, name } of places) {
      const held = inPlace(el).map(textOf).join(', ');
      // The player marks some places as a region: a landmark per place would drown the page.
      set(el, 'role', 'group');
      set(
        el,
        'aria-label',
        held ? fill(words.holds, { name, m: held }) : fill(words.empty, { name }),
      );
    }
    const over = places.find((p) => p.el.hasAttribute('hover')) ?? null;
    if (dragged) {
      const name = dragged.shadowRoot
        ? focusOf(dragged).getAttribute('aria-label')
        : dragged.getAttribute('aria-label');
      if (drag?.interaction !== interaction) {
        drag = {
          interaction,
          name: name ?? '',
          id: dragged.getAttribute('identifier') ?? '',
          over,
        };
        say(fill(words.pickedUp, { name: drag.name }));
      } else if (over && over.el !== drag.over?.el) {
        drag.over = over;
        say(fill(words.over, { name: over.name }));
      }
    } else if (drag?.interaction === interaction) {
      const { name, id, over: at } = drag;
      drag = null;
      // The player puts the answer in its place a moment after it lets go of it.
      settle = setTimeout(() => {
        const put = at
          ? inPlace(at.el).find((c) => c.getAttribute('identifier') === id)
          : undefined;
        say(put && at ? fill(words.placed, { name, m: at.name }) : fill(words.notPlaced, { name }));
        // A graphic gap match drops the focus on the floor; it goes where the answer went.
        if (put && (doc.activeElement === null || doc.activeElement === doc.body))
          focusOf(put).focus();
        later();
      }, SETTLE_MS);
    }
  };

  const syncAreas = (interaction: HTMLElement): void => {
    const areas = Array.from(
      interaction.querySelectorAll<HTMLElement>('qti-hotspot-choice, qti-associable-hotspot'),
    );
    const names = areas.map((area, i) => {
      if (!area.dataset['qeName'])
        area.dataset['qeName'] = area.getAttribute('aria-label') ?? fill(words.area, { n: i + 1 });
      return area.dataset['qeName'];
    });
    const lines = (): string[] => {
      const response = (interaction as Player).response;
      return Array.isArray(response) ? response : response ? [response] : [];
    };
    areas.forEach((area, i) => {
      const name = names[i] ?? '';
      if (interaction.localName === 'qti-graphic-order-interaction') {
        const at = area.getAttribute('aria-ordervalue');
        set(area, 'aria-label', at ? fill(words.inOrder, { name, n: at }) : name);
      } else if (interaction.localName === 'qti-hotspot-interaction') {
        set(area, 'aria-label', name);
      } else {
        const id = area.getAttribute('identifier') ?? '';
        const others = lines()
          .map((l) => l.split(' '))
          .filter((pair) => pair.includes(id))
          .map((pair) => pair.find((p) => p !== id) ?? id)
          .map((other) => names[areas.findIndex((a) => a.getAttribute('identifier') === other)]);
        set(area, 'role', 'button');
        set(area, 'tabindex', '0');
        set(area, 'aria-pressed', String(joining.get(interaction) === area));
        set(
          area,
          'aria-label',
          others.length ? fill(words.joined, { name, m: others.join(', ') }) : name,
        );
      }
    });
    if (interaction.localName === 'qti-graphic-associate-interaction')
      set(interaction, 'aria-description', words.joinHint);
  };

  /** The size of the picture in the coordinates of the item. */
  const sizeOf = (img: HTMLImageElement): { w: number; h: number } => ({
    w: Number(img.getAttribute('width')) || img.naturalWidth || img.width || 100,
    h: Number(img.getAttribute('height')) || img.naturalHeight || img.height || 100,
  });
  const pointsOf = (interaction: Player): string[] => {
    const r = interaction.response;
    return (Array.isArray(r) ? r : r ? [r] : []).filter((p) => p !== '');
  };

  const syncPoint = (interaction: HTMLElement): void => {
    const img = interaction.querySelector('img');
    if (!img) return;
    let cursor = interaction.querySelector<HTMLElement>('.qe-player-point');
    if (!cursor) {
      cursor = doc.createElement('span');
      cursor.className = 'qe-player-point';
      cursor.tabIndex = 0;
      cursor.setAttribute('role', 'application');
      cursor.setAttribute('aria-label', words.point);
      const { w, h } = sizeOf(img);
      cursors.set(cursor, { x: Math.round(w / 2), y: Math.round(h / 2) });
      interaction.append(cursor);
    }
    place(cursor, img);
    for (const button of Array.from(
      interaction.shadowRoot?.querySelectorAll('button[aria-label]') ?? [],
    )) {
      const at = /(-?\d+) (-?\d+)$/.exec(button.getAttribute('aria-label') ?? '');
      if (at)
        button.setAttribute(
          'aria-label',
          fill(words.removePoint, { x: at[1] ?? '', y: at[2] ?? '' }),
        );
    }
  };
  const place = (cursor: HTMLElement, img: HTMLImageElement): void => {
    const at = cursors.get(cursor);
    const { w, h } = sizeOf(img);
    if (!at) return;
    cursor.style.left = `${String((at.x / w) * 100)}%`;
    cursor.style.top = `${String((at.y / h) * 100)}%`;
  };

  const syncInline = (interaction: HTMLElement): void => {
    const trigger = interaction.shadowRoot?.querySelector('[part="trigger"]');
    if (!trigger) return;
    // The player calls the element around the button a list box; the button opens the list.
    set(interaction, 'role', 'none');
    const value = trigger.querySelector('[part="value"]')?.textContent.trim() ?? '';
    const chosen = (interaction as Player).response;
    const name = interaction.getAttribute('aria-label') ?? words.chooseAnswer;
    set(trigger, 'aria-label', `${name}: ${chosen && value ? value : words.nothingChosen}`);
  };

  /**
   * The player hangs the objects to place under the picture without taking room for them, so they
   * lay over what follows the question (Submit). The stage keeps that room free itself.
   */
  function makeRoom(stage: HTMLElement): void {
    const objects = stage.querySelectorAll<HTMLImageElement>(
      'qti-position-object-interaction > img',
    );
    const height = Math.max(0, ...Array.from(objects, (img) => img.offsetHeight));
    const margin = height > 0 ? `${String(height)}px` : '';
    if (stage.style.marginBottom !== margin) stage.style.marginBottom = margin;
  }

  function sync(): void {
    watch(host);
    for (const el of deep(host)) if (el.shadowRoot) watch(el.shadowRoot);
    for (const el of Array.from(host.querySelectorAll<HTMLElement>(GROUPS.join(',')))) group(el);
    for (const el of Array.from(host.querySelectorAll<HTMLElement>(DRAG.join(',')))) syncDrag(el);
    for (const el of Array.from(
      host.querySelectorAll<HTMLElement>(
        'qti-hotspot-interaction,qti-graphic-order-interaction,qti-graphic-associate-interaction',
      ),
    ))
      syncAreas(el);
    for (const el of Array.from(host.querySelectorAll<HTMLElement>('qti-select-point-interaction')))
      syncPoint(el);
    for (const el of Array.from(
      host.querySelectorAll<HTMLElement>('qti-inline-choice-interaction'),
    ))
      syncInline(el);
    for (const img of Array.from(
      host.querySelectorAll<HTMLImageElement>('qti-position-object-interaction > img'),
    )) {
      set(img, 'tabindex', '0');
      set(img, 'role', 'application');
      set(img, 'aria-label', fill(words.move, { name: img.alt || fill(words.answer, { n: 1 }) }));
    }
    for (const stage of Array.from(host.querySelectorAll<HTMLElement>('qti-position-object-stage')))
      makeRoom(stage);
    for (const media of Array.from(host.querySelectorAll('audio, video'))) {
      set(media, 'controls', '');
      // The controls take the focus: the question is their name.
      const prompt = media.closest('qti-media-interaction')?.querySelector(':scope > qti-prompt');
      if (!prompt || prompt.textContent.trim() === '') continue;
      prompt.id ||= `qe-player-group-${String(++counter)}`;
      set(media, 'aria-labelledby', prompt.id);
    }
  }

  const commit = (interaction: Player, value: string | string[]): void => {
    interaction.response = value;
    interaction.saveResponse?.(value);
    later();
  };
  const closed = (el: Player): boolean => el.disabled === true || el.readonly === true;

  const slide = (slider: Player, key: string): boolean => {
    const number = (name: string, fallback: number): number =>
      Number(slider.getAttribute(name) ?? fallback);
    const min = number('lower-bound', 0);
    const max = number('upper-bound', 100);
    const step = number('step', 1) || 1;
    const page = Math.max(step, Math.round((max - min) / 10 / step) * step);
    const now =
      typeof slider.response === 'string' && slider.response !== '' ? Number(slider.response) : min;
    const next: Record<string, number> = {
      ArrowRight: now + step,
      ArrowUp: now + step,
      ArrowLeft: now - step,
      ArrowDown: now - step,
      PageUp: now + page,
      PageDown: now - page,
      Home: min,
      End: max,
    };
    const value = next[key];
    if (value === undefined) return false;
    if (!closed(slider)) commit(slider, String(Math.min(max, Math.max(min, value))));
    return true;
  };

  const ARROWS: Record<string, readonly [number, number]> = {
    ArrowRight: [1, 0],
    ArrowLeft: [-1, 0],
    ArrowDown: [0, 1],
    ArrowUp: [0, -1],
  };

  const movePoint = (cursor: HTMLElement, e: KeyboardEvent): boolean => {
    const interaction = cursor.closest<Player>('qti-select-point-interaction');
    const img = interaction?.querySelector('img');
    const at = cursors.get(cursor);
    if (!interaction || !img || !at) return false;
    const arrow = ARROWS[e.key];
    if (arrow) {
      const { w, h } = sizeOf(img);
      const by = e.shiftKey ? 1 : 10;
      at.x = Math.min(w, Math.max(0, at.x + arrow[0] * by));
      at.y = Math.min(h, Math.max(0, at.y + arrow[1] * by));
      place(cursor, img);
      say(fill(words.pointAt, at));
      return true;
    }
    const points = pointsOf(interaction);
    if (e.key === 'Enter' || e.key === ' ') {
      const max = Number(interaction.getAttribute('max-choices') ?? '0');
      if (closed(interaction)) return true;
      if (max > 1 && points.length >= max) say(words.pointsFull);
      else {
        const point = `${String(at.x)} ${String(at.y)}`;
        commit(interaction, max === 1 ? [point] : [...points, point]);
        say(fill(words.pointPlaced, at));
      }
      return true;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (!closed(interaction) && points.length > 0) {
        commit(interaction, points.slice(0, -1));
        say(words.pointRemoved);
      }
      return true;
    }
    return false;
  };

  const onArea = (area: HTMLElement, e: KeyboardEvent): boolean => {
    const interaction = area.closest<Player>('qti-graphic-associate-interaction');
    if (!interaction) return false;
    if (e.key === 'Enter' || e.key === ' ') {
      area.click();
      return true;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      const id = area.getAttribute('identifier') ?? '';
      const lines = pointsOf(interaction);
      const left = lines.filter((l) => !l.split(' ').includes(id));
      if (!closed(interaction) && left.length < lines.length) commit(interaction, left);
      return true;
    }
    return false;
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    const from = e.composedPath()[0];
    if (!(from instanceof HTMLElement) || e.ctrlKey || e.metaKey || e.altKey) return;
    let done = false;
    const slider = e
      .composedPath()
      .find((n) => (n as Element).localName === 'qti-slider-interaction');
    if (slider) done = slide(slider as Player, e.key);
    else if (from.classList.contains('qe-player-point')) done = movePoint(from, e);
    else if (from.localName === 'qti-associable-hotspot') done = onArea(from, e);
    else if (from.matches('qti-position-object-interaction > img')) {
      const arrow = ARROWS[e.key];
      if (arrow) {
        const by = e.shiftKey ? 1 : 10;
        from.style.left = `${String(from.offsetLeft + arrow[0] * by)}px`;
        from.style.top = `${String(from.offsetTop + arrow[1] * by)}px`;
        done = true;
      }
    }
    if (done) e.preventDefault();
  };
  const onClick = (e: Event): void => {
    const area = (e.target as Element).closest('qti-associable-hotspot');
    const interaction = area?.closest('qti-graphic-associate-interaction');
    if (area && interaction) {
      // The player draws the line under way to the mouse, and throws when it never moved: by
      // keyboard or screen reader it is said to stand on the area.
      const box = area.getBoundingClientRect();
      interaction.dispatchEvent(
        new MouseEvent('mousemove', {
          clientX: box.x + box.width / 2,
          clientY: box.y + box.height / 2,
        }),
      );
      if (joining.has(interaction)) joining.delete(interaction);
      else joining.set(interaction, area);
    }
    later();
  };

  host.addEventListener('keydown', onKeyDown);
  host.addEventListener('click', onClick, true);
  // In the capture phase: the player's item stops its answer events on the way up.
  // `load`: the size of an object is known once its picture is in.
  const events = ['keyup', 'focusin', 'load', 'qti-interaction-response'] as const;
  for (const name of events) host.addEventListener(name, later, true);
  sync();
  later();
  return () => {
    host.removeEventListener('keydown', onKeyDown);
    host.removeEventListener('click', onClick, true);
    for (const name of events) host.removeEventListener(name, later, true);
    observer.disconnect();
    clearTimeout(settle);
    if (frame !== 0) cancelAnimationFrame(frame);
    live.remove();
    style.remove();
  };
}
