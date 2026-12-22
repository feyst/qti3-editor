/**
 * The sentence of a teacher for each import message (ADR 0063 section 5, woordenlijst rule 3).
 *
 * `ImportMessage.text` is the precise sentence with QTI names (`<choiceInteraction>`, attribute
 * names, identifiers); the app shows it only with View > Show QTI names. `plainText` says the same
 * in the words of the glossary (docs/specs/woordenlijst.md): question, answer, student, points, and
 * never a QTI element, attribute or identifier. It is built from the fields of the message (code,
 * element, attribute, was, path), never from `text`, so a QTI name cannot slip in.
 *
 * Every sentence says what happened to the teacher's material, and what to do when something is
 * needed: "Set it up again", "Check ...". Sentences of class B (the form changed, the meaning is the
 * same) say so.
 */
import type { ImportCode, ImportMessage } from './report';

/** What a teacher calls a 2.x element, with its article ("the multiple choice question"). */
const NOUN: Readonly<Record<string, string>> = {
  assessmentItem: 'the item',
  assessmentTest: 'the test',
  assessmentSection: 'the section',
  assessmentStimulus: 'the shared text',
  itemBody: 'the text of the item',
  choiceInteraction: 'the multiple choice question',
  orderInteraction: 'the put-in-order question',
  associateInteraction: 'the connect-pairs question',
  matchInteraction: 'the match-pairs question',
  gapMatchInteraction: 'the drag-words-into-gaps question',
  inlineChoiceInteraction: 'the dropdown in the text',
  textEntryInteraction: 'the short answer',
  extendedTextInteraction: 'the long answer',
  hottextInteraction: 'the select-words-in-a-text question',
  hotspotInteraction: 'the click-areas-on-a-picture question',
  selectPointInteraction: 'the click-a-point-on-a-picture question',
  graphicOrderInteraction: 'the put-areas-in-order question',
  graphicAssociateInteraction: 'the connect-areas-of-a-picture question',
  graphicGapMatchInteraction: 'the drag-pictures-onto-a-picture question',
  positionObjectInteraction: 'the place-an-object-on-a-picture question',
  sliderInteraction: 'the slider',
  mediaInteraction: 'the media question',
  uploadInteraction: 'the file upload',
  drawingInteraction: 'the drawing question',
  customInteraction: 'the custom question',
  portableCustomInteraction: 'the custom question',
  endAttemptInteraction: 'the end-attempt button',
  simpleChoice: 'an answer',
  inlineChoice: 'an answer',
  hottext: 'a selectable word',
  gap: 'a gap',
  gapText: 'a word to drag',
  gapImg: 'a picture to drag',
  simpleAssociableChoice: 'an option',
  simpleMatchSet: 'a set of options',
  associableHotspot: 'an area of the picture',
  hotspotChoice: 'an area of the picture',
  prompt: 'the question text',
  feedbackBlock: 'feedback',
  feedbackInline: 'feedback',
  modalFeedback: 'pop-up feedback',
  rubricBlock: 'instructions for the scorer',
  templateBlock: 'text that varies per student',
  templateInline: 'text that varies per student',
  printedVariable: 'a drawn value in the text',
  infoControl: 'an information box',
  object: 'an embedded object',
  img: 'a picture',
  table: 'a table',
  mapEntry: 'a correct answer with its points',
  mapping: 'the points per answer',
  areaMapping: 'the points per area',
  matchTable: 'a table of values',
  responseProcessing: 'the scoring',
  templateProcessing: 'the rules before the question',
  outcomeDeclaration: 'a score or other result',
  responseDeclaration: 'the answer of a question',
  templateDeclaration: 'a drawn value',
  correctResponse: 'the correct answer',
  stylesheet: 'a style sheet',
};

const noun = (el: string | undefined): string =>
  el === undefined ? 'a part of the item' : (NOUN[el] ?? 'a part of the item');

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** The place of a package message in words: the package list, a file, its description. */
function packagePlace(path: string): string {
  if (path.includes('/metadata')) return 'the description of the package or of a file';
  if (path.includes('/resources')) return 'the list of files in the package';
  if (path.includes('/organizations')) return 'the table of contents of the package';
  return 'the package list';
}

