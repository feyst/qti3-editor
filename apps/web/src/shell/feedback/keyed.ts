import type { ItemDocument } from '@qti3-editor/qti-model';

/**
 * Whether the question has a right answer (a `qti-correct-response` on its response declaration):
 * only then "right" and "wrong" mean anything. The Add feedback dialog and "Shown when" in
 * Properties both ask this.
 */
export function hasRightAnswer(item: ItemDocument | null | undefined, questionId: string): boolean {
  return (
    item?.root.children.some(
      (c) =>
        c.kind === 'element' &&
        c.name === 'qti-response-declaration' &&
        c.attributes['identifier'] === questionId &&
        c.children.some((k) => k.kind === 'element' && k.name === 'qti-correct-response'),
    ) ?? false
  );
}
