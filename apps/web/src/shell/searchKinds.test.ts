import { describe, expect, it } from 'vitest';
import { xsdPathsOf } from './controlPaths';
import { CONTROLS } from './controls';
import {
  HIDDEN,
  hiddenOf,
  partReasonOf,
  questionOfControl,
  questionsOfControl,
} from './searchKinds';

describe('Alt+Q: settings by kind of question (walkthrough Properties H1, H2)', () => {
  it('a control id says which kind of question it belongs to', () => {
    expect(questionOfControl('order.shuffle')).toBe('qti-order-interaction');
    expect(questionOfControl('choice.shuffle')).toBe('qti-choice-interaction');
    expect(questionOfControl('graphic.position.holding')).toBe('qti-position-object-stage');
    expect(questionOfControl('item.title')).toBeNull();
    expect(questionOfControl('page.lang')).toBeNull();
  });

  it('every setting that shows late names a control that exists and says why', () => {
    for (const [id, hidden] of Object.entries(HIDDEN)) {
      expect(id in CONTROLS, id).toBe(true);
      if (hidden.reveal === null) continue;
      expect(hidden.reveal in CONTROLS, hidden.reveal).toBe(true);
      expect(questionOfControl(hidden.reveal), hidden.reveal).toBe(questionOfControl(id));
    }
  });

  it('a setting of a part of the picture has a sentence and no control to go to', () => {
    expect(hiddenOf('graphic.position.tolerance')?.reveal).toBe('graphic.position.pick');
    expect(hiddenOf('graphic.area.shape')?.reveal).toBeNull();
    expect(partReasonOf('graphic.selectPoint.pointX')).toBe('search.hidden.point');
    expect(hiddenOf('choice.shuffle')).toBeUndefined();
  });

  it('a shared control belongs to every kind whose element it sets', () => {
    expect(questionsOfControl('ixclass.orientation', xsdPathsOf('ixclass.orientation'))).toEqual([
      'qti-choice-interaction',
      'qti-order-interaction',
    ]);
    expect(
      questionsOfControl('ixclass.placement', xsdPathsOf('ixclass.placement'))?.toSorted(),
    ).toEqual(['qti-gap-match-interaction', 'qti-match-interaction', 'qti-order-interaction']);
    // A shared setting of the picture panels is not tied to a kind: every one of them shows it.
    expect(questionsOfControl('graphic.messageFew', xsdPathsOf('graphic.messageFew'))).toBeNull();
    expect(questionsOfControl('item.title', xsdPathsOf('item.title'))).toBeNull();
  });
});
