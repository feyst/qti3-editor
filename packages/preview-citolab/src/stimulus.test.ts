import { describe, expect, it } from 'vitest';
import { placeStimuli } from './stimulus';

function item(inner: string): Element {
  const host = document.createElement('div');
  host.innerHTML = `<qti-assessment-item>${inner}</qti-assessment-item>`;
  const el = host.firstElementChild;
  if (!el) throw new Error('no item');
  return el;
}

function stimulus(text: string): Element {
  const el = document.createElement('qti-assessment-stimulus');
  el.innerHTML = `<qti-stimulus-body><p>${text}</p></qti-stimulus-body>`;
  return el;
}

// info§7.6: qti-assessment-stimulus-ref is "the reference to a stimulus that is to be used with the item".
describe('the shared texts of an item in the player (info§7.6)', () => {
  it('shows them above the item body, in the order of the references', () => {
    const el = item(
      '<qti-assessment-stimulus-ref identifier="a"></qti-assessment-stimulus-ref><qti-item-body><p>Question</p></qti-item-body>',
    );
    const placed = placeStimuli(el, [
      { refIdentifier: 'a', root: stimulus('Tide table') },
      { refIdentifier: 'b', root: stimulus('Map') },
    ]);
    expect(placed).toEqual([
      { refIdentifier: 'a', place: 'above' },
      { refIdentifier: 'b', place: 'above' },
    ]);
    const body = el.querySelector('qti-item-body');
    const places = Array.from(el.querySelectorAll('[data-stimulus-idref]'));
    expect(places.map((p) => p.getAttribute('data-stimulus-idref'))).toEqual(['a', 'b']);
    expect(places.map((p) => p.textContent)).toEqual(['Tide table', 'Map']);
    expect(places[1]?.nextElementSibling).toBe(body);
  });

  it('uses the place the item itself gives a stimulus', () => {
    const el = item(
      '<qti-item-body><div data-stimulus-idref="a">old</div><p>Question</p></qti-item-body>',
    );
    const placed = placeStimuli(el, [{ refIdentifier: 'a', root: stimulus('Tide table') }]);
    expect(placed).toEqual([{ refIdentifier: 'a', place: 'own' }]);
    expect(el.querySelector('qti-item-body > [data-stimulus-idref="a"]')?.textContent).toBe(
      'Tide table',
    );
    expect(el.querySelectorAll('[data-stimulus-idref]')).toHaveLength(1);
  });

  it('shows the same stimulus twice when two references point to it', () => {
    const el = item('<qti-item-body><p>Question</p></qti-item-body>');
    placeStimuli(el, [
      { refIdentifier: 'a', root: stimulus('One') },
      { refIdentifier: 'a', root: stimulus('Two') },
    ]);
    expect(
      Array.from(el.querySelectorAll('[data-stimulus-idref]')).map((p) => p.textContent),
    ).toEqual(['One', 'Two']);
  });
});
