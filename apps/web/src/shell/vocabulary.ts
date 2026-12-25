/**
 * The word list (docs/specs/woordenlijst.md): one English UI term per concept. Each rule names the
 * variants that were rejected for a concept; `vocabulary.test.ts` refuses them in every English UI
 * text, so they cannot creep back. A rule with `keys` only looks at those texts (a rejected word
 * that is the right word elsewhere, such as "Try it" for one question), and `allow` names texts
 * where the word is the right one on purpose.
 */
export interface VocabularyRule {
  /** The number of the concept in the word list, with the kept term. */
  readonly concept: string;
  readonly reject: RegExp;
  readonly keys?: readonly string[];
  /** Like `keys`, for every text whose key starts with one of these (minus `allow`). */
  readonly keyPrefixes?: readonly string[];
  readonly allow?: readonly string[];
}

export const VOCABULARY: readonly VocabularyRule[] = [
  {
    concept:
      'W36 The Insert gesture is "Drawn value…" in an item and "Value of the test…" in a test text',
    reject: /^(?!Value of the test…$)/,
    keys: ['menu.insert.templateMenu.printedInTest'],
  },
  {
    concept: 'W36 The Insert gesture in an item says what appears, not "Value of the test"',
    reject: /Value of the test/,
    keys: ['menu.insert.templateMenu.printed'],
  },
  { concept: 'W4 Preview (not sitting)', reject: /\bsittings?\b/i },
  {
    concept: 'W4 Preview (not Try it for the whole item)',
    reject: /^Try it$/,
    keys: ['menu.view.preview', 'toolbar.preview', 'preview.bar'],
  },
  { concept: 'W5 Try it (not Try this question)', reject: /\btry this\b/i },
  { concept: 'W6 Submit (not Check answer)', reject: /\bcheck (the |your )?answer\b/i },
  {
    concept: 'W8 Calculate score (not Check)',
    reject: /^Check$/,
    keys: ['scoringView.try.check'],
  },
  { concept: 'W16 Student (not candidate)', reject: /\bcandidates?\b/i },
  { concept: 'No ADR numbers in UI texts', reject: /\bADRs?\b/ },
  { concept: 'No "(later)" in a text: what is not built is left out', reject: /\(later\)/i },
  {
    concept: 'W9a Equation (not Formula) for mathematics in the text',
    reject: /formula/i,
    keys: [
      'page.formulaTitle',
      'page.formulaLinear',
      'editor.page.object.formula',
      'editor.page.cmd.formulaInserted',
      'editor.page.cmd.formulaChanged',
      'editor.page.formula.empty',
      'editor.page.insert.reason.inQuestionPart',
      'editor.page.insert.reason.formulaNotHere',
      'editor.page.insert.reason.flowTestRubric',
      'editor.page.insert.reason.flowTestFeedback',
      'editor.page.insert.reason.flowStimulus',
      'editor.page.insert.reason.flowModalFeedback',
      'editor.convert.no.blocks',
      'editor.interaction.insert.plainWord',
      'editor.speech.formula.dontRead',
      'editor.speech.formula.readAgain',
      'editor.speech.done.dontReadFormula',
      'a11y.speech.formulaNote',
      'a11y.read.formula',
      'page.a11y.check.formulaNoVoice',
      'editor.a11y.check.formulaNoVoice',
      'page.a11y.object.formula',
      'page.a11y.announce.formulaSkipped',
      'readas.formula',
      'scoringView.vars.fill.mathVariable',
      'scoringView.vars.fill.mathVariable.hint',
      'scoringView.vars.fill.formulas.none',
      'scoringView.vars.fill.formulas.some_one',
      'scoringView.vars.fill.formulas.some_other',
      'template.draws.filled.math',
      'rp.template-math-not-single',
    ],
  },
  {
    concept: 'W10a Rules before the question (not template processing)',
    reject: /template processing/i,
  },
  {
    concept: 'W10b Drawn value (not value of a variable, template content, clone)',
    reject: /value of a variable|template content|\bclones?\b|template variables?/i,
  },
  { concept: 'W11 Correct answer (not correct response)', reject: /correct response/i },
  { concept: 'W12 Shared text (not stimulus)', reject: /\bstimul(us|i)\b|reading text/i },
  { concept: 'W13 Tool (not material)', reject: /\bmaterials?\b|companion/i },
  { concept: 'W14 Instructions (not rubric block)', reject: /rubric/i },
  {
    concept: 'W15 Pop-up feedback (not modal feedback)',
    reject: /\bmodal feedback\b|feedback (in a window )?after answering/i,
  },
  { concept: 'W18 Student needs (not PNP)', reject: /\bPNP\b/ },
  { concept: 'W20 Description (not alt text)', reject: /\balt text\b/i },
  { concept: 'V3 Add (not a plus sign)', reject: /^\+\s/ },
  { concept: 'W3b Option (not left or right item)', reject: /\b(left|right) items?\b/i },
  {
    concept: 'W27 Draw number (not seed)',
    reject: /\bseed\b/i,
    keys: [
      'testView.try.seed',
      'testView.try.seedHint',
      'testView.try.selection',
      'testView.score.maxRun',
      'testView.rules.col.try',
    ],
  },
  {
    concept: 'W2 Question names equal the menu names (not "... question", not interaction)',
    reject:
      /\b(multiple choice|matching|pairing|ordering|picture gap|picture pairing|picture ordering|hotspot|slider|long answer|file upload|drawing|media) question\b|\binteractions?\b|text entry box|inline choice/i,
    allow: ['page.props.custom.readOnly'],
  },
  {
    concept: 'W3a Answer (not choice) in questions',
    reject: /\b(?<!multiple )choices?\b/i,
    allow: ['marginView.whyAuthoring', 'a11y.simulate.preset.custom'],
  },
  {
    concept: 'W3a Answer (not option) in a dropdown in the text',
    reject: /\boptions?\b/i,
    keyPrefixes: [
      'editor.interaction.inline-choice.',
      'editor.interaction.inline.',
      'page.props.inline.',
      'editor.convert.no.blocks',
    ],
  },
  {
    concept: 'W21 Problems (not notes) in the margin',
    reject: /\b\d+ notes?\b|\{\{count\}\} notes?|^Note$/,
    keys: [
      'marginView.count_one',
      'marginView.count_other',
      'marginView.solved_one',
      'marginView.solved_other',
      'problems.severity.note',
    ],
  },
  { concept: 'W22 Shared texts and tools (not package sheet)', reject: /package sheet/i },
  { concept: 'W23 Item properties (not item settings)', reject: /item settings/i },
  {
    concept: 'W1 Item (not question) for the file in the package, the sheet and the test',
    reject: /(?<![{\w])questions?(?![}\w])/i,
    keyPrefixes: [
      'sharedSheet.',
      'packageList.',
      'pkgLabel.auto.count',
      'pkgLabel.kindOfFile',
      'testView.add.',
      'testView.sectionFile.',
      'testView.links.',
      'testView.edit.item',
      'testView.addQuestions',
      'pkgLabel.kind.item',
      'testView.try.ran',
      'props.styles.item.',
      'fix.PKG-04.',
      'fix.on-label',
      'validation.PKG-04.',
    ],
    allow: [
      'sharedSheet.head.place.above',
      'sharedSheet.head.place.left',
      'sharedSheet.head.place.right',
      'sharedSheet.head.place.other',
      'sharedSheet.props.place',
      'sharedSheet.props.place.above',
      'sharedSheet.props.place.left',
      'sharedSheet.props.place.right',
      'sharedSheet.props.place.other',
      'sharedSheet.head.help',
      'sharedSheet.view.help',
      'sharedSheet.item.makeStays',
      'sharedSheet.item.already',
      'sharedSheet.item.already_one',
    ],
  },
  {
    concept:
      'V4 Delete (not Remove) for something that goes away; Remove stays for links, formatting and "Remove ... from ..."',
    reject: /\bRemove[sd]?\b|\bremoved?\b/,
    keyPrefixes: [
      'a11y.catalog.',
      'a11y.materials.',
      'page.attr.',
      'page.props.',
      'feedback.modal.',
      'include.props.',
      'pkgLabel.',
      'packageList.',
      'scoringView.',
      'template.draws.',
      'testView.edit.',
      'testView.score.',
      'testView.vars.',
      'testView.links.',
      'editor.graphic.',
      'editor.ix.',
      'editor.interaction.',
      'editor.menu.',
      'fix.',
      'validation.DECL-04',
      'validation.AUTH-14',
    ],
    allow: [
      'a11y.catalog.glossary.remove',
      'sharedSheet.head.props.remove',
      'testView.props.adaptiveFileHint',
      'editor.ix.endAttempt.chipLabel',
      'editor.interaction.gap.name',
      'editor.interaction.gap.nameEmpty',
      'editor.graphic.canvas.hint.area',
      'packageList.keys',
      'testView.keys',
      'testView.own.keys',
    ],
  },
  {
    concept:
      'W28 One gesture: Insert from file… (not Include from file, not Insert section from file)',
    reject: /include from file|insert section from file/i,
  },
  {
    concept: 'W32 The label asks How the student answers, not the interaction kind',
    reject: /interaction kind|kind of interaction|interactionKind/i,
    keys: ['pkgLabel.interactionKind', 'pkgLabel.interactionKind.hint'],
  },
  {
    concept:
      'W31 More in teacher words: Anchor name, Note for authors, Read-aloud markup, Address links start from',
    reject: /identifier|authoring label|speech markup|ssml|base address|\bxml:base\b/i,
    keys: [
      'page.props.id',
      'page.attr.label.id',
      'page.props.label',
      'page.attr.label.label',
      'page.attr.label.data-ssml',
      'page.attr.label.xml:base',
    ],
  },
  {
    concept: 'W1 "item" only for an item file (H5: not "recent items" for files of any kind)',
    reject: /\bitems?\b/i,
    keys: ['start.noRecent', 'menu.file.noRecent'],
  },
  {
    concept: 'W33 Packing list (the name of the view) for imsmanifest.xml, not package list',
    reject: /\bpackage list\b/i,
  },
  {
    concept:
      'W33 Packing list (not manifest) in the messages about a package; the file name imsmanifest.xml may stay',
    reject: /\bmanifest\b/i,
    keyPrefixes: ['cp.', 'validation.PKG-', 'fix.PKG-'],
  },
  {
    concept: 'W19 Value from outside (not context variable, not Context as a kind of variable)',
    reject: /\bcontext variables?\b|^context$/i,
  },
  {
    concept: 'W10b Drawn value (not template as a kind of variable)',
    reject: /^template$/i,
    keys: ['scoringView.vars.kind.template'],
  },
  {
    concept:
      'W34 Result (not outcome) for a variable the rules set; the QTI name only with Show QTI names',
    reject: /\boutcomes?\b/i,
    allow: ['packageList.kind.outcomes', 'packageList.report.kept.outcomes'],
  },
  {
    concept:
      'W35 Answer code (not option name, not base type identifier) for a value such as #ChoiceA',
    reject: /\boption names?\b|\bbase[- ]?type identifier\b/i,
  },
  {
    concept: 'W36 Value shown in the text (not printed variable) for qti-printed-variable',
    reject: /\bprinted variables?\b|^Value of the variable\b/i,
  },
  {
    concept:
      'W26 Property sections: Look and More (not Look and classes, Layout classes, More options)',
    reject:
      /^(Look and classes|Layout classes|Answer variable and more|More options|More at this level|Advanced)$/,
    allow: ['menu.item.advancedMenu.title'],
  },
  {
    concept:
      'W29 No rule codes in UI texts (TEST-04, AUTH-12): only with Show QTI names, added by the code',
    reject: /^(?=.*\s).*\b[A-Z]{2,8}-\d{2}\b/,
  },
  {
    concept: 'W30a Messages without QTI variable names (RESPONSE, SCORE): Show QTI names adds them',
    reject: /\b(?:RESPONSE|SCORE|MAXSCORE|PERCENT|FEEDBACK|QTI_CONTEXT)\b/,
    keyPrefixes: ['validation.', 'rp.', 'cp.', 'fix.', 'scoring.problem.', 'tryView.happened.'],
  },
  {
    concept:
      'W30b Messages in teacher words: no QTI element names or QTI terms (cardinality, outcome)',
    reject:
      /\bqti-[a-z]|\bcardinality\b|\bbase[- ]?types?\b|\bdeclar(?:e|ed|es|ation|ations)\b|\bschematron\b|\boutcomes?\b|\bresponses?\b|\btemplates?\b|\bxml:lang\b|\bxi:include\b|\bidref\b/i,
    keyPrefixes: ['validation.', 'rp.', 'cp.', 'fix.', 'scoring.problem.', 'tryView.happened.'],
  },
];
