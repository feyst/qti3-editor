import {
  createElement,
  type ItemDocument,
  type QtiChild,
  text,
  type XmlElement,
} from '@qti3-editor/qti-model';

/** Identifiers `RESPONSE`, `RESPONSE_2`, ... that are not in `taken`. */
export function freeResponseIdentifier(taken: ReadonlySet<string>): string {
  if (!taken.has('RESPONSE')) return 'RESPONSE';
  for (let n = 2; ; n += 1) {
    const id = `RESPONSE_${String(n)}`;
    if (!taken.has(id)) return id;
  }
}

/**
 * A new `qti-choice-interaction`: an empty `qti-prompt` and three empty answers A, B and C
 * (ids `ChoiceA` ...). Single choice (`max-choices="1"`). Empty text is valid QTI; the missing
 * text is an ordinary problem (ADR 0013).
 */
export function createChoiceInteraction(responseIdentifier: string): XmlElement {
  const choices = ['A', 'B', 'C'].map((letter) =>
    createElement('qti-simple-choice', { identifier: `Choice${letter}` }, []),
  );
  const prompt = createElement('qti-prompt', {}, []);
  return createElement(
    'qti-choice-interaction',
    { 'response-identifier': responseIdentifier, 'max-choices': '1' },
    [prompt, ...choices] as QtiChild<'qti-choice-interaction'>[],
  );
}

/** Marks that a text is empty; kept for symmetry with `text()` in tests. */
export const emptyText = () => text('');

/** The response identifiers the item body of `item` binds interactions to. */
export function interactionIdentifiers(root: XmlElement): string[] {
  const out: string[] = [];
  const walk = (el: XmlElement) => {
    const id = el.attributes['response-identifier'];
    if (el.name.endsWith('-interaction') && id !== undefined) out.push(id);
    for (const c of el.children) if (c.kind === 'element') walk(c);
  };
  walk(root);
  return out;
}

export function bodyOf(item: ItemDocument): XmlElement | undefined {
  return item.root.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-item-body',
  );
}
