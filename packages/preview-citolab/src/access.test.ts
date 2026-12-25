// @vitest-environment jsdom
// The names and keys the player does not give itself (WCAG 2.2 SC 2.1.1, 4.1.2), on elements built
// as the player renders them; with the real player in apps/web/e2e/a11y-try-it.spec.ts.
import { afterEach, describe, expect, it } from 'vitest';
import { exposeInteractions } from './access';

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

  it('[info§5.107] position object: the stage keeps room under the picture for its objects', async () => {
    const host = player(
      '<qti-position-object-stage><img alt="Room"><qti-position-object-interaction response-identifier="O"><img alt="Pot"></qti-position-object-interaction></qti-position-object-stage>',
    );
    const stage = one(host, 'qti-position-object-stage');
    expect(stage.style.marginBottom).toBe('');
    const pot = one(host, 'qti-position-object-interaction > img');
    Object.defineProperty(pot, 'offsetHeight', { value: 100 });
    pot.dispatchEvent(new Event('load'));
    await new Promise((done) => requestAnimationFrame(done));
    expect(stage.style.marginBottom).toBe('100px');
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

  it('[info§5.29] areas without a label are numbered; a graphic associate takes keys', () => {
    const host = player(
      `<qti-hotspot-interaction response-identifier="H" max-choices="1"><qti-prompt>Where?</qti-prompt><qti-hotspot-choice identifier="A"></qti-hotspot-choice><qti-hotspot-choice identifier="B" aria-label="Harbour"></qti-hotspot-choice></qti-hotspot-interaction>
       <qti-graphic-associate-interaction response-identifier="G"><qti-associable-hotspot identifier="U"></qti-associable-hotspot><qti-associable-hotspot identifier="V"></qti-associable-hotspot></qti-graphic-associate-interaction>`,
    );
    const hotspot = one(host, 'qti-hotspot-interaction');
    expect(hotspot.getAttribute('role')).toBe('radiogroup');
    expect(hotspot.getAttribute('aria-labelledby')).toBe(one(host, 'qti-prompt').id);
    expect(
      Array.from(host.querySelectorAll('qti-hotspot-choice'), (a) => a.getAttribute('aria-label')),
    ).toEqual(['Area 1', 'Harbour']);
    const u = one(host, '[identifier="U"]');
    const clicks: string[] = [];
    u.addEventListener('click', () => clicks.push('U'));
    expect([u.getAttribute('role'), u.getAttribute('tabindex')]).toEqual(['button', '0']);
    key(u, 'Enter');
    expect(clicks).toEqual(['U']);
    const associate = one(host, 'qti-graphic-associate-interaction') as Answering;
    associate.response = ['U V'];
    key(u, 'Delete');
    expect(associate.response).toEqual([]);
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

  it('[info§5.82] media without controls gets them', () => {
    const host = player(
      '<qti-media-interaction><qti-prompt>Listen.</qti-prompt><audio></audio></qti-media-interaction>',
    );
    expect(one(host, 'audio').hasAttribute('controls')).toBe(true);
    // WCAG 2.2 SC 4.1.2: named by the prompt.
    expect(one(host, 'audio').getAttribute('aria-labelledby')).toBe(one(host, 'qti-prompt').id);
  });
});
