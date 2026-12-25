/**
 * The sentence of a teacher for each import message (ADR 0063 section 5, woordenlijst rule 3).
 *
 * `ImportMessage.text` is the precise sentence with QTI names (`<choiceInteraction>`, attribute
 * names, identifiers); the app shows it only with View > Show QTI names. `plainText` says the same
 * in the words of the glossary (docs/specs/woordenlijst.md): question, answer, student, points, and
 * never a QTI element, attribute or identifier. It is built from the fields of the message (code,
 * element, attribute, was, path), never from `text`, so a QTI name cannot slip in.
 *
 * The sentences are a catalogue (`PLAIN_TEXTS`, key to English text with `{{what}}` slots), and
 * `plainParts` says which key a message takes, so that the app can show them in the language of its
 * UI; `plainText` is the English of it.
 *
 * Every sentence says what happened to the teacher's material, and what to do when something is
 * needed: "Set it up again", "Check ...". Sentences of class B (the form changed, the meaning is the
 * same) say so.
 */
import type { ImportMessage } from './report';

/**
 * Every sentence by key; `noun.*` and `place.*` fill `{{What}}` and `{{Place}}`. They only stand as a
 * label before a colon, never inside a sentence: a language with articles and cases cannot put one
 * form of a noun in every place.
 */
