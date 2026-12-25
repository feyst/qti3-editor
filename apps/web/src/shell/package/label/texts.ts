import { editorT } from '../../editorTexts';

/**
 * UI texts of the label (`pkgLabel.*`, ADR 0051, variant C "Etiket"). English is the source
 * language (ADR 0002). Values of the LOM vocabularies are written as the standard names them
 * (`LOMv1.0`) and shown in plain words here.
 */
export const LABEL_TEXTS = {
  'pkgLabel.region': 'Label of {{name}}',
  'pkgLabel.regionPackage': 'Label of the package',
  'pkgLabel.youFill': 'You fill in',
  'pkgLabel.auto.heading': 'Filled in automatically',
  'pkgLabel.auto.package': 'The editor writes these when it saves.',
  'pkgLabel.auto.document.item':
    'These come from the item itself and are written again at every save. To change one, change the item.',
  'pkgLabel.auto.document.test':
    'These come from the test itself and are written again at every save. To change one, change the test.',
  'pkgLabel.auto.document.stimulus':
    'These come from the shared text itself and are written again at every save. To change one, change the shared text.',
  'pkgLabel.auto.file': 'These come from the file.',
  'pkgLabel.kindOfFile.item': 'Item',
  'pkgLabel.kindOfFile.test': 'QTI test',
  'pkgLabel.kindOfFile.stimulus': 'QTI shared text',

  // the language of the texts
  'pkgLabel.lang.view': 'Texts of this label in',
  'pkgLabel.lang.fallback': 'Empty lines fall back on {{language}}.',
  'pkgLabel.lang.notStated': 'Not stated',
  'pkgLabel.lang.add': 'Add {{language}}…',
  'pkgLabel.lang.added':
    'The label now has texts in {{language}} too. Lines you leave empty fall back on {{primary}}.',
  'pkgLabel.lang.shown': 'Texts of the label in {{language}}.',
  'pkgLabel.lang.addAll': 'Add the languages the package uses',
  'pkgLabel.lang.addedAll': 'Every language the package uses is named in the labels now.',
  'pkgLabel.lang.addedNone': 'Every label already names the languages the package uses.',
  'pkgLabel.lang.gap':
    'The documents use {{languages}}, which this label does not name. The standard asks for every language the resource uses.',
  'pkgLabel.lang.gapAction': 'Name them',
  'pkgLabel.lang.set.item': 'The item is in {{language}}.',
  'pkgLabel.lang.set.test': 'The test is in {{language}}.',
  'pkgLabel.lang.set.stimulus': 'The shared text is in {{language}}.',
  'pkgLabel.lang.set.package': 'The package is in {{language}}.',

  // you fill in
  'pkgLabel.title': 'Title',
  'pkgLabel.title.hintDocument.item':
    'This is the title of the item itself. The label always says the same.',
  'pkgLabel.title.hintDocument.test':
    'This is the title of the test itself. The label always says the same.',
  'pkgLabel.title.hintDocument.stimulus':
    'This is the title of the shared text itself. The label always says the same.',
  'pkgLabel.title.hintOther': 'The title in this language, in the label only.',
  'pkgLabel.title.empty': 'A title cannot be empty.',
  'pkgLabel.language': 'Language',
  'pkgLabel.language.hint.item': 'The language of the item. Other languages go in the list above.',
  'pkgLabel.language.hint.test': 'The language of the test. Other languages go in the list above.',
  'pkgLabel.language.hint.stimulus':
    'The language of the shared text. Other languages go in the list above.',
  'pkgLabel.language.hint.package':
    'The language of the package. Other languages go in the list above.',
  'pkgLabel.description': 'Description',
  'pkgLabel.keywords': 'Keywords',
  'pkgLabel.keywords.hint': 'Separate them with commas.',
  'pkgLabel.author': 'Author',
  'pkgLabel.author.hint': 'More than one: separate them with a semicolon.',
  'pkgLabel.status': 'Status',
  'pkgLabel.status.hint': 'Draft says: not finished yet.',
  'pkgLabel.kind': 'Kind',
  'pkgLabel.kind.hint': 'QTI knows two kinds here: an exercise or a questionnaire.',
  'pkgLabel.copyright': 'Copyright applies',
  'pkgLabel.rights': 'Rights and licence',
  'pkgLabel.notStated': 'not stated',
  'pkgLabel.schema': 'Kind of package',
  'pkgLabel.schema.package': 'Package (usual)',
  'pkgLabel.schema.itemBank': 'Item Bank',
  'pkgLabel.schema.testBank': 'Test Bank',
  'pkgLabel.schema.objectBank': 'Object Bank',
  'pkgLabel.schema.test': 'Test',
  'pkgLabel.schema.section': 'Section',
  'pkgLabel.schema.item': 'Item',
  'pkgLabel.identifier': 'Identifier',
  'pkgLabel.identifier.hint': 'Made from the title. Other systems use it to recognise the package.',
  'pkgLabel.identifier.bad': 'Start with a letter; then letters, digits, - _ and . only.',
  'pkgLabel.identifier.taken': 'A line of the package already has this identifier.',
  'pkgLabel.scoredBy': 'Scored by',
  'pkgLabel.scoredBy.person': 'a person',
  'pkgLabel.scoredBy.machine': 'another system',
  'pkgLabel.scoredBy.hint': 'That the question scores itself is filled in automatically.',
  'pkgLabel.scoredBy.announced': 'A person scores this question, or part of it.',
  'pkgLabel.vendor': 'Maker of the tool',
  'pkgLabel.vendor.tooLong': 'At most 256 characters.',
  'pkgLabel.interactionKind': 'How the student answers',
  'pkgLabel.interactionKind.hint': 'In your own words, for example drawing on a map.',
  'pkgLabel.interactionKind.tooLong': 'At most 256 characters.',
  'pkgLabel.noRecord.item':
    'This label is not written yet. What you fill in here creates it, with the identifier and the title of the item.',
  'pkgLabel.noRecord.test':
    'This label is not written yet. What you fill in here creates it, with the identifier and the title of the test.',
  'pkgLabel.noRecord.stimulus':
    'This label is not written yet. What you fill in here creates it, with the identifier and the title of the shared text.',
  'pkgLabel.noRecord.package':
    'This label is not written yet. What you fill in here creates it, with the identifier and the title of the package.',

  // the vocabularies
  'pkgLabel.value.draft': 'draft',
  'pkgLabel.value.final': 'final',
  'pkgLabel.value.revised': 'revised',
  'pkgLabel.value.unavailable': 'unavailable',
  'pkgLabel.value.exercise': 'exercise',
  'pkgLabel.value.questionnaire': 'questionnaire',
  'pkgLabel.value.yes': 'yes',
  'pkgLabel.value.no': 'no',

  // filled in automatically
  'pkgLabel.auto.versionOfQti': 'Version of QTI',
  'pkgLabel.auto.contains': 'Contains',
  'pkgLabel.auto.list': 'List of the package',
  'pkgLabel.auto.listValue': 'imsmanifest.xml, written by the editor',
  'pkgLabel.auto.identifier': 'Identifier',
  'pkgLabel.auto.kindOfFile': 'Kind of file',
  'pkgLabel.auto.kindOfQuestion': 'Kind of question',
  'pkgLabel.auto.noQuestion': 'no question in it',
  'pkgLabel.auto.solution': 'Right answer known',
  'pkgLabel.auto.feedback': 'Feedback',
  'pkgLabel.auto.feedback.none': 'none',
  'pkgLabel.auto.feedback.nonadaptive': 'yes',
  'pkgLabel.auto.feedback.adaptive': 'yes, step by step',
  'pkgLabel.auto.time': 'Time counts',
  'pkgLabel.auto.template': 'Varying values',
  'pkgLabel.auto.composite': 'Several questions in one',
  'pkgLabel.auto.scoring': 'Scored by',
  'pkgLabel.auto.scoring.responseprocessing': 'the question itself',
  'pkgLabel.auto.scoring.human': 'a person',
  'pkgLabel.auto.scoring.externalmachine': 'another system',
  'pkgLabel.auto.scoring.none': 'nothing yet',
  'pkgLabel.auto.madeWith': 'Made with',
  'pkgLabel.auto.madeWith.none': 'not stated in the question',
  'pkgLabel.auto.size': 'Size',
  'pkgLabel.auto.bytes': '{{count}} bytes',
  'pkgLabel.auto.bytes_one': '1 byte',
  'pkgLabel.auto.yes': 'yes',
  'pkgLabel.auto.no': 'no',
  'pkgLabel.auto.count.item': '{{count}} items',
  'pkgLabel.auto.count.item_one': '1 item',
  'pkgLabel.auto.count.test': '{{count}} tests',
  'pkgLabel.auto.count.test_one': '1 test',
  'pkgLabel.auto.count.stimulus': '{{count}} shared texts',
  'pkgLabel.auto.count.stimulus_one': '1 shared text',
  'pkgLabel.auto.count.file': '{{count}} other files',
  'pkgLabel.auto.count.file_one': '1 other file',
  'pkgLabel.auto.count.none': 'nothing yet',

  // kinds of question, in words
  'pkgLabel.interaction.associateInteraction': 'Associate',
  'pkgLabel.interaction.choiceInteraction': 'Multiple choice',
  'pkgLabel.interaction.customInteraction': 'Custom',
  'pkgLabel.interaction.drawingInteraction': 'Drawing',
  'pkgLabel.interaction.endAttemptInteraction': 'End the attempt',
  'pkgLabel.interaction.extendedTextInteraction': 'Open answer',
  'pkgLabel.interaction.gapMatchInteraction': 'Fill the gaps from a list',
  'pkgLabel.interaction.graphicAssociateInteraction': 'Connect points in a picture',
  'pkgLabel.interaction.graphicGapMatchInteraction': 'Place labels in a picture',
  'pkgLabel.interaction.graphicOrderInteraction': 'Put the areas in order',
  'pkgLabel.interaction.hotspotInteraction': 'Click in the picture',
  'pkgLabel.interaction.hottextInteraction': 'Choose words in a text',
  'pkgLabel.interaction.inlineChoiceInteraction': 'Choose in the sentence',
  'pkgLabel.interaction.matchInteraction': 'Match',
  'pkgLabel.interaction.mediaInteraction': 'Play audio or video',
  'pkgLabel.interaction.orderInteraction': 'Put in order',
  'pkgLabel.interaction.portableCustomInteraction': 'Portable custom',
  'pkgLabel.interaction.positionObjectInteraction': 'Place an object in a picture',
  'pkgLabel.interaction.selectPointInteraction': 'Click a point in the picture',
  'pkgLabel.interaction.sliderInteraction': 'Slider',
  'pkgLabel.interaction.textEntryInteraction': 'Fill in a word or number',
  'pkgLabel.interaction.uploadInteraction': 'Upload a file',

  // learning goals
  'pkgLabel.goals.heading': 'Learning goals',
  'pkgLabel.goals.none.item':
    'None yet. A learning goal ties this item to a goal in a curriculum list.',
  'pkgLabel.goals.none.test':
    'None yet. A learning goal ties this test to a goal in a curriculum list.',
  'pkgLabel.goals.none.stimulus':
    'None yet. A learning goal ties this shared text to a goal in a curriculum list.',
  'pkgLabel.goals.none.file':
    'None yet. A learning goal ties this file to a goal in a curriculum list.',
  'pkgLabel.goals.none.package':
    'None yet. A learning goal ties this package to a goal in a curriculum list.',
  'pkgLabel.goals.add': 'Add a learning goal',
  'pkgLabel.goals.remove': 'Delete this goal',
  'pkgLabel.goals.item': 'Learning goal {{n}}',
  'pkgLabel.goals.label': 'Goal',
  'pkgLabel.goals.labelHint': 'What the student can do.',
  'pkgLabel.goals.uri': 'Web address',
  'pkgLabel.goals.uriHint':
    'The address of this goal in a curriculum list (CASE). Paste it from the list.',
  'pkgLabel.goals.uriBad': 'The address of a learning goal starts with https:// and has no spaces.',
  'pkgLabel.goals.guid': 'Code',
  'pkgLabel.goals.guidHint': 'Leave it empty and the editor takes the code from the address.',
  'pkgLabel.goals.guidFromUri': 'Taken from the address: {{code}}. Type another code to change it.',
  'pkgLabel.goals.guidFromUriShort': '{{code}} (from the address)',
  'pkgLabel.goals.pointsTo': 'The goal points to {{uri}}. Its code is {{code}}.',
  'pkgLabel.goals.notWritten':
    'Not written yet: a goal needs a web address or a code. Until then it is not in the label.',
  'pkgLabel.goals.more': 'Whose list, region, version…',
  'pkgLabel.goals.provider': 'Whose list',
  'pkgLabel.goals.region': 'Country or region',
  'pkgLabel.goals.version': 'Version of the list',
  'pkgLabel.goals.moreHint': 'Goals with the same list, region and version are written together.',
  'pkgLabel.goals.forPart': 'Goals for a part only…',
  'pkgLabel.goals.about': 'Goals are about',
  'pkgLabel.goals.aboutPlaceholder.item': 'the whole item',
  'pkgLabel.goals.aboutPlaceholder.test': 'the whole test',
  'pkgLabel.goals.aboutPlaceholder.stimulus': 'the whole shared text',
  'pkgLabel.goals.aboutPlaceholder.file': 'the whole file',
  'pkgLabel.goals.aboutPlaceholder.package': 'the whole package',
  'pkgLabel.goals.part': 'Part',
  // What a part is differs per kind (CSM resourcePartId, "e.g. a QTI-Item within a QTI-Assessment").
  'pkgLabel.goals.partHint.item':
    'Only when the goals are about one part of the item, for instance one of its scores. Pick it from the list or type it. The standard allows one set of goals for each label, so the part applies to all goals here.',
  'pkgLabel.goals.partHint.test':
    'Only when the goals are about one part of the test, for instance one of its questions or scores. Pick it from the list or type it. The standard allows one set of goals for each label, so the part applies to all goals here; goals for another question belong on the label of that question.',
  'pkgLabel.goals.partHint.stimulus':
    'Only when the goals are about one part of the shared text. Type the name of that part. The standard allows one set of goals for each label, so the part applies to all goals here.',
  'pkgLabel.goals.partHint.file':
    'Only when the goals are about one part of the file. Type the name of that part. The standard allows one set of goals for each label, so the part applies to all goals here.',
  'pkgLabel.goals.partHint.package':
    'Only when the goals are about one part of the package, for instance one of its questions. Pick it from the list or type it. The standard allows one set of goals for each label, so the part applies to all goals here; goals for another question belong on the label of that question.',
  'pkgLabel.goals.added':
    'A learning goal is added. Give it a name and the web address of the goal.',
  'pkgLabel.goals.removed': 'The learning goal is deleted.',

  // more lines: lists of structures
  'pkgLabel.list.add': 'Add another',
  'pkgLabel.list.remove': 'Delete this one',
  'pkgLabel.list.addPart': 'Add an alternative',
  'pkgLabel.list.removePart': 'Delete this alternative',
  'pkgLabel.list.removePartOf': 'Delete this alternative: {{part}}',
  'pkgLabel.list.partOf': 'Alternative {{n}}',
  'pkgLabel.list.partAdded': 'An alternative was added.',
  'pkgLabel.list.removeRow': 'Delete this one: {{row}}',
  'pkgLabel.list.rowOf': '{{line}}, number {{n}}',
  'pkgLabel.hint.date': 'As 2024-05-17.',
  'pkgLabel.line.contributor.role': 'Role',
  'pkgLabel.line.contributor.name': 'Name',
  'pkgLabel.line.contributor.date': 'Date',
  'pkgLabel.line.metaBy.role': 'Role',
  'pkgLabel.line.metaBy.name': 'Name',
  'pkgLabel.line.metaBy.date': 'Date',
  'pkgLabel.line.metaId.catalog': 'System',
  'pkgLabel.line.metaId.entry': 'Number',
  'pkgLabel.line.requirement.type': 'Kind of software',
  'pkgLabel.line.requirement.name': 'Which one',
  'pkgLabel.line.requirement.minimumVersion': 'Lowest version',
  'pkgLabel.line.requirement.maximumVersion': 'Highest version',
  'pkgLabel.line.relation.kind': 'How it belongs together',
  'pkgLabel.line.relation.catalog': 'System',
  'pkgLabel.line.relation.entry': 'Number or address',
  'pkgLabel.line.relation.description': 'Description',
  'pkgLabel.line.annotation.name': 'Who',
  'pkgLabel.line.annotation.date': 'Date',
  'pkgLabel.line.annotation.description': 'Remark',
  'pkgLabel.line.classification.purpose': 'What it is for',
  'pkgLabel.line.classification.source': 'List it comes from',
  'pkgLabel.line.classification.id': 'Code in the list',
  'pkgLabel.line.classification.entry': 'Name in the list',
  'pkgLabel.line.classification.description': 'Description',

  // more lines
  'pkgLabel.more.heading': 'More lines',
  'pkgLabel.more.add': 'Add a line…',
  'pkgLabel.more.menu': 'Lines to add',
  'pkgLabel.more.hint': 'Lines a label can have besides these.',
  'pkgLabel.hint.duration': 'As PT30M (30 minutes) or PT1H30M.',
  'pkgLabel.hint.age': 'For example 10-12.',
  'pkgLabel.hint.language': 'A language code, for example nl or en-GB.',
  'pkgLabel.hint.size': 'A number of bytes.',
  'pkgLabel.hint.address': 'A web address.',
  'pkgLabel.more.choose': 'Not stated',
  'pkgLabel.more.remove': 'Delete',
  'pkgLabel.more.removeLine': 'Delete the line {{line}}',
  'pkgLabel.more.added': 'A line is added: {{line}}.',
  'pkgLabel.more.removed': 'The line is deleted from the label.',
  'pkgLabel.more.notAdvised': 'not advised for QTI; kept as it is',
  'pkgLabel.more.cat.general': 'About it',
  'pkgLabel.more.cat.lifeCycle': 'Making and versions',
  'pkgLabel.more.cat.metaMetadata': 'About this label',
  'pkgLabel.more.cat.technical': 'Technical',
  'pkgLabel.more.cat.educational': 'Use in class',
  'pkgLabel.more.cat.rights': 'Rights',
  'pkgLabel.more.cat.relation': 'Belongs with',
  'pkgLabel.more.cat.annotation': 'Remarks',
  'pkgLabel.more.cat.classification': 'Subject and level',
  'pkgLabel.more.cat.notAdvised': 'Not advised for QTI',
  'pkgLabel.more.version': 'Version',
  'pkgLabel.more.otherId': 'Number in another system',
  'pkgLabel.more.system': 'System',
  'pkgLabel.more.number': 'Number',
  'pkgLabel.more.value': 'Value',

  // kept as it arrived
  'pkgLabel.kept.heading': 'Kept as it arrived',
  'pkgLabel.kept.line':
    '{{name}}: from another program; not shown as a field, written back unchanged.',
  'pkgLabel.kept.lineAdvised':
    '{{name}}: not advised for QTI; kept as it is, not shown as a field.',
  'pkgLabel.kept.file': '{{name}} in the file {{file}}: kept as it is.',
  'pkgLabel.kept.remove': 'Delete',
  'pkgLabel.kept.removeThis': 'Delete {{name}}',
  'pkgLabel.kept.removed': 'The line from another program is deleted.',

  // a label in a file of its own
  'pkgLabel.external.heading': 'In a file of its own',
  'pkgLabel.external.holds': '{{file}} holds: {{lines}}.',
  'pkgLabel.external.edits': 'What you fill in here is written in that file.',
  'pkgLabel.external.bring': 'Bring it into this label',
  'pkgLabel.external.bringHint': 'The lines move into the packing list and the file goes.',
  'pkgLabel.external.cannot':
    'The file holds lines this editor keeps as they are, so they stay in the file where they are.',
  'pkgLabel.external.brought': 'The lines of {{file}} are in the label now.',
  'pkgLabel.external.failed': 'The file {{file}} could not be brought in: {{reason}}',
  'pkgLabel.external.nothing': 'nothing the label shows',

  // the lines a label can have (kaart §3)
  'pkgLabel.line.coverage': 'Time, place or culture it is about',
  'pkgLabel.line.otherId': 'Number in another system',
  'pkgLabel.line.structure': 'Structure',
  'pkgLabel.line.aggregationLevel': 'Size of the whole',
  'pkgLabel.line.author': 'Author',
  'pkgLabel.line.status': 'Status',
  'pkgLabel.line.version': 'Version',
  'pkgLabel.line.contributor': 'Also worked on it',
  'pkgLabel.line.metaId': 'Number of this label',
  'pkgLabel.line.metaBy': 'Who filled in this label',
  'pkgLabel.line.metaSchema': 'Standard this label follows',
  'pkgLabel.line.metaLang': 'Language of this label',
  'pkgLabel.line.size': 'Size in bytes',
  'pkgLabel.line.location': 'Web address where it can be found',
  'pkgLabel.line.otherReq': 'What else is needed to use it',
  'pkgLabel.line.requirement': 'Needs this software',
  'pkgLabel.line.install': 'How to install it',
  'pkgLabel.line.duration': 'Playing time',
  'pkgLabel.line.kind': 'Kind',
  'pkgLabel.line.context': 'Where it is used',
  'pkgLabel.line.time': 'Time a student needs',
  'pkgLabel.line.eduDescription': 'How to use it in class',
  'pkgLabel.line.eduLanguage': 'Language of the student',
  'pkgLabel.line.interactivityType': 'Doing or reading',
  'pkgLabel.line.interactivityLevel': 'How much the student does',
  'pkgLabel.line.semanticDensity': 'How dense the content is',
  'pkgLabel.line.endUser': 'Meant for',
  'pkgLabel.line.age': 'Age of the students',
  'pkgLabel.line.difficulty': 'Difficulty',
  'pkgLabel.line.copyright': 'Copyright applies',
  'pkgLabel.line.rights': 'Rights and licence',
  'pkgLabel.line.cost': 'Costs money',
  'pkgLabel.line.relation': 'Belongs with something else',
  'pkgLabel.line.annotation': 'Remark',
  'pkgLabel.line.classification': 'Subject or level in a list',

  // the model said no
  'pkgLabel.refused': 'The label could not be changed: {{reason}}',

  // label for these n
  'pkgLabel.many.title': 'Label for these {{count}}…',
  'pkgLabel.many.title_one': 'Label for this one…',
  'pkgLabel.many.note':
    'Fill in only what all of them should get. What you leave empty stays as it is in each label. Nothing is overwritten without you.',
  'pkgLabel.many.language': 'Language',
  'pkgLabel.many.languageHint':
    'Added to the label, after the languages it names. The language of the question itself is changed in the question.',
  'pkgLabel.many.leave': 'leave as it is',
  'pkgLabel.many.author': 'Author',
  'pkgLabel.many.authorHint': 'Added to the authors that are there; nobody is taken away.',
  'pkgLabel.many.rights': 'Rights and licence',
  'pkgLabel.many.status': 'Status',
  'pkgLabel.many.goal': 'Add a learning goal',
  'pkgLabel.many.goalPlaceholder': 'what the student can do',
  'pkgLabel.many.goalUri': 'Its web address',
  'pkgLabel.many.differs': 'Different — keep each',
  'pkgLabel.many.groups_one': '{{count}} says {{value}}',
  'pkgLabel.many.groups': '{{count}} say {{value}}',
  'pkgLabel.many.groupsNone_one': '{{count}} says nothing',
  'pkgLabel.many.groupsNone': '{{count}} say nothing',
  'pkgLabel.many.replace': 'Also replace what is already there',
  'pkgLabel.many.replaceHint':
    'Without the tick, only the labels that say nothing get it; the others keep what they have.',
  'pkgLabel.many.ok': 'Put it on {{count}} labels',
  'pkgLabel.many.ok_one': 'Put it on the label',
  'pkgLabel.many.cancel': 'Cancel',
  'pkgLabel.many.nothing': 'Nothing to put on the labels.',
  'pkgLabel.many.uriBad': 'The address of a learning goal starts with https:// and has no spaces.',
  'pkgLabel.many.goalNeeds': 'A learning goal needs a web address; its code is taken from it.',
  'pkgLabel.many.done': 'The labels of {{count}} are changed. Ctrl+Z undoes it for all of them.',
  'pkgLabel.many.done_one': 'The label is changed. Ctrl+Z undoes it.',
  'pkgLabel.many.kept': '{{count}} kept what they had.',
  'pkgLabel.many.kept_one': '1 kept what it had.',
  'pkgLabel.many.failed': '{{count}} could not be changed.',
  'pkgLabel.many.failed_one': '1 could not be changed.',
  'pkgLabel.many.unchanged': 'Nothing changed: the labels already say this.',
} as const;

export type LabelTextKey = keyof typeof LABEL_TEXTS extends `pkgLabel.${infer K}` ? K : never;

/** A text of the label. */
export const lt = (key: LabelTextKey, params?: Record<string, string | number>): string =>
  editorT(`pkgLabel.${key}`, params);

/** The words for a value of a vocabulary (`draft`, `yes`, ...); an unknown value is shown as it is. */
export function valueWord(value: string): string {
  const key = `pkgLabel.value.${value}`;
  return key in LABEL_TEXTS ? editorT(key) : value;
}

/** The words for a kind of question (`choiceInteraction`); an unknown one is shown as it is. */
export function interactionWord(name: string): string {
  const key = `pkgLabel.interaction.${name}`;
  return key in LABEL_TEXTS ? editorT(key) : name;
}
