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
import type { ApipPart, ImportCode, ImportMessage } from './report';

/** What a teacher calls a 2.x element, with its article ("the multiple choice question"). */
const NOUN: Readonly<Record<string, string>> = {
  assessmentItem: 'the item',
  assessmentTest: 'the test',
  assessmentSection: 'the section',
  assessmentStimulus: 'the shared text',
  itemBody: 'the text of the item',
  choiceInteraction: 'the "Multiple choice" question',
  orderInteraction: 'the "Put in order" question',
  associateInteraction: 'the "Connect pairs" question',
  matchInteraction: 'the "Match pairs" question',
  gapMatchInteraction: 'the "Drag words into gaps" question',
  inlineChoiceInteraction: 'the "Dropdown in text" question',
  textEntryInteraction: 'the "Short answer" question',
  extendedTextInteraction: 'the "Long answer" question',
  hottextInteraction: 'the "Select words in a text" question',
  hotspotInteraction: 'the "Click areas on a picture" question',
  selectPointInteraction: 'the "Click a point on a picture" question',
  graphicOrderInteraction: 'the "Put areas of a picture in order" question',
  graphicAssociateInteraction: 'the "Connect areas of a picture" question',
  graphicGapMatchInteraction: 'the "Drag pictures onto a picture" question',
  positionObjectInteraction: 'the "Place an object on a picture" question',
  positionObjectStage: 'the "Place an object on a picture" question',
  sliderInteraction: 'the "Slider" question',
  mediaInteraction: 'the "Media" question',
  uploadInteraction: 'the "File upload" question',
  drawingInteraction: 'the "Drawing on a picture" question',
  customInteraction: 'the "Custom question"',
  portableCustomInteraction: 'the "Custom question"',
  endAttemptInteraction: 'the "End attempt button"',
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
  rubricBlock: 'a block of instructions',
  templateBlock: 'a "Text shown only when…" block',
  templateInline: 'a "Words shown only when…" part',
  printedVariable: 'a drawn value in the text',
  infoControl: 'an information box',
  object: 'an embedded object',
  img: 'a picture',
  table: 'a table',
  mapEntry: 'an answer with its points',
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

/** A part without a name of its own: of the test when the message comes from a test or section. */
const fallback = (path: string): string =>
  /^\/assessment(Test|Section)\b/.test(path) ? 'a part of the test' : 'a part of the item';

const noun = (el: string | undefined, path: string): string =>
  el === undefined ? fallback(path) : (NOUN[el] ?? fallback(path));

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** The place of a package message in words: the packing list, a file, its description. */
function packagePlace(path: string): string {
  if (path.includes('/metadata')) return 'the label of the package or of a file';
  if (path.includes('/resources')) return 'the list of files in the package';
  if (path.includes('/organizations')) return 'the table of contents of the package';
  return 'the packing list';
}

const SIMPLE: Partial<Record<ImportCode, string>> = {
  'import.not-xml':
    'This file is damaged or incomplete, so it cannot be read. Export it again from the program it came from.',
  'import.not-qti2':
    'This is not a QTI 2.1 or 2.2 file, so it cannot be converted. Check that you chose the right file.',
  'import.already-qti3': 'This file is not in an older format. There is nothing to convert.',
  'import.unsupported-version':
    'Only QTI 2.1 and 2.2 can be converted, and this file is of another version.',
  'import.base-type-changed':
    'The score is now kept as a number that may have decimals, as the standard scoring of QTI 3.0.1 does. The points stay the same.',
  'import.template-uri':
    'The standard scoring is now named the way QTI 3.0.1 names it. Nothing changes for the student.',
  'import.template-unknown':
    'This item uses a scoring template that is not one of the standard templates of QTI 3.0.1. Not every player can score it. Set up the scoring again, or check that your player knows this template.',
  'import.match-table-converted':
    'A table of values is written in the form QTI 3.0.1 allows. The result is the same.',
  'import.adaptive-selection':
    'The adaptive selection of items is written in the form QTI 3.0.1 uses. It still needs the external program that picks the items; Preview does not pick them. Nothing to do.',
  'import.unlisted-converted':
    'This file was not on the packing list as a question of its own. It is converted too.',
  'import.cat-file-kept':
    'A file for the adaptive selection of items has no QTI format and is kept as it is.',
  'import.legacy-metadata':
    'The label of this file (for example keywords, author or rights) is in an old format that QTI 3.0.1 does not use, so it is left out. Fill in the label again if you need it.',
  'import.dependency-dropped':
    'A link from one file to another is left out, because that other file is not in the package.',
  'import.manifest-schema': 'The kind of package is now written the way QTI 3.0.1 writes it.',
  'import.foreign-kept': 'Content from another system is kept as it was.',
};

const moved = (what: string): string =>
  `${what} from the older format is now under Alternatives. Check it in Preview.`;
const lost = (what: string): string =>
  `${what} from the older format cannot be converted and is left out.`;

const APIP_CONVERTED: Readonly<Partial<Record<ApipPart, string>>> = {
  spoken: moved('Spoken text'),
  braille: moved('Braille text'),
  tactile: moved('The text for touch graphics'),
  signing: moved('Sign language video'),
  translation: moved('Word translations'),
  guidance: moved('Help for language learners'),
  emphasis: 'Words to emphasise are marked, for students who have that support.',
  materials: 'Calculator, ruler and other materials are kept with the item.',
  order:
    'The reading order of the older format is not needed: the item is read from top to bottom.',
};

const APIP_DROPPED: Readonly<Record<ApipPart, string>> = {
  spoken: lost('Some spoken text'),
  braille: lost('Some braille text'),
  tactile: lost('Some text for touch graphics'),
  signing: lost('Some sign language video'),
  translation: lost('Some word translations'),
  guidance: lost('Some help for language learners'),
  emphasis: lost('Some emphasis on words'),
  materials: lost('Some materials'),
  order: lost('The reading order'),
  'voice-speed': lost('The speed of a recording'),
  'signing-animation': lost('Sign language animation'),
  'cognitive-guidance':
    'Thinking hints from the older format are kept in the file, but players do not show them.',
  duplicate:
    'The same text had two versions of one kind of support; only the first is kept. Check it under Alternatives.',
  link: 'Accessibility information that belongs to a part of the content that cannot be found exactly is left out. Add it again under Alternatives.',
  'reading-passage':
    'A text for students to read, from the older format, is left out. Add it as a shared text if students need it.',
  lexicon:
    'A pronunciation list from the older format is left out. Add the pronunciation under Alternatives.',
  reveal: lost('Another way to show part of the content'),
  masking: lost('Hiding parts of the screen'),
  scaffold: lost('Step by step help'),
  chunk: lost('Showing content in pieces'),
  'answer-reduction': lost('Showing fewer choices'),
  other: lost('Some accessibility information'),
};

/** Sentences that differ per situation of a code (`variant`, `kind`); `undefined` when there is none. */
function situationText(m: ImportMessage): string | undefined {
  switch (m.code) {
    case 'import.not-xml':
      if (m.variant === 'manifest')
        return 'The packing list of this package is damaged, so the package could not be read. Export the package again from the program it came from.';
      if (m.variant === 'usage-data')
        return 'The item statistics in this package are damaged and are left out. The items and tests are not affected. Export the statistics again if you need them.';
      return undefined;
    case 'import.base-type-changed':
      return m.variant === 'kept'
        ? 'The score stays a whole number, because this item does not use standard scoring. If points can be split, allow decimals for the score in Scoring.'
        : undefined;
    case 'import.apip-converted':
      return (
        (m.part && APIP_CONVERTED[m.part]) ??
        'Accessibility information from the older format is now under Alternatives. Check it in Preview.'
      );
    case 'import.apip-dropped':
      return APIP_DROPPED[m.part ?? 'other'];
    case 'import.unsupported-root':
      if (m.variant === 'failed')
        return 'This file could not be converted. The file itself is not changed.';
      return m.kind === undefined
        ? 'Only an item can be opened on its own, and this file is not an item. Open the zip file of the whole package instead.'
        : `Only an item can be opened on its own. This file is a ${m.kind}. Open the zip file of the whole package instead.`;
    case 'import.wrong-root':
      return `The packing list says this file is ${m.kind === undefined ? 'another kind of file' : `${m.kind === 'item' ? 'an' : 'a'} ${m.kind}`}, but it holds something else, so it is left out. Check the file in the program it came from and export the package again.`;
    case 'import.usagedata':
      if (m.variant === 'empty')
        return 'The item statistics file is empty and is kept as it is. Nothing to do.';
      if (m.variant === 'unknown')
        return 'The item statistics are not in a format the editor knows. They are kept as they are. Nothing to do, unless another program has to read them.';
      if (m.variant === 'converted')
        return 'The item statistics were converted to QTI 3.0.1. Nothing to do.';
      return 'A file with item statistics is kept as it is. Nothing to do.';
    default:
      return undefined;
  }
}

/** The teacher's sentence for one message. Never contains a QTI element, attribute or identifier. */
export function plainText(m: ImportMessage): string {
  const situation = situationText(m);
  if (situation !== undefined) return situation;
  const fixed = SIMPLE[m.code];
  if (fixed !== undefined) return fixed;
  const what = noun(m.element, m.path);
  switch (m.code) {
    case 'import.picture-object':
      if (m.variant === 'no-description')
        return `A picture of ${what} has no description. Describe it for people who cannot see it.`;
      if (m.variant === 'kept')
        return `A file of ${what} is not stored as an ordinary picture, so it may not show in Preview. Replace it with a picture.`;
      return `A picture of ${what} is written the way QTI 3.0.1 writes pictures. Nothing changes for the student.`;
    case 'import.default-written':
      return `${cap(what)} did not say how many a student may choose. QTI 2.1 then allows any number, and that is now written out. Check how many a student may pick in Properties.`;
    case 'import.required-attribute-written':
      return `${cap(what)} was missing a setting that QTI 3.0.1 needs. It is filled in from the rest of the question. Check that it is what you meant.`;
    case 'import.content-wrapped':
      return `The text of ${what} is kept in a different place, as QTI 3.0.1 requires. Nothing changes for the student.`;
    case 'import.attribute-renamed':
      return `A setting of ${what} has a new name in QTI 3.0.1. Nothing changes.`;
    case 'import.element-replaced':
      return `${cap(what)} does not exist in QTI 3.0.1. It is now a block the student can open and close, with its title as the heading. Check how it looks.`;
    case 'import.identifier-renamed':
      return 'Some internal names, such as those of answers, had characters QTI 3.0.1 does not allow. They were changed everywhere they are used; nothing you see changes.';
    case 'import.value-replaced':
      return `A setting of ${what} had a value that does not exist in QTI 3.0.1. The nearest value is used. Check that it is right.`;
    case 'import.value-undefined':
      return m.element === 'mapEntry'
        ? 'For an answer with points it was not stated whether capitals count. QTI 2.1 leaves that open; QTI 3.0.1 then ignores capitals, so "Paris" and "paris" get the same points. If capitals should count, turn off "Ignore capitals" in Properties.'
        : `A setting of ${what} was not filled in, and QTI 2.1 does not say what that means. QTI 3.0.1 takes its default value. Check that the question works as you meant.`;
    case 'import.element-not-converted':
      return `${cap(what)} is not converted: QTI 3.0.1 has nothing like it. Set it up again.`;
    case 'import.child-not-allowed':
      return `${cap(what)} is not converted: QTI 3.0.1 does not allow it at this place. Move it to another place or set it up again.`;
    case 'import.attribute-not-converted':
      return `A setting of ${what} does not exist in QTI 3.0.1 and is left out.`;
    case 'import.value-not-converted':
      return `A setting of ${what} had a value that QTI 3.0.1 does not allow. The setting is left out.`;
    case 'import.value-not-valid':
      return m.element === 'sliderInteraction' && m.text.startsWith('This slider')
        ? m.text
        : `${cap(what)} is not converted: a setting has a value that QTI 3.0.1 does not allow. Set it up again.`;
    case 'import.id-duplicate':
      return `Two parts of the item had the same internal name. The second one lost it. Nothing changes for the student.`;
    case 'import.foreign-dropped':
      return `Content from another system has no place here in QTI 3.0.1 and is left out.`;
    case 'import.manifest-fixed':
      return `${cap(packagePlace(m.path))} was adjusted to what QTI 3.0.1 needs. Nothing is lost.`;
    case 'import.manifest-dropped':
      return `Something in ${packagePlace(m.path)} has no place in QTI 3.0.1 and is left out.`;
    case 'import.resource-not-converted':
      // The reason travels in `text` (it is the only place that has it); two reasons are known.
      return /is not in the package\.$/.test(m.text)
        ? 'A file on the packing list is not in the package, so it is left out.'
        : /cannot be converted yet\.$/.test(m.text)
          ? 'A file of a kind that cannot be converted yet is left out of the package.'
          : 'A file is left out of the package, because it cannot be converted. The messages about that file say why.';
    default:
      return m.text;
  }
}