export const PLAIN_TEXTS = {
  'noun.assessmentItem': 'the item',
  'noun.assessmentTest': 'the test',
  'noun.assessmentSection': 'the section',
  'noun.assessmentStimulus': 'the shared text',
  'noun.itemBody': 'the text of the item',
  'noun.choiceInteraction': 'the "Multiple choice" question',
  'noun.orderInteraction': 'the "Put in order" question',
  'noun.associateInteraction': 'the "Connect pairs" question',
  'noun.matchInteraction': 'the "Match pairs" question',
  'noun.gapMatchInteraction': 'the "Drag words into gaps" question',
  'noun.inlineChoiceInteraction': 'the "Dropdown in text" question',
  'noun.textEntryInteraction': 'the "Short answer" question',
  'noun.extendedTextInteraction': 'the "Long answer" question',
  'noun.hottextInteraction': 'the "Select words in a text" question',
  'noun.hotspotInteraction': 'the "Click areas on a picture" question',
  'noun.selectPointInteraction': 'the "Click a point on a picture" question',
  'noun.graphicOrderInteraction': 'the "Put areas of a picture in order" question',
  'noun.graphicAssociateInteraction': 'the "Connect areas of a picture" question',
  'noun.graphicGapMatchInteraction': 'the "Drag pictures onto a picture" question',
  'noun.positionObjectInteraction': 'the "Place an object on a picture" question',
  'noun.positionObjectStage': 'the "Place an object on a picture" question',
  'noun.sliderInteraction': 'the "Slider" question',
  'noun.mediaInteraction': 'the "Media" question',
  'noun.uploadInteraction': 'the "File upload" question',
  'noun.drawingInteraction': 'the "Drawing on a picture" question',
  'noun.customInteraction': 'the "Custom question"',
  'noun.portableCustomInteraction': 'the "Custom question"',
  'noun.endAttemptInteraction': 'the "End attempt button"',
  'noun.simpleChoice': 'an answer',
  'noun.inlineChoice': 'an answer',
  'noun.hottext': 'a selectable word',
  'noun.gap': 'a gap',
  'noun.gapText': 'a word to drag',
  'noun.gapImg': 'a picture to drag',
  'noun.simpleAssociableChoice': 'an option',
  'noun.simpleMatchSet': 'a set of options',
  'noun.associableHotspot': 'an area of the picture',
  'noun.hotspotChoice': 'an area of the picture',
  'noun.prompt': 'the question text',
  'noun.feedbackBlock': 'feedback',
  'noun.feedbackInline': 'feedback',
  'noun.modalFeedback': 'pop-up feedback',
  'noun.rubricBlock': 'a block of instructions',
  'noun.templateBlock': 'a "Text shown only when…" block',
  'noun.templateInline': 'a "Words shown only when…" part',
  'noun.printedVariable': 'a drawn value in the text',
  'noun.infoControl': 'an information box',
  'noun.object': 'an embedded object',
  'noun.img': 'a picture',
  'noun.table': 'a table',
  'noun.mapEntry': 'an answer with its points',
  'noun.mapping': 'the points per answer',
  'noun.areaMapping': 'the points per area',
  'noun.matchTable': 'a table of values',
  'noun.responseProcessing': 'the scoring',
  'noun.templateProcessing': 'the rules before the question',
  'noun.outcomeDeclaration': 'a score or other result',
  'noun.responseDeclaration': 'the answer of a question',
  'noun.templateDeclaration': 'a drawn value',
  'noun.correctResponse': 'the correct answer',
  'noun.stylesheet': 'a style sheet',
  'noun.partOfTest': 'a part of the test',
  'noun.partOfItem': 'a part of the item',
  'place.metadata': 'the label of the package or of a file',
  'place.resources': 'the list of files in the package',
  'place.organizations': 'the table of contents of the package',
  'place.packingList': 'the packing list',
  'import.not-xml':
    'This file is damaged or incomplete, so it cannot be read. Export it again from the program it came from.',
  'import.not-qti2':
    'This is not a QTI 2.1 or 2.2 file, so it cannot be converted. Check that you chose the right file.',
  'import.already-qti3': 'This file is not in an older format. There is nothing to convert.',
  'import.unsupported-version':
    'Only QTI 2.1 and 2.2 can be converted, and this file is of another version.',
  'import.base-type-changed':
    'The score is now kept as a number that may have decimals, as QTI 3.0.1 requires. The points stay the same.',
  'import.base-type-changed.result':
    '{{What}}: a result is now kept as a number that may have decimals, because a scoring rule gives it one. QTI 3.0.1 requires the two to match. The points stay the same.',
  'import.base-type-changed.values':
    '{{What}}: a scoring rule put a whole number where a number with decimals belongs. It is now written as a decimal number, as QTI 3.0.1 requires. The points stay the same.',
  'import.source-error.score-type':
    '{{What}}: the score is not stored as a number, so it cannot be counted. This was already so in the original: set up the score again in Scoring.',
  'import.source-error.passed-type':
    'Whether the student passed is not stored as yes or no. This was already so in the original: set it up again in Scoring.',
  'import.source-error.rule-number':
    '{{What}}: a scoring rule mixes whole numbers and decimal numbers, which QTI 3.0.1 does not allow. This was already so in the original: check the score in Scoring and choose the scoring again.',
  'import.source-error.rule-type':
    '{{What}}: a scoring rule puts a value of the wrong kind into a result, so the result can be wrong or stay empty. This was already so in the original: check the score in Scoring and choose the scoring again.',
  'import.source-error.rule-target':
    '{{What}}: a scoring rule writes to a result that does not exist, so it has no effect. This was already so in the original: check the score in Scoring and choose the scoring again.',
  'import.source-error.rule-table':
    '{{What}}: a scoring rule looks something up in a table that is not there. This was already so in the original: check the score in Scoring and choose the scoring again.',
  'import.source-error':
    '{{What}}: the scoring has a mistake that was already in the original. Check the score in Scoring.',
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
  'apip.converted.spoken':
    'Spoken text from the older format is now under Alternatives. Check it in Preview.',
  'apip.converted.braille':
    'Braille text from the older format is now under Alternatives. Check it in Preview.',
  'apip.converted.tactile':
    'The text for touch graphics from the older format is now under Alternatives. Check it in Preview.',
  'apip.converted.signing':
    'Sign language video from the older format is now under Alternatives. Check it in Preview.',
  'apip.converted.translation':
    'Word translations from the older format are now under Alternatives. Check them in Preview.',
  'apip.converted.guidance':
    'Help for language learners from the older format is now under Alternatives. Check it in Preview.',
  'apip.converted.emphasis': 'Words to emphasise are marked, for students who have that support.',
  'apip.converted.materials': 'Calculator, ruler and other tools are kept with the item.',
  'apip.converted.order':
    'The reading order of the older format is not needed: the item is read from top to bottom.',
  'apip.dropped.spoken':
    'Some spoken text from the older format cannot be converted and is left out.',
  'apip.dropped.braille':
    'Some braille text from the older format cannot be converted and is left out.',
  'apip.dropped.tactile':
    'Some text for touch graphics from the older format cannot be converted and is left out.',
  'apip.dropped.signing':
    'Some sign language video from the older format cannot be converted and is left out.',
  'apip.dropped.translation':
    'Some word translations from the older format cannot be converted and is left out.',
  'apip.dropped.guidance':
    'Some help for language learners from the older format cannot be converted and is left out.',
  'apip.dropped.emphasis':
    'Some emphasis on words from the older format cannot be converted and is left out.',
  'apip.dropped.materials':
    'Some tools from the older format cannot be converted and are left out.',
  'apip.dropped.order':
    'The reading order from the older format cannot be converted and is left out.',
  'apip.dropped.voice-speed':
    'The speed of a recording from the older format cannot be converted and is left out.',
  'apip.dropped.signing-animation':
    'Sign language animation from the older format cannot be converted and is left out.',
  'apip.dropped.cognitive-guidance':
    'Thinking hints from the older format are kept in the file, but players do not show them.',
  'apip.dropped.duplicate':
    'The same text had two versions of one kind of support; only the first is kept. Check it under Alternatives.',
  'apip.dropped.link':
    'Accessibility information that belongs to a part of the content that cannot be found exactly is left out. Add it again under Alternatives.',
  'apip.dropped.reading-passage':
    'A text for students to read, from the older format, is left out. Add it as a shared text if students need it.',
  'apip.dropped.lexicon':
    'A pronunciation list from the older format is left out. Add the pronunciation under Alternatives.',
  'apip.dropped.reveal':
    'Another way to show part of the content from the older format cannot be converted and is left out.',
  'apip.dropped.masking':
    'Hiding parts of the screen from the older format cannot be converted and is left out.',
  'apip.dropped.scaffold':
    'Step by step help from the older format cannot be converted and is left out.',
  'apip.dropped.chunk':
    'Showing content in pieces from the older format cannot be converted and is left out.',
  'apip.dropped.answer-reduction':
    'Showing fewer answers from the older format cannot be converted and is left out.',
  'apip.dropped.other':
    'Some accessibility information from the older format cannot be converted and is left out.',
  'apip.converted.other':
    'Accessibility information from the older format is now under Alternatives. Check it in Preview.',
  'import.not-xml.manifest':
    'The packing list of this package is damaged, so the package could not be read. Export the package again from the program it came from.',
  'import.not-xml.usage-data':
    'The item statistics in this package are damaged and are left out. The items and tests are not affected. Export the statistics again if you need them.',
  'import.base-type-changed.kept':
    'QTI 3.0.1 requires the score to be a decimal number. It stays a whole number here because the scoring rules need a whole number: check those rules, then allow decimals for the score in Scoring.',
  'import.base-type-changed.rules':
    'The score is now kept as a number that may have decimals, as QTI 3.0.1 requires, and the scoring rules are adjusted to match. The points stay the same.',
  'import.unsupported-root.failed':
    'This file could not be converted. The file itself is not changed.',
  'import.unsupported-root':
    'Only an item can be opened on its own, and this file is not an item. Open the zip file of the whole package instead.',
  'import.wrong-root.item':
    'The packing list says this file is an item, but it holds something else, so it is left out. Check the file in the program it came from and export the package again.',
  'import.unsupported-root.test':
    'Only an item can be opened on its own. This file is a test. Open the zip file of the whole package instead.',
  'import.wrong-root.test':
    'The packing list says this file is a test, but it holds something else, so it is left out. Check the file in the program it came from and export the package again.',
  'import.unsupported-root.section':
    'Only an item can be opened on its own. This file is a section. Open the zip file of the whole package instead.',
  'import.wrong-root.section':
    'The packing list says this file is a section, but it holds something else, so it is left out. Check the file in the program it came from and export the package again.',
  'import.unsupported-root.sharedText':
    'Only an item can be opened on its own. This file is a shared text. Open the zip file of the whole package instead.',
  'import.wrong-root.sharedText':
    'The packing list says this file is a shared text, but it holds something else, so it is left out. Check the file in the program it came from and export the package again.',
  'import.wrong-root':
    'The packing list says this file is another kind of file, but it holds something else, so it is left out. Check the file in the program it came from and export the package again.',
  'import.usagedata.empty':
    'The item statistics file is empty and is kept as it is. Nothing to do.',
  'import.usagedata.unknown':
    'The item statistics are not in a format the editor knows. They are kept as they are. Nothing to do, unless another program has to read them.',
  'import.usagedata.converted': 'The item statistics were converted to QTI 3.0.1. Nothing to do.',
  'import.usagedata': 'A file with item statistics is kept as it is. Nothing to do.',
  'import.picture-object.no-description':
    '{{What}}: a picture here has no description. Describe it for people who cannot see it.',
  'import.picture-object.kept':
    '{{What}}: a file here is not stored as an ordinary picture, so it may not show in Preview. Replace it with a picture.',
  'import.picture-object':
    '{{What}}: a picture here is written the way QTI 3.0.1 writes pictures. Nothing changes for the student.',
  'import.default-written':
    '{{What}}: it did not say how many a student may choose. QTI 2.1 then allows any number, and that is now written out. Check how many a student may pick in Properties.',
  'import.required-attribute-written':
    '{{What}}: a setting that QTI 3.0.1 needs was missing. It is filled in from the rest of the question. Check that it is what you meant.',
  'import.content-wrapped':
    '{{What}}: the text is kept in a different place, as QTI 3.0.1 requires. Nothing changes for the student.',
  'import.content-wrapped.inline':
    '{{What}}: this stood on its own, and now stands in a paragraph with the text around it, as QTI 3.0.1 requires. Check the sentence in Preview.',
  'import.attribute-renamed': '{{What}}: a setting has a new name in QTI 3.0.1. Nothing changes.',
  'import.element-replaced':
    '{{What}}: this does not exist in QTI 3.0.1. It is now a block the student can open and close, with its title as the heading. Check how it looks.',
  'import.identifier-renamed':
    'Some internal names, such as those of answers, had characters QTI 3.0.1 does not allow. They were changed everywhere they are used; nothing you see changes.',
  'import.identifier-renamed.spaces':
    'One value of an answer had spaces in it and is now one name. It may have been meant as several answers. Check the score in Scoring.',
  'import.identifier-renamed.root':
    'The internal name of this item or test had characters QTI 3.0.1 does not allow, and was changed. If another system finds it by that name, update the link there.',
  'import.value-replaced':
    '{{What}}: a setting had a value that does not exist in QTI 3.0.1. The nearest value is used. Check that it is right.',
  'import.element-not-converted':
    '{{What}}: not converted, because QTI 3.0.1 has nothing like it. Set it up again.',
  'import.child-not-allowed':
    '{{What}}: not converted, because QTI 3.0.1 does not allow it at this place. Move it to another place or set it up again.',
  'import.attribute-not-converted':
    '{{What}}: a setting does not exist in QTI 3.0.1 and is left out.',
  'import.value-not-converted':
    '{{What}}: a setting had a value that QTI 3.0.1 does not allow. The setting is left out.',
  'import.structure-fixed':
    '{{What}}: some parts were in an order or place the format does not allow. That is put right. Check that it looks as you expect.',
  'import.formatting-dropped':
    'Some formatting, or a link that led nowhere, is left out. The text stays.',
  'import.unusable.object':
    'An embedded file has no source and is left out; any text in its place stays. Add it again.',
  'import.unusable.coords':
    'A corner of an area lay outside the picture and is moved to its edge. Check the area.',
  'import.unusable.href':
    'A question in this test points to a file that is not there. Add the question again.',
  'import.unusable.scoring':
    'A scoring rule of this question is incomplete or unknown and is left out. Check the score in Scoring.',
  'import.unusable.drawing':
    'A rule that draws values before the question is incomplete and left out. Check the drawn values.',
  'import.unusable.totals':
    'A rule for the total score of this test is incomplete and left out. Check the score of the test.',
  'import.unusable.branch':
    'A jump to another part of the test is incomplete and left out. Set it up again.',
  'import.unusable.condition':
    'A condition for showing a part of the test is incomplete and left out, so the part is always shown. Check it.',
  'import.unusable.picture':
    'A question on a picture has no picture and is left out. Add it again with its picture.',
  'import.unusable': 'A part could not be used as it was and is left out.',
  'import.id-duplicate':
    'Two parts of the item had the same internal name. The second one lost it. Nothing changes for the student.',
  'import.foreign-dropped':
    'Content from another system has no place here in QTI 3.0.1 and is left out.',
  'import.manifest-fixed': '{{Place}}: adjusted to what QTI 3.0.1 needs. Nothing is lost.',
  'import.manifest-dropped': '{{Place}}: something here has no place in QTI 3.0.1 and is left out.',
  'import.value-undefined.mapEntry':
    'For an answer with points it was not stated whether capitals count. QTI 2.1 leaves that open; QTI 3.0.1 then ignores capitals, so "Paris" and "paris" get the same points. If capitals should count, turn off "Ignore capitals" in Properties.',
  'import.value-undefined':
    '{{What}}: a setting was not filled in, and QTI 2.1 does not say what that means. QTI 3.0.1 takes its default value. Check that the question works as you meant.',
  'import.value-not-valid':
    '{{What}}: not converted, because a setting has a value that QTI 3.0.1 does not allow. Set it up again.',
  'import.resource-not-converted.missing':
    'A file on the packing list is not in the package, so it is left out.',
  'import.resource-not-converted.kind':
    'A file of a kind that cannot be converted yet is left out of the package.',
  'import.resource-not-converted':
    'A file is left out of the package, because it cannot be converted. The messages about that file say why.',
} as const satisfies Readonly<Record<string, string>>;

