// @vitest-environment jsdom
// The names and keys the player does not give itself (WCAG 2.2 SC 2.1.1, 4.1.2), on elements built
// as the player renders them; with the real player in apps/web/e2e/a11y-try-it.spec.ts.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_ACCESS_WORDS, exposeInteractions } from './access';

type Answering = HTMLElement & { response?: string | string[] | null; saved: unknown[] };

const stops: Array<() => void> = [];
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  document.body.replaceChildren();
});

function player(html: string): HTMLElement {
  const host = document.createElement('div');
  host.innerHTML = html;
  document.body.append(host);
  for (const el of Array.from(host.querySelectorAll<Answering>('[response-identifier]'))) {
    el.saved = [];
    Object.assign(el, {
      saveResponse(value: unknown) {
        el.saved.push(value);
      },
    });
  }
  stops.push(exposeInteractions(host));
  return host;
}

const one = (host: HTMLElement, selector: string): HTMLElement => {
  const el = host.querySelector<HTMLElement>(selector);
  if (!el) throw new Error(`no ${selector}`);
  return el;
};

const key = (el: HTMLElement, name: string, shiftKey = false): boolean =>
  el.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, shiftKey, bubbles: true, cancelable: true }),
  );

describe('keys and names the player does not give', () => {
  it('[info§5.128] slider: arrows, Page keys, Home and End, within the bounds', () => {
    const host = player(
      '<qti-slider-interaction response-identifier="S" lower-bound="0" upper-bound="100" step="5" tabindex="0"></qti-slider-interaction>',
    );
    const slider = one(host, 'qti-slider-interaction') as Answering;
    const press = (name: string): unknown => {
      key(slider, name);
      return slider.response;
    };
    expect(press('ArrowRight')).toBe('5');
    expect(press('PageUp')).toBe('15');
    expect(press('ArrowDown')).toBe('10');
    expect(press('End')).toBe('100');
    expect(press('ArrowUp')).toBe('100');
    expect(press('Home')).toBe('0');
    expect(slider.saved).toHaveLength(6);
    // Another key is left to the page.
    expect(key(slider, 'Tab')).toBe(true);
  });

  it('[info§5.107] select point: a tab stop on the picture, arrows move, Enter places, Delete removes', () => {
    const host = player(
      '<qti-select-point-interaction response-identifier="P" max-choices="2"><img width="300" height="200" alt="A map"></qti-select-point-interaction>',
    );
    const interaction = one(host, 'qti-select-point-interaction') as Answering;
    const cursor = one(host, '.qe-player-point');
    expect(cursor.tabIndex).toBe(0);
    expect(cursor.getAttribute('aria-label')).toContain('Arrow keys move it');
    key(cursor, 'ArrowRight');
    key(cursor, 'ArrowDown', true);
    key(cursor, 'Enter');
    expect(interaction.response).toEqual(['160 101']);
    key(cursor, 'Enter');
    key(cursor, 'Enter');
    expect(interaction.response).toEqual(['160 101', '160 101']);
    expect(one(host, '[role="status"]').textContent).toContain('No more points');
    key(cursor, 'Delete');
    expect(interaction.response).toEqual(['160 101']);
  });

  it('[info§5.29] areas without a label are numbered; Delete removes the lines of an area', () => {
    const host = player(
      `<qti-hotspot-interaction response-identifier="H" max-choices="1"><qti-prompt>Where?</qti-prompt><qti-hotspot-choice identifier="A"></qti-hotspot-choice><qti-hotspot-choice identifier="B" aria-label="Harbour"></qti-hotspot-choice></qti-hotspot-interaction>
       <qti-graphic-associate-interaction response-identifier="G"><qti-associable-hotspot identifier="U" aria-label="U"></qti-associable-hotspot><qti-associable-hotspot identifier="V"></qti-associable-hotspot></qti-graphic-associate-interaction>`,
    );
    const hotspot = one(host, 'qti-hotspot-interaction');
    expect(hotspot.getAttribute('role')).toBe('radiogroup');
    expect(hotspot.getAttribute('aria-labelledby')).toBe(one(host, 'qti-prompt').id);
    expect(
      Array.from(host.querySelectorAll('qti-hotspot-choice'), (a) => a.getAttribute('aria-label')),
    ).toEqual(['Area 1', 'Harbour']);
    const u = one(host, '[identifier="U"]');
    // The player names it after its identifier; that is no name. It has its own Enter to join.
    expect(u.getAttribute('aria-label')).toBe('Area 1');
    expect(u.getAttribute('aria-pressed')).toBe('false');
    const associate = one(host, 'qti-graphic-associate-interaction') as Answering;
    associate.response = ['U V'];
    key(u, 'Delete');
    expect(associate.response).toEqual([]);
  });

  it('[info§5.29] an area of a graphic associate is centred on its shape, not on its first coords', () => {
    const area = (id: string, shape: string, coords: string) =>
      `<qti-associable-hotspot identifier="${id}" shape="${shape}" coords="${coords}" style="left: ${String(coords.split(',')[0])}px; top: ${String(coords.split(',')[1])}px"></qti-associable-hotspot>`;
    const host = player(
      `<qti-graphic-associate-interaction response-identifier="G"><img width="600" alt="">${area('R', 'rect', '30,40,140,150')}${area('C', 'circle', '200,90,30')}${area('P', 'poly', '300,10,360,10,330,70')}</qti-graphic-associate-interaction>`,
    );
    expect(
      Array.from(host.querySelectorAll<HTMLElement>('qti-associable-hotspot'), (a) => [
        a.style.left,
        a.style.top,
      ]),
    ).toEqual([
      ['85px', '95px'],
      ['200px', '90px'],
      ['330px', '40px'],
    ]);
  });

  it('[info§5.53] the empty field of an inline choice says it in the words of the editor', () => {
    const host = player(
      '<qti-inline-choice-interaction response-identifier="I"></qti-inline-choice-interaction><qti-inline-choice-interaction response-identifier="J" data-prompt="Kies"></qti-inline-choice-interaction>',
    );
    const [plain, own] = Array.from(host.querySelectorAll('qti-inline-choice-interaction'));
    expect(plain?.getAttribute('data-prompt')).toBe(DEFAULT_ACCESS_WORDS.nothingChosen);
    expect(own?.getAttribute('data-prompt')).toBe('Kies');
  });

  it('[info§5.12] choices and places of a gap match have names; the stop function removes what was added', () => {
    const host = player(
      '<qti-gap-match-interaction response-identifier="M"><qti-gap-text identifier="G" qti-draggable="true" tabindex="0">winter</qti-gap-text><p><qti-gap identifier="X"></qti-gap></p></qti-gap-match-interaction>',
    );
    const chip = one(host, 'qti-gap-text');
    expect([chip.getAttribute('role'), chip.getAttribute('aria-label')]).toEqual([
      'button',
      'winter',
    ]);
    expect(one(host, 'qti-gap').getAttribute('aria-label')).toBe('Gap 1, empty');
    // The player puts a held answer down on Tab too: the hint says so (walkthrough 2026-12-25c, M8).
    expect(one(host, 'qti-gap-match-interaction').getAttribute('aria-description')).toContain(
      'Space, Enter or Tab to put it there',
    );
    stops.splice(0).forEach((stop) => {
      stop();
    });
    expect(host.querySelector('[role="status"]')).toBeNull();
  });

  it('[asi-3.0.1:qti-match-interaction] a tabular match names each cell by its row and column', async () => {
    const host = player(
      '<qti-match-interaction response-identifier="M" class="qti-match-tabular"><qti-simple-match-set><qti-simple-associable-choice identifier="C">Cat</qti-simple-associable-choice></qti-simple-match-set><qti-simple-match-set><qti-simple-associable-choice identifier="L">Land</qti-simple-associable-choice></qti-simple-match-set></qti-match-interaction>',
    );
    const interaction = one(host, 'qti-match-interaction');
    const root = interaction.attachShadow({ mode: 'open' });
    root.innerHTML =
      '<div part="grid" role="grid"><label role="gridcell"><input type="radio" name="C" value="C L"><span part="control radio" role="radio" aria-checked="false"></span></label></div>';
    interaction.dispatchEvent(new Event('qti-interaction-response', { bubbles: true }));
    await vi.waitFor(() => {
      expect(root.querySelector('input')?.getAttribute('aria-label')).toBe('Cat, Land');
    });
    // The mark beside the input is a second radio to a screen reader.
    expect(root.querySelector('span')?.getAttribute('aria-hidden')).toBe('true');
    // Nothing here is dragged: no drag hint, and the rows and columns keep their own roles.
    expect(interaction.hasAttribute('aria-description')).toBe(false);
    for (const choice of Array.from(host.querySelectorAll('qti-simple-associable-choice')))
      expect(choice.getAttribute('role')).toBeNull();
  });

  it('[info§5.82] media without controls gets them', () => {
    const host = player(
      '<qti-media-interaction><qti-prompt>Listen.</qti-prompt><audio></audio></qti-media-interaction>',
    );
    expect(one(host, 'audio').hasAttribute('controls')).toBe(true);
    // WCAG 2.2 SC 4.1.2: named by the prompt.
    expect(one(host, 'audio').getAttribute('aria-labelledby')).toBe(one(host, 'qti-prompt').id);
  });
});
