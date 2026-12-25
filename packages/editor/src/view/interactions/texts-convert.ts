/**
 * "Change question type" texts (interacties.md 1.6 and section 3). Every conversion has a few
 * rows What / After the change / Why; they are generated into i18n keys
 * `editor.convert.rule.<rule>.<n>.(what|after|why)`.
 */
type Row = readonly [what: string, after: string, why: string];

export const CONVERT_ROWS: Record<string, readonly Row[]> = {
  'choice-order': [
    [
      'Question and answers',
      'stay, in this order; the numbering is dropped',
      'Put in order has its own layout.',
    ],
    [
      'Correct answer',
      'the current order of the answers becomes the correct order',
      'On the page, the order is the answer. Check it before you save.',
    ],
    [
      'How students answer',
      'they put all answers in order; the answers are shuffled',
      'Students must not see the right order.',
    ],
  ],
  'order-choice': [
    ['Question and answers', 'stay', 'Only the way students answer changes.'],
    [
      'Correct answer',
      'none yet: you mark it again',
      'An order cannot be turned into one correct answer.',
    ],
    ['How students answer', 'they pick one answer', 'That is the default for multiple choice.'],
  ],
  'choice-inline-choice': [
    [
      'Question',
      'becomes the sentence before the dropdown, in a new paragraph',
      'A dropdown stands inside a sentence.',
    ],
    [
      'Answers',
      'become the options of the dropdown (text and formulas only)',
      'Options are inline.',
    ],
    ['Correct answer', 'stays', 'It is still one option.'],
  ],
  'inline-choice-choice': [
    [
      'Sentence',
      'stays, with … where the dropdown stood; the question follows',
      'The sentence is not lost.',
    ],
    ['Options', 'become the answers', 'Same choices, now under the sentence.'],
    [
      'Correct answer',
      'stays',
      '“Text before choosing” and “Answer required” are dropped: multiple choice has no such setting.',
    ],
  ],
  'hottext-choice': [
    [
      'Text',
      'becomes the question, as plain text',
      'The selectable words cannot stay in a question.',
    ],
    ['Selectable words', 'become the answers', 'Each word is one answer.'],
    ['Correct answer', 'stays', 'The number students may pick stays as well.'],
  ],
  'choice-match': [
    ['Answers', 'become the left items; two empty right items are added', 'Match needs two lists.'],
    ['Correct answer', 'is dropped', 'Pairs are a different kind of answer.'],
    [
      'Pairs students may make',
      'up to the number of left items (one per row)',
      'The default for match.',
    ],
  ],
  'match-associate': [
    ['Items', 'both lists become one list, left items first', 'Connect pairs has one list.'],
    [
      'Correct pairs',
      'stay, without a direction',
      'In a pair of the same list, the order does not matter.',
    ],
    ['Limits', 'stay', 'Each item can be used as often as before.'],
  ],
  'associate-match': [
    [
      'Items',
      'for each pair the first item goes left and its partner right; items without a pair go left',
      'Match needs two lists.',
    ],
    [
      'Correct pairs',
      'stay, now with a direction',
      'Check the direction: it may not be the one you want.',
    ],
    ['Right items', 'can be used by several left items', 'The default for match.'],
  ],
  'text-entry-extended-text': [
    [
      'Sentence',
      'stays, with … where the answer box stood; the long answer follows',
      'The sentence is not lost.',
    ],
    [
      'Accepted answers',
      'are dropped',
      'A long answer is scored by a person. Ctrl+Z brings them back.',
    ],
    ['Box length and pattern', 'stay', 'They are still valid.'],
  ],
  'extended-text-text-entry': [
    [
      'Question',
      'becomes the sentence before the answer box',
      'An answer box stands in a sentence.',
    ],
    ['Lines, word counter and format', 'are dropped', 'An answer box has one line of plain text.'],
    ['Accepted answers', 'none yet', 'A long answer had no key.'],
  ],
};