export type PlainKey = keyof typeof PLAIN_TEXTS;

/** The sentence of a message: its key, and the keys of the words that fill its slots. */
export interface PlainParts {
  readonly key: PlainKey;
  readonly what?: PlainKey;
  readonly place?: PlainKey;
}

const known = (key: string): PlainKey | undefined =>
  Object.hasOwn(PLAIN_TEXTS, key) ? (key as PlainKey) : undefined;

/** A part without a name of its own: of the test when the message comes from a test or section. */
function noun(element: string | undefined, path: string): PlainKey {
  const named = element === undefined ? undefined : known(`noun.${element}`);
  if (named !== undefined) return named;
  return /^\/assessment(Test|Section)\b/.test(path) ? 'noun.partOfTest' : 'noun.partOfItem';
}

/** The place of a package message in words: the packing list, a file, its description. */
function packagePlace(path: string): PlainKey {
  if (path.includes('/metadata')) return 'place.metadata';
  if (path.includes('/resources')) return 'place.resources';
  if (path.includes('/organizations')) return 'place.organizations';
  return 'place.packingList';
}

/** The part of the key that tells the situations of one code apart. */
function situation(m: ImportMessage): string | undefined {
  const kind = m.kind === 'shared text' ? 'sharedText' : m.kind;
  switch (m.code) {
    case 'import.apip-converted':
      return `apip.converted.${known(`apip.converted.${m.part ?? ''}`) ? (m.part ?? '') : 'other'}`;
    case 'import.apip-dropped':
      return `apip.dropped.${m.part ?? 'other'}`;
    case 'import.unsupported-root':
      if (m.variant === 'failed') return `${m.code}.failed`;
      // Only an item can be opened on its own, so an item never gets here: no sentence of its own.
      return (kind === undefined ? undefined : known(`${m.code}.${kind}`)) ?? m.code;
    case 'import.wrong-root':
      return kind === undefined ? m.code : `${m.code}.${kind}`;
    case 'import.value-undefined':
      return m.element === 'mapEntry' ? `${m.code}.mapEntry` : m.code;
    case 'import.resource-not-converted':
      // The reason travels in `text` (it is the only place that has it); two reasons are known.
      if (/is not in the package\.$/.test(m.text)) return `${m.code}.missing`;
      return /cannot be converted yet\.$/.test(m.text) ? `${m.code}.kind` : m.code;
    default:
      return m.variant !== undefined && known(`${m.code}.${m.variant}`)
        ? `${m.code}.${m.variant}`
        : m.code;
  }
}

/** Which sentence of the catalogue a message takes; `undefined` when it brings its own (`text`). */
export function plainParts(m: ImportMessage): PlainParts | undefined {
  // The converter words the slider that cannot be converted itself.
  if (m.code === 'import.value-not-valid' && m.element === 'sliderInteraction') {
    if (m.text.startsWith('This slider')) return undefined;
  }
  const key = known(situation(m) ?? m.code);
  if (key === undefined) return undefined;
  return { key, what: noun(m.element, m.path), place: packagePlace(m.path) };
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** The teacher's sentence for one message. Never contains a QTI element, attribute or identifier. */
export function plainText(m: ImportMessage): string {
  const parts = plainParts(m);
  if (parts === undefined) return m.text;
  const what = parts.what === undefined ? '' : PLAIN_TEXTS[parts.what];
  const place = parts.place === undefined ? '' : PLAIN_TEXTS[parts.place];
  const slots: Readonly<Record<string, string>> = { What: cap(what), Place: cap(place) };
  return PLAIN_TEXTS[parts.key].replace(
    /\{\{(\w+)\}\}/g,
    (all, name: string) => slots[name] ?? all,
  );
}
