// @vitest-environment jsdom
// click-place.ts leans on parts of Citolab's drag-and-drop interactions that are no public API:
// methods, lists, the attribute of a draggable and the mark on the target under the keyboard. This
// clicks in the real player, so it goes red when an upgrade of qti-components renames or drops one.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { PLAYER_METHODS } from './click-place';
import { mountPreviewItem } from './index';
import { loadPreviewRenderer } from './renderer';

// jsdom has no ElementInternals states, which the player sets on its choices.
const original: unknown = Reflect.get(HTMLElement.prototype, 'attachInternals');
HTMLElement.prototype.attachInternals = function (this: HTMLElement) {
  const made =
    typeof original === 'function' ? (Reflect.apply(original, this, []) as unknown) : undefined;
  const internals = (made ?? {}) as Record<string, unknown>;
  for (const k of ['setFormValue', 'setValidity', 'reportValidity', 'checkValidity'])
    internals[k] ??= () => true;
  internals['validity'] ??= { valid: true };
  internals['states'] ??= new Set<string>();
  return internals as unknown as ElementInternals;
};

const INTERACTIONS = [
  'qti-order-interaction',
  'qti-match-interaction',
  'qti-associate-interaction',
  'qti-gap-match-interaction',
  'qti-graphic-gap-match-interaction',
];

const GAP_MATCH = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="gaps" title="Gaps" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="directedPair"/>
  <qti-item-body>
    <qti-gap-match-interaction response-identifier="RESPONSE" max-associations="1">
      <qti-gap-text identifier="W" match-max="1">winter</qti-gap-text>
      <qti-gap-text identifier="S" match-max="1">summer</qti-gap-text>
      <p>Now is the <qti-gap identifier="G1"></qti-gap> of our <qti-gap identifier="G2"></qti-gap>.</p>
    </qti-gap-match-interaction>
  </qti-item-body>
</qti-assessment-item>
`;

beforeAll(async () => {
  await loadPreviewRenderer();
}, 60_000);

function click(el: Element): void {
  for (const type of ['pointerdown', 'pointerup'])
    el.dispatchEvent(new MouseEvent(type, { bubbles: true, composed: true, button: 0 }));
}

describe('the player behind click-to-place', () => {
  it.each(INTERACTIONS)('%s has the methods and lists that are used', (name) => {
    const element = document.createElement(name) as unknown as Record<string, unknown>;
    for (const method of PLAYER_METHODS) expect(typeof element[method], method).toBe('function');
    for (const list of ['trackedDroppables', 'trackedDragContainers'])
      expect(Array.isArray(element[list]), list).toBe(true);
  });

  it('places, moves and takes back a choice with clicks', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const player = await mountPreviewItem(host, GAP_MATCH);
    const [first, second] = Array.from(host.querySelectorAll('qti-gap'));
    const choice = (): Element => host.querySelector('qti-gap-text[identifier="W"]') as Element;
    const response = (): unknown => player.responses()['RESPONSE'];
    const answers = (expected: string[]): Promise<void> =>
      vi.waitFor(
        () => {
          expect(response()).toEqual(expected);
        },
        { timeout: 2000 },
      );
    // The player finds its choices a moment after it has drawn them.
    await vi.waitFor(
      async () => {
        if (!host.querySelector('[data-qe-held]')) click(choice());
        await new Promise((done) => setTimeout(done, 20));
        expect(host.querySelector('[data-qe-held]')).not.toBeNull();
      },
      { timeout: 2000 },
    );
    click(first as Element);
    await answers(['W G1']);
    const placed = (): Element => first?.shadowRoot?.querySelector('[identifier="W"]') as Element;
    click(placed());
    await answers([]);
    click(second as Element);
    await answers(['W G2']);
    player.dispose();
    host.remove();
  });
});