// ---- 3b graphic ----
import { GRAPHIC_CONVERT_ROWS, GRAPHIC_CONVERT_TEXTS } from './graphic/texts-convert-graphic';

const KIND_NAMES: Record<string, string> = {
  choice: 'Multiple choice',
  order: 'Put in order',
  match: 'Match two lists',
  associate: 'Connect pairs',
  'gap-match': 'Drag words into gaps',
  hottext: 'Select words in a text',
  'inline-choice': 'Dropdown in the text',
  'text-entry': 'Answer box in the text',
  'extended-text': 'Long answer',
};

export const CONVERT_TEXTS: Record<string, string> = {
  'editor.convert.title': 'Change question type',
  'editor.convert.from': 'Now',
  'editor.convert.to': 'Change into',
  'editor.convert.notPossible': '(not possible)',
  'editor.convert.what': 'What',
  'editor.convert.after': 'After the change',
  'editor.convert.why': 'Why',
  'editor.convert.change': 'Change',
  'editor.convert.cancel': 'Cancel',
  'editor.convert.table': 'What changes',
  'editor.convert.pick': 'Pick a type to see what changes.',
  'editor.convert.dropped_one': '{{count}} pair could not keep its direction and was dropped.',
  'editor.convert.dropped_other':
    '{{count}} pairs could not keep their direction and were dropped.',
  'editor.convert.typeChanged': 'Question type changed: {{from}} → {{to}}. {{key}} Ctrl+Z undoes.',

  'editor.convert.keyNote.currentOrder':
    'The correct order is the current order of the answers. Check it.',
  'editor.convert.keyNote.none': 'No correct answer yet.',
  'editor.convert.keyNote.kept': 'The correct answer stayed.',
  'editor.convert.keyNote.pairs': 'The correct pairs stayed. Check their direction.',
  'editor.convert.keyNote.pairsKept': 'The correct pairs stayed.',
  'editor.convert.checkOrder': 'The order of the answers is now the correct order. Check it.',
  'editor.convert.checkOrderLabel': 'Check the order',
  'editor.convert.orderIsRight': 'The order is right',
  'editor.convert.no.choice-hottext':
    'Selectable words live in a text. Write the text, select a word and choose Make selectable.',
  'editor.convert.no.match-gap-match':
    'Gap match puts words into a sentence; match pairs two lists. They cannot be turned into each other.',
  'editor.convert.no.gap-match-match':
    'Gap match puts words into a sentence; match pairs two lists. They cannot be turned into each other.',
  'editor.convert.no.choice-inline-choice':
    'A dropdown has one correct answer, and this question has {{count}}. Unmark the others first.',
  'editor.convert.no.blocks':
    'An answer in a dropdown can only hold text and equations, and an answer here holds more.',
  'editor.convert.no.generic':
    'This change is not possible: the two kinds keep their answers in a different shape.',
  'editor.convert.no.same': 'This question already is of this type.',
  'editor.convert.no.noObject': 'Select a question first.',
  'editor.convert.no.nowhere': 'There is no place for the question here.',
};

Object.assign(CONVERT_ROWS, GRAPHIC_CONVERT_ROWS);
Object.assign(CONVERT_TEXTS, GRAPHIC_CONVERT_TEXTS);
for (const [id, name] of Object.entries(KIND_NAMES))
  CONVERT_TEXTS[`editor.convert.kind.${id}`] = name;
for (const [rule, rows] of Object.entries(CONVERT_ROWS)) {
  rows.forEach(([what, after, why], i) => {
    CONVERT_TEXTS[`editor.convert.rule.${rule}.${String(i)}.what`] = what;
    CONVERT_TEXTS[`editor.convert.rule.${rule}.${String(i)}.after`] = after;
    CONVERT_TEXTS[`editor.convert.rule.${rule}.${String(i)}.why`] = why;
  });
}
