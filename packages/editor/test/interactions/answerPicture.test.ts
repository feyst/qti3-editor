import { createElement, text, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import {
  answerPictureOf,
  isPictureRow,
  setAnswerPicture,
  withRowText,
} from '../../src/view/interactions/answerPicture';

const q = (name: string, attrs: Record<string, string>, children: XmlElement['children'] = []) =>
  createElement(name as 'p', attrs, children as never) as XmlElement;

const choice = (id: string, children: XmlElement['children'] = []) =>
  q('qti-simple-choice', { identifier: id }, children);
const interaction = (...rows: XmlElement[]) =>
  q('qti-choice-interaction', { 'response-identifier': 'RESPONSE', 'max-choices': '1' }, rows);

describe('a picture in an answer (ux-jury P1-1; info§5.132: the XSD allows flow content in qti-simple-choice)', () => {
  it('puts the picture after the words and before the feedback, and reads it back', () => {
    const feedback = q(
      'qti-feedback-inline',
      { identifier: 'FB', 'outcome-identifier': 'F', 'show-hide': 'show' },
      [text('Right')],
    );
    const xml = interaction(choice('A', [text('A cat'), feedback]));
    const out = setAnswerPicture(xml, 'A', { src: 'cat.png', alt: 'A cat' });
    const row = out.children[0] as XmlElement;
    expect(row.children.map((c) => (c.kind === 'element' ? c.name : 'text'))).toEqual([
      'text',
      'img',
      'qti-feedback-inline',
    ]);
    expect(answerPictureOf(out, 'A')).toEqual({ src: 'cat.png', alt: 'A cat' });
  });

  it('changes the picture in place and deletes it with null; the words stay', () => {
    let xml = setAnswerPicture(interaction(choice('A', [text('Words')])), 'A', {
      src: 'a.png',
      alt: 'one',
    });
    xml = setAnswerPicture(xml, 'A', { src: 'b.png', alt: 'two' });
    expect(answerPictureOf(xml, 'A')).toEqual({ src: 'b.png', alt: 'two' });
    expect(
      (xml.children[0] as XmlElement).children.filter((c) => c.kind === 'element'),
    ).toHaveLength(1);
    xml = setAnswerPicture(xml, 'A', null);
    expect(answerPictureOf(xml, 'A')).toBeNull();
    expect((xml.children[0] as XmlElement).children).toEqual([text('Words')]);
  });

  it('typing in the row keeps the picture', () => {
    const row = choice('A', [text('old'), q('img', { src: 'a.png', alt: 'x' })]);
    const next = withRowText(row, 'new');
    expect(next.children[0]).toEqual(text('new'));
    expect((next.children[1] as XmlElement).name).toBe('img');
    expect(withRowText(row, '').children).toHaveLength(1);
  });

  it('only answers and options take a picture directly (not a gap word, which is text only)', () => {
    expect(isPictureRow(choice('A'))).toBe(true);
    expect(
      isPictureRow(q('qti-simple-associable-choice', { identifier: 'a', 'match-max': '1' })),
    ).toBe(true);
    expect(isPictureRow(q('qti-gap-text', { identifier: 'g', 'match-max': '1' }))).toBe(false);
  });

  it('keeps the size the author chose in pixels, and none when empty (walkthrough H7)', () => {
    const xml = interaction(choice('A', [text('A cat')]));
    const sized = setAnswerPicture(xml, 'A', {
      src: 'cat.png',
      alt: 'A cat',
      width: '96',
      height: '64',
    });
    const img = (sized.children[0] as XmlElement).children.find(
      (c) => c.kind === 'element' && c.name === 'img',
    ) as XmlElement;
    expect(img.attributes).toMatchObject({ width: '96', height: '64' });
    expect(answerPictureOf(sized, 'A')).toEqual({
      src: 'cat.png',
      alt: 'A cat',
      width: '96',
      height: '64',
    });
    const plain = setAnswerPicture(sized, 'A', { src: 'cat.png', alt: 'A cat' });
    expect(answerPictureOf(plain, 'A')).toEqual({ src: 'cat.png', alt: 'A cat' });
  });
});