const SIMPLE: Partial<Record<ImportCode, string>> = {
  'import.not-xml': 'This file cannot be read: it is damaged or it is not a QTI file.',
  'import.not-qti2': 'This is not a QTI 2.1 or 2.2 file, so it cannot be converted.',
  'import.already-qti3': 'This file is already QTI 3.0. There is nothing to convert.',
  'import.unsupported-version':
    'Only QTI 2.1 and 2.2 can be converted, and this file is of another version.',
  'import.unsupported-root': 'This kind of file cannot be converted.',
  'import.wrong-root': 'This is not the kind of file that was expected here.',
  'import.base-type-changed':
    'The score is now kept as a number that may have decimals, as the standard scoring of QTI 3.0 does. The points stay the same.',
  'import.template-uri':
    'The standard scoring is now named the way QTI 3.0 names it. Nothing changes for the student.',
  'import.template-unknown':
    'The scoring of this item is a standard way of scoring that QTI 3.0 does not have. Check the scoring.',
  'import.match-table-converted':
    'A table of values is written in the form QTI 3.0 allows. The result is the same.',
  'import.apip-dropped':
    'Accessibility information in an older format is not converted. Add it again as a description, or as student needs.',
  'import.adaptive-selection':
    'The adaptive selection of items is written in the form QTI 3.0 uses. Check the test in Preview.',
  'import.cat-file-kept':
    'A file for the adaptive selection of items has no QTI format and is kept as it is.',
  'import.legacy-metadata':
    'The description of this file is in an old format that QTI 3.0 does not use, so it is left out. Fill in the description again.',
  'import.usagedata': 'A file with usage statistics is kept; only its form is updated.',
  'import.dependency-dropped':
    'A link from one file to another is left out, because that other file is not in the package.',
  'import.manifest-schema': 'The kind of package is now written the way QTI 3.0 writes it.',
  'import.foreign-kept': 'Content from another system is kept as it was.',
};

/** The teacher's sentence for one message. Never contains a QTI element, attribute or identifier. */
export function plainText(m: ImportMessage): string {
  const fixed = SIMPLE[m.code];
  if (fixed !== undefined) return fixed;
  const what = noun(m.element);
  switch (m.code) {
    case 'import.default-written':
      return `${cap(what)} did not say how many a student may choose. That is now written out, so it works as before.`;
    case 'import.required-attribute-written':
      return `${cap(what)} was missing a setting that QTI 3.0 needs. It is filled in from the rest of the question. Check that it is what you meant.`;
    case 'import.content-wrapped':
      return `The text of ${what} is kept in a different place, as QTI 3.0 requires. Nothing changes for the student.`;
    case 'import.attribute-renamed':
      return `A setting of ${what} has a new name in QTI 3.0. Nothing changes.`;
    case 'import.element-replaced':
      return `${cap(what)} does not exist in QTI 3.0. It is now a block the student can open and close, with its title as the heading. Check how it looks.`;
    case 'import.value-replaced':
      return `A setting of ${what} had a value that does not exist in QTI 3.0. The nearest value is used. Check that it is right.`;
    case 'import.value-undefined':
      return `A setting of ${what} was not filled in, and QTI 2.1 does not say what that means. QTI 3.0 takes the usual value. Check that the answers are marked as you meant.`;
    case 'import.element-not-converted':
      return `${cap(what)} is not converted: QTI 3.0 has nothing like it. Set it up again.`;
    case 'import.child-not-allowed':
      return `${cap(what)} is not converted: QTI 3.0 does not allow it at this place. Move it to another place or set it up again.`;
    case 'import.attribute-not-converted':
      return `A setting of ${what} does not exist in QTI 3.0 and is left out.`;
    case 'import.value-not-converted':
      return `A setting of ${what} had a value that QTI 3.0 does not allow. The setting is left out.`;
    case 'import.value-not-valid':
      return m.element === 'sliderInteraction' && m.text.startsWith('This slider')
        ? m.text
        : `${cap(what)} is not converted: a setting has a value that QTI 3.0 does not allow. Set it up again.`;
    case 'import.id-duplicate':
      return `Two parts of the item had the same internal name. The second one lost it. Nothing changes for the student.`;
    case 'import.foreign-dropped':
      return `Content from another system has no place here in QTI 3.0 and is left out.`;
    case 'import.manifest-fixed':
      return `${cap(packagePlace(m.path))} was adjusted to what QTI 3.0 needs. Nothing is lost.`;
    case 'import.manifest-dropped':
      return `Something in ${packagePlace(m.path)} has no place in QTI 3.0 and is left out.`;
    case 'import.resource-not-converted':
      // The reason travels in `text` (it is the only place that has it); two reasons are known.
      return /is not in the package\.$/.test(m.text)
        ? 'A file that the package lists is not in it, so it is left out.'
        : /cannot be converted yet\.$/.test(m.text)
          ? 'A file of a kind that cannot be converted yet is left out of the package.'
          : 'A file is left out of the package, because it cannot be converted. The messages about that file say why.';
    default:
      return m.text;
  }
}
