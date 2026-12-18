import { parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { itemName, MAX } from './documentTitle';

// The name of an item for the teacher (woordenlijst rule 4; lead 2026-12-12, doorloop 4.3).
const item = (title: string, body: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" xmlns:ssml="http://www.w3.org/2010/10/synthesis" identifier="item-1" title="${title}" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-item-body>${body}</qti-item-body>
</qti-assessment-item>`);

const CHOICE = `<qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
  <qti-prompt>Which of these are prime numbers?</qti-prompt>
  <qti-simple-choice identifier="A">2</qti-simple-choice>
  <qti-simple-choice identifier="B">4</qti-simple-choice>
</qti-choice-interaction>`;

describe('itemName: title, else the first line of text, else Untitled item', () => {
  it('[asi-3.0.1:qti-assessment-item/@title] the title wins', () => {
    expect(itemName(item('Primes', CHOICE))).toBe('Primes');
  });

  it('[asi-3.0.1:qti-prompt] without a title: the prompt, not the answers', () => {
    expect(itemName(item('', CHOICE))).toBe('Which of these are prime numbers?');
    expect(itemName(item('  ', CHOICE))).toBe('Which of these are prime numbers?');
  });

  it('the first line of the body comes before the question in it; one line only', () => {
    expect(itemName(item('', `<p>Read the text.</p><p>Then answer.</p>${CHOICE}`))).toBe(
      'Read the text.',
    );
  });

  it('[asi-3.0.1:qti-gap-match-interaction] a gap match is named by its sentence, without the words to drag', () => {
    expect(
      itemName(
        item(
          '',
          `<qti-gap-match-interaction response-identifier="RESPONSE" max-associations="1">
            <qti-gap-text identifier="W1" match-max="1">blue</qti-gap-text>
            <p>The sky is <qti-gap identifier="G1"/> today.</p>
          </qti-gap-match-interaction>`,
        ),
      ),
    ).toBe('The sky is today.');
  });

  it('text for screen readers only, hidden text, what speech says and feedback are not the name', () => {
    expect(
      itemName(
        item(
          '',
          `<p class="qti-visually-hidden">Spoken only</p><p class="qti-hidden">Hidden</p>
           <qti-feedback-block outcome-identifier="FEEDBACK" identifier="F" show-hide="show"><p>Well done</p></qti-feedback-block>
           <p>Is <ssml:sub alias="H two O">H2O</ssml:sub> water?</p>`,
        ),
      ),
    ).toBe('Is H2O water?');
  });

  it(`a long first line is cut at a word before ${String(MAX)} characters, with …`, () => {
    const long =
      'In the year 1600 the Dutch East India Company was not yet founded but many ships already sailed';
    const name = itemName(item('', `<p>${long}</p>`));
    expect(name.length).toBeLessThanOrEqual(MAX);
    expect(name.endsWith('…')).toBe(true);
    expect(long.startsWith(name.slice(0, -1))).toBe(true);
    expect(name.slice(0, -1).endsWith(' ')).toBe(false);
  });

  it('without title and text: Untitled item, with its number when there is one', () => {
    const empty = item('', '<p> </p>');
    expect(itemName(empty)).toBe('Untitled item');
    expect(itemName(empty, 2)).toBe('Untitled item 2');
  });
});
