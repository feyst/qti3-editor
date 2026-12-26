import {
  COMMAND_TEXTS,
  FORMULA_TEXTS,
  INLINE_TEXTS,
  CONVERT_TEXTS,
  INTERACTION_TEXTS,
  TRY_TEXTS,
  MENU_TEXTS,
  PROBLEM_TEXTS,
  MATCH_TEXTS,
  GRAPHIC_CANVAS_TEXTS,
  GRAPHIC_GAP_TEXTS, // ---- 3b graphic-gap ----
  GRAPHIC_TEXTS,
  GRAPHIC_ORDER_TEXTS, // ---- 3b order ----
  POINT_TEXTS, // ---- 3b point ----
  TEXT_TEXTS,
  INSERT_REASONS,
  OVERIGE_TEXTS,
  A11Y_CHECK_EDITOR_TEXTS,
  CATALOG_TEXTS, // ---- a11y catalog ----
  SSML_TEXTS,
  PASTE_TEXTS_EN,
  SHOW_TEXTS,
  SPEECH_TEXTS, // ---- a11y speech ----
  VIEW_TEXTS,
} from '@qti3-editor/editor';
import { cp, rp, validationMessagesEn } from '@qti3-editor/qti-model';
import { i18n } from '../i18n';
import { MARGIN_FIX_TEXTS, MARGIN_VIEW_TEXTS } from './margin/texts';
import { FIND_TEXTS } from './find/texts';
import { TRY_ENGINE_TEXTS, TRY_VIEW_TEXTS } from './preview/texts';
import { SCORING_VIEW_TEXTS } from './scoring/texts';
import { TEST_VIEW_TEXTS } from './test/texts'; // ---- 8 test ----
import { SHARED_SHEET_TEXTS } from './shared/texts'; // ---- 9 shared ----
import { XML_EDIT_TEXTS } from './xml/texts'; // ---- ADR 0059 ----
import { IMPORT_PLAIN_TEXTS, IMPORT_TEXTS } from './import/texts'; // ---- QTI 2.x import (ADR 0063) ----
import { PACKAGE_LIST_TEXTS } from './package/texts'; // ---- 10 package ----
import { LABEL_TEXTS } from './package/label/texts'; // ---- 10 label ----
import { CATALOG_VIEW_TEXTS } from './a11y/catalogTexts';
import { CHECK_APP_TEXTS } from './a11y/texts';
import { SPEECH_APP_TEXTS } from './a11y/speechTexts'; // ---- a11y speech ----
import { SIMULATE_TEXTS } from './a11y/simulateTexts'; // ---- a11y simulate ----
import { PCI_PROPS_TEXTS } from './interactionProps/pciTexts';
import { PLAIN_TEXTS } from './plainTexts';
import { ENDATTEMPT_PROPS_TEXTS } from './interactionProps/endAttemptTexts';
import { TEMPLATE_VIEW_TEXTS } from './template/texts';
import { FEEDBACK_VIEW_TEXTS } from './feedback/texts'; // ---- 5 feedback (ADR 0042) ----
import { INCLUDE_VIEW_TEXTS } from './include/texts'; // ---- 5 include (ADR 0019) ----
import { ROLE_NAME_TEXTS } from './a11y/roleTexts';
import { OWN_ATTRIBUTE_TEXTS } from './attributes/own';
import { MORE_FORMAT_TEXTS } from './format/texts';
import { SHARED_ATTRIBUTE_TEXTS } from './attributes/texts';
import { PANEL_TEXTS } from './panel/texts';
import { REPLACED_KEYS, SENTENCE_TEXTS } from './sentences';

/**
 * The texts of the page: the engine's own keys (`editor.page.*`, `editor.paste.*`), the
 * validation messages (`validation.*`) and the keys of the shell around the page (`page.*`).
 * They live in their own i18next namespace `editor` with flat keys, so a call passes
 * `keySeparator: false`. English is the source language (ADR 0002).
 */
export const APP_TEXTS = {
  ...PANEL_TEXTS,
  ...SENTENCE_TEXTS,
  ...FIND_TEXTS,
  ...SHARED_ATTRIBUTE_TEXTS,
  ...OWN_ATTRIBUTE_TEXTS,
  ...MORE_FORMAT_TEXTS,
  ...TEMPLATE_VIEW_TEXTS, // ---- 6 template (ADR 0045) ----
  ...FEEDBACK_VIEW_TEXTS, // ---- 5 feedback (ADR 0042) ----
  ...INCLUDE_VIEW_TEXTS, // ---- 5 include (ADR 0019) ----
  ...ROLE_NAME_TEXTS,
  // ---- a11y speech (ADR 0043) ----
  ...SPEECH_TEXTS,
  ...SPEECH_APP_TEXTS,
  ...SIMULATE_TEXTS, // ---- a11y simulate ----
  ...CHECK_APP_TEXTS,
  ...SCORING_VIEW_TEXTS,
  ...TRY_VIEW_TEXTS,
  ...TRY_ENGINE_TEXTS,
  ...MARGIN_VIEW_TEXTS,
  ...MARGIN_FIX_TEXTS,
  ...TEST_VIEW_TEXTS, // ---- 8 test ----
  ...SHARED_SHEET_TEXTS, // ---- 9 shared ----
  ...PACKAGE_LIST_TEXTS, // ---- 10 package ----
  ...LABEL_TEXTS, // ---- 10 label ----
  ...CATALOG_VIEW_TEXTS,
  // ---- 3c pci ----
  ...PCI_PROPS_TEXTS,
  // ---- 3c endattempt ----
  ...ENDATTEMPT_PROPS_TEXTS,
  'page.label': 'Item text',
  'page.style.heading1': 'Heading 1',
  'page.style.heading2': 'Heading 2',
  'page.style.heading3': 'Heading 3',
  'page.checkFailed': "Couldn't check this item",
  'page.keyboardHelp':
    'Esc selects the block around the cursor. Enter goes back into the text. Arrow keys go to the next block, Alt+Shift+arrows move it, Shift+F10 opens its actions.',
  'page.showAs': 'Show as',
  'page.showBanner': 'Showing as: {{situation}}. Editor labels are hidden; you can keep typing.',
  'page.showEverything': 'Show everything',
  'page.margin': 'Paragraph marks',
  'page.showHidden': 'Show hidden',
  'page.showHidden.on': 'Hidden blocks are shown, with a dotted line around them.',
  'page.showHidden.off': 'Hidden blocks are hidden again.',
  'page.showHidden.nothing':
    'Show hidden is on. In Author nothing is hidden; choose another situation in Show as.',
  'page.pasteReport': 'Paste report',
  'page.pasteDetails': 'Details',
  'page.pasteKeepTextOnly': 'Keep text only',
  'page.pasteUndo': 'Undo paste',
  'page.pasteOk': 'OK',
  'page.pasteDescribe': 'Describe the picture…',
  'page.formulaTitle': 'Equation',
  'page.formulaLinear': 'Equation',
  'page.formulaLinearHint': 'Type it like this: x^2, a/b, sqrt(x), H_2O. Use brackets to group.',
  'page.formulaPreview': 'Preview',
  'page.formulaSpoken': 'Read aloud as (optional)',
  'page.formulaCleaned': 'Formatting that QTI does not allow is left out of the equation.',
  'page.formulaSource': 'Paste MathML or LaTeX, or edit the MathML source',
  'page.formulaPower': 'Power',
  'page.formulaSubscript': 'Subscript',
  'page.formulaFraction': 'Fraction',
  'page.formulaRoot': 'Root',
  'page.formulaArrow': 'Arrow',
  'page.formulaTimes': 'Times',
  'page.formulaInsert': 'Insert',
  'page.formulaApply': 'Apply',
  'page.cancel': 'Cancel',
  'page.pictureTitle': 'Picture',
  'page.pictureSource': 'Picture file or address',
  'page.pictureDescription': 'Description for people who cannot see the picture',
  'page.pictureDecorative': 'Decorative only (nothing to describe)',
  'page.pictureSize': 'Size',
  'page.pictureWidth': 'Width in pixels',
  'page.pictureHeight': 'Height in pixels',
  'page.pictureSizeHint':
    'Leave both empty for the size of the file. With only one, the picture keeps its shape.',
  'page.pictureSizeInvalid': 'Give the size as a whole number of pixels, or leave it empty.',
  'page.pictureNeedsChoice': 'Describe the picture, or mark it as decorative.',
  'page.sourceInvalid': 'This is not valid MathML.',
  'page.props.nothing': 'Nothing selected.',
  'page.props.block': 'Block',
  'page.props.headingLevel': 'Heading level',
  'page.props.headingWritten': 'Heading {{n}} · written as h{{level}}',
  'page.props.language': 'Language of this text',
  'page.props.languageInherit': 'Same as the item',
  'page.props.languageInheritShared': 'Same as the shared text',
  'page.props.languageInheritIncluded': 'Same as the text it is included in',
  'page.props.look': 'Look',
  'page.props.classesAll': 'All styles and classes…',
  'page.props.picture': 'Picture',
  'page.props.description': 'Description',
  'page.props.decorative': 'Decorative only',
  'page.props.pasteNote': 'Paste note: {{note}}',
  'page.props.looksRight': 'Looks right',
  'page.props.interactionLater':
    'This kind of question is kept as it is; change it in the XML view.',
  'page.props.accessibility': 'Accessibility',
  'page.props.screenReaderLabel': 'Screen reader label',
  'menu.paste.blocked':
    'The browser did not allow reading the clipboard. Press Ctrl+V on the page instead.',
  'menu.reason.selectWord': 'Put the cursor in a word on the page first.',
  'menu.reason.selectText': 'Select some text on the page first.',
  'menu.reason.inAnswer': 'Put the cursor in an answer first.',
  'menu.reason.inQuestion': 'Put the cursor in a question with answers first.',
  'page.props.role': 'Role',
  'page.props.noRole': 'None',
  'page.props.describedBy': 'Described by (id)',
  'page.props.doNotRead': 'Do not read aloud',
  'page.props.changeType': 'Change into',
  'page.props.inline.stringId': 'Also keep raw text in',
  'page.props.inline.answerIs': 'Answer is',
  'page.props.inline.ignoreCapitals': 'Ignore capitals',
  'page.props.inline.width': 'Box width',
  'page.props.inline.widthAuto': 'Automatic',
  'page.props.inline.required': 'Answer required',
  'page.props.inline.textBefore': 'Text before choosing',
  'page.props.inline.messageNothing': 'Message: nothing chosen',
  'page.props.inline.noCorrect': 'No correct answer yet',
  'page.props.inline.look': 'Look',
  'page.props.inline.correct': 'Correct answer',
  'page.props.inline.editAnswers': 'Edit…',
  'page.props.inline.boxLength': 'Expected length',
  'page.props.inline.boxLengthHint': 'In characters. It sets how wide the box is.',
  'page.props.inline.placeholder': 'Placeholder',
  'page.props.inline.onlyAllow': 'Only allow',
  'page.props.inline.patternHint': 'An XML Schema pattern, not a JavaScript one.',
  'page.props.inline.messageWrong': 'Message: wrong input',
  'page.props.inline.formatHint': 'Format hint',
  'page.props.inline.numberBase': 'Number base',
  'page.props.inline.expectedLines': 'Expected lines',
  'page.props.inline.expectedLength': 'Expected length',
  'page.props.inline.studentsWrite': 'Students write',
  'page.props.inline.separate': 'Separate answers',
  'page.props.inline.counter': 'Word counter',
  'page.props.inline.counterNone': 'None',
  'page.props.inline.counterUp': 'Count up',
  'page.props.inline.counterDown': 'Count down',
  'page.props.inline.boxHeight': 'Box height',
  'page.props.inline.heightAuto': 'Follows expected lines',
  'page.props.inline.heightLines_one': '{{count}} line',
  'page.props.inline.heightLines': '{{count}} lines',

  'page.props.choice.howAnswer': 'How students answer',
  'page.props.choice.pick': 'Students pick',
  'page.props.choice.pickOne': 'One answer',
  'page.props.choice.pickUpTo': 'Up to…',
  'page.props.choice.pickAny': 'Any number',
  'page.props.choice.atMost': 'At most',
  'page.props.choice.atLeast': 'At least',
  'page.props.choice.keepInPlace': 'Keep in place when shuffling',
  'structure.props.item.about': 'The question as a whole: its title, language and settings.',
  'structure.props.item.open': 'Item properties',
  'structure.props.variables.about':
    'The values the item keeps: the answers, the score and what is drawn.',
  'structure.props.variables.open': 'Open variables',
  'structure.props.itemText.about': 'What the student reads and answers. It is edited on the page.',
  'structure.props.itemText.open': 'Show in the page',
  'structure.props.responseProcessing.about': 'How the answers are turned into points.',
  'structure.props.responseProcessing.open': 'Open scoring rules',
  'structure.props.templateProcessing.about':
    'How values are drawn anew for each student. To make one, select a number in the text and press Ctrl+F9.',
  'structure.props.templateProcessing.open': 'Show the draws',
  'structure.props.feedback.about': 'Messages the student gets after answering.',
  'structure.props.feedback.open': 'Add feedback…',
  'structure.props.stylesheets.about': 'The style sheets that give the item its look.',
  'structure.props.stylesheets.open': 'Item style sheets…',
  'structure.props.catalog.about':
    'Other forms of the content, such as sign language or a glossary.',
  'structure.props.catalog.open': 'Open alternatives',
  'structure.props.companion.about': 'Tools students may use, such as a ruler or a calculator.',
  'structure.props.companion.open': 'Open tools',
  'structure.props.metadata.about':
    'What describes the item in its package, such as subject and level.',
  'structure.props.metadata.open': 'Open the item label',
  'search.kind.pci': 'Custom question',
  'search.kind.media': 'Play media',
  'search.kind.drawing': 'Drawing on a picture',
  'search.kind.position': 'Place an object on a picture',
  'search.kind.hint': 'Hint button',
  'search.kind.custom': 'Custom question',
  'search.hidden.upTo':
    'This setting shows once a limit is set under "Students pick". Choose it there first.',
  'search.hidden.orderUpTo':
    'This setting shows once a limit is set under "Students order". Choose it there first.',
  'search.hidden.keepOrder':
    'This setting shows once two or more areas are in the correct answer. Add areas first.',
  'search.hidden.strings':
    'This setting shows once more than one separate answer is allowed. Choose that first.',
  'search.hidden.point':
    'This setting shows once a point on the picture is chosen. Choose the point first.',
  'search.hidden.object':
    'This setting shows once the object on the picture is chosen. Choose the object first.',
  'search.hidden.area':
    'This setting shows once an area of the picture is chosen. Choose the area first.',
  'search.hidden.noSettings':
    'This question has no settings yet. Add them in the rows on the page.',
  'search.hidden.generic': '{{name}} is not shown right now.',
  'page.props.choice.keepInPlaceHint':
    'Only matters when the answers are shuffled for each student.',
  'page.props.gap.wordMin': 'Must be used: at least',
  'page.props.gap.gapWords': 'Only these words fit gap {{n}}',
  'page.props.gap.words': 'The words',
  'page.props.choice.messageFew': 'Message: too few chosen',
  'page.props.choice.messageMany': 'Message: too many chosen',
  'page.props.pairs.messageFew': 'Message: too few pairs',
  'page.props.pairs.messageMany': 'Message: too many pairs',
  'page.props.pairs.itemFixed': 'Keep in place when shuffling',
  'page.props.inline.keepInPlace': 'Keep in place when shuffling',
  'page.props.inline.shuffle': 'Shuffle answers for each student',
  'page.props.inline.minSeparate': 'At least … separate answers',
  'page.props.choice.shuffle': 'Shuffle answers for each student',
  'page.props.choice.correct': 'Correct answer',
  'page.props.choice.correctHelp': 'Same as Mark correct on the page',
  'page.props.choice.empty': '(empty answer)',
  'page.props.choice.answerName': 'Answer name',
  'page.insert.associate': 'Connect pairs',
  'page.insert.gapMatch': 'Drag words into gaps',
  'page.insert.hottext': 'Select words in a text',
  'page.props.pairs.atMost': 'Pairs students may make: at most (0 = no limit)',
  'page.props.pairs.atLeast': 'Pairs students may make: at least',
  'page.props.pairs.follows_one':
    'Students make up to {{count}} pair. This follows the options until you change it.',
  'page.props.pairs.follows':
    'Students make up to {{count}} pairs. This follows the options until you change it.',
  'page.props.pairs.followAgain': 'Follow the options again',
  'page.props.pairs.leftMax': 'Each left option',
  'page.props.pairs.leftOne': 'can be used once',
  'page.props.pairs.leftMany': 'can be used any number of times',
  'page.props.pairs.rightMax': 'Each right option',
  'page.props.pairs.rightMany': 'can be used any number of times',
  'page.props.pairs.rightOne': 'can be used once',
  'page.props.pairs.eachItem': 'Each option',
  'page.props.pairs.itemOne': 'can be used once',
  'page.props.pairs.itemMany': 'can be used any number of times',
  'page.props.pairs.shuffle': 'Shuffle the options for each student',
  'page.props.pairs.look': 'Look',
  'page.props.pairs.tabular': 'Show as a table with checkboxes',
  'page.props.pairs.firstHeader': 'Top-left table text',
  'page.props.pairs.items': 'This option',
  'page.props.pairs.itemMax': 'Can be used: at most (0 = no limit)',
  'page.props.pairs.itemMin': 'Must be used … times',
  'page.props.pairs.colMax': 'Used at most',
  'page.props.pairs.colMin': 'Used at least',
  'page.props.pairs.colGroup': 'Group',
  'page.props.pairs.colFixed': 'Fixed',
  'page.props.pairs.itemGroup': 'Only with (match group)',
  'page.undo.nothingToUndo': 'Nothing to undo.',
  'page.undo.nothingToRedo': 'Nothing to redo.',
  'page.undo.scoring': '{{head}}: a change in scoring or variables.',
  'page.props.pairs.listLeft': 'Left list',
  'page.props.pairs.listRight': 'Right list',
  'page.props.gap.maxAssociations': 'Gaps students fill (at most)',
  'page.props.gap.minAssociations': 'Gaps students must fill (at least)',
  'page.props.gap.followsGaps': 'Follows the number of gaps until you change it.',
  'page.props.gap.setByYou': 'Set by you. It no longer follows the number of gaps.',
  'page.props.gap.followAgain': 'Follow the gaps again',
  'page.props.gap.reuse': 'A word can be used in more than one gap',
  'page.props.gap.correctHelp': 'Correct word per gap',
  'page.props.gap.gapN': 'Gap {{n}}',
  'page.props.gap.noWord': 'No word yet',
  'page.props.gap.thisGap': 'This gap',
  'page.props.gap.requiredGaps': 'Students must fill this gap',
  'page.props.hottext.hideControls': 'Hide radio buttons and checkboxes',
  'page.props.hottext.unselectedHidden': 'Show selectable words only when chosen',
  'page.props.order.students': 'Students order',
  'page.props.order.all': 'All answers',
  'page.props.order.some': 'Only some…',
  // ---- 3c media ----
  'page.props.media.atLeast': 'Play at least (times)',
  'page.props.media.atMost': 'Play at most (times)',
  'page.props.media.atMostHint': '0 means as often as students like.',
  'page.props.media.autostart': 'Starts by itself',
  'page.props.media.loop': 'Starts again at the end',
  'page.props.media.gives':
    'What it gives: how often the media was played, as a whole number. To score on it, write your own rule on the Rules tab of the Scoring view.',
  'page.props.media.shownAs': 'Shown as',
  'page.props.media.width': 'Width (pixels)',
  'page.props.media.height': 'Height (pixels)',
  'page.props.media.controls': 'Show play, pause and volume',
  'page.props.media.coords': 'Clickable part',
  'page.props.media.coordsHint': 'Coordinates as left, top, right, bottom.',
  'page.props.media.player': 'Player of the test',
  'page.props.media.playerHint':
    'Shared vocabulary, not in the schema: the value goes through as typed, and the player of the test decides what it does.',
  'page.props.media.playerControls': 'Player buttons',
  'page.props.media.pauseCount': 'Pauses allowed',
  'page.props.media.pauseDelay': 'Pause possible after (seconds)',
  'page.props.media.pauseDuration': 'A pause lasts at most (seconds)',
  'page.props.media.warn.controls':
    'Not in the vocabulary: use none, default, or a list of play, rewind, captions and audioDescription.',
  'page.props.media.warn.number':
    'Not in the vocabulary: use a number (pauses: a whole number above 0; seconds: 0 or more, a pause above 0).',
  'page.props.media.controlsHint':
    'Empty: as the player shows them. One or more of none, default, play, rewind, captions, audioDescription.',
  'page.props.media.secondsHint': 'Empty: not written.',
  // ---- more: embedded object (ADR 0049 section 1) ----
  // ---- inline choice: visible label (info§5.82) ----
  'page.props.inline.visibleLabel': 'Visible label',
  'page.props.inline.visibleLabelHint':
    'Shown on the page before the list, for every student. Empty: no label. This is not the text in the empty list: that is "Text before choosing" below.',
  'page.props.inline.visibleLabelMarkup':
    'The label has formatting. It stays as it is; change it in the XML view.',
  'page.props.inline.textBeforeHint':
    'The text inside the empty list, such as "Choose…". Not the label before the list.',
  // ---- interaction classes (vocab§1.2) ----
  'page.props.ixclass.title': 'Look',
  'page.props.ixclass.notSet': 'Not set',
  'page.props.ixclass.labels': 'Answer labels',
  'page.props.ixclass.suffix': 'After the label',
  'page.props.ixclass.orientation': 'Answers go',
  'page.props.ixclass.choicesWidth': 'Width of the answer box (pixels)',
  'page.props.ixclass.choicesWidthHint':
    'Whole pixels, for example 100. Empty: the player decides.',
  'page.props.ixclass.inputControl': 'Hide the buttons or checkboxes',
  'page.props.ixclass.stacking': 'Answers in columns',
  'page.props.ixclass.writing': 'Vertical writing',
  'page.props.ixclass.placement': 'Answers container',
  'page.props.ixclass.gapPlacement': 'Gap placement',
  'page.props.ixclass.headerHidden': 'Hide the column headings',
  'page.props.ixclass.inputWidth': 'Width of the gaps',
  'page.props.ixclass.headerHiddenHint':
    'Only has an effect when the question is shown as a table.',
  'page.props.ixclass.gapPlacementHint':
    'Named in the shared vocabulary without a description: the test player decides what it does.',
  'page.props.ixclass.inputControlHint':
    'The controls stay available to screen readers; only the look changes.',
  'page.props.ixclass.value.qti-labels-none': 'No labels',
  'page.props.ixclass.value.qti-labels-decimal': 'Numbers: 1, 2, 3',
  'page.props.ixclass.value.qti-labels-lower-alpha': 'Lower case letters: a, b, c',
  'page.props.ixclass.value.qti-labels-upper-alpha': 'Capital letters: A, B, C',
  'page.props.ixclass.value.qti-labels-cjk-ideographic': 'Chinese ideographs',
  'page.props.ixclass.value.qti-labels-suffix-none': 'Nothing after the label',
  'page.props.ixclass.value.qti-labels-suffix-period': 'A full stop: 1.',
  'page.props.ixclass.value.qti-labels-suffix-parenthesis': 'A bracket: 1)',
  'page.props.ixclass.value.qti-orientation-horizontal': 'Side by side',
  'page.props.ixclass.value.qti-orientation-vertical': 'Under each other',
  'page.props.ixclass.value.qti-writing-orientation-vertical-lr': 'Vertical, from left to right',
  'page.props.ixclass.value.qti-writing-orientation-vertical-rl': 'Vertical, from right to left',
  'page.props.ixclass.value.qti-choices-top': 'Above',
  'page.props.ixclass.value.qti-choices-bottom': 'Below',
  'page.props.ixclass.value.qti-choices-left': 'To the left',
  'page.props.ixclass.value.qti-choices-right': 'To the right',
  'page.props.ixclass.value.qti-choices-stacking-1': '1 column',
  'page.props.ixclass.value.qti-choices-stacking-2': '2 columns',
  'page.props.ixclass.value.qti-choices-stacking-3': '3 columns',
  'page.props.ixclass.value.qti-choices-stacking-4': '4 columns',
  'page.props.ixclass.value.qti-choices-stacking-5': '5 columns',
  'page.props.ixclass.value.qti-input-width-1': '1 characters',
  'page.props.ixclass.value.qti-input-width-2': '2 characters',
  'page.props.ixclass.value.qti-input-width-3': '3 characters',
  'page.props.ixclass.value.qti-input-width-4': '4 characters',
  'page.props.ixclass.value.qti-input-width-6': '6 characters',
  'page.props.ixclass.value.qti-input-width-10': '10 characters',
  'page.props.ixclass.value.qti-input-width-15': '15 characters',
  'page.props.ixclass.value.qti-input-width-20': '20 characters',
  'page.props.ixclass.value.qti-input-width-25': '25 characters',
  'page.props.ixclass.value.qti-input-width-30': '30 characters',
  'page.props.ixclass.value.qti-input-width-35': '35 characters',
  'page.props.ixclass.value.qti-input-width-40': '40 characters',
  'page.props.ixclass.value.qti-input-width-45': '45 characters',
  'page.props.ixclass.value.qti-input-width-50': '50 characters',
  'page.props.ixclass.value.qti-input-width-72': '72 characters',
  // ---- custom interaction: attributes from other tools (ADR 0047) ----
  'page.props.custom.other.title': 'Attributes from other tools',
  'page.props.custom.other.hint':
    'Attributes in another namespace. The editor keeps them and does not read them.',
  'page.props.custom.other.nsLabel': 'Namespace',
  'page.props.custom.other.nameLabel': 'Name',
  'page.props.custom.other.value': 'Value',
  'page.props.custom.other.actions': 'Actions',
  'page.props.custom.other.removeShort': 'Delete',
  'page.props.custom.other.addButton': 'Add attribute',
  'page.props.custom.other.nsOf': 'Namespace of attribute {{n}}',
  'page.props.custom.other.nameOf': 'Name of attribute {{n}}',
  'page.props.custom.other.valueOf': 'Value of attribute {{n}}',
  'page.props.custom.other.removeOf': 'Delete attribute {{n}}',
  'page.props.custom.other.bad':
    'Each attribute needs a namespace address (not the QTI one) and a name, and no attribute may appear twice.',
  'page.props.object.title': 'Embedded object',
  'page.props.object.hint':
    'A file that another program shows, such as a GeoGebra figure. Older questions use this; a portable custom question is the newer way.',
  'page.props.object.file': 'File (path)',
  'page.props.object.type': 'Type of the file (media type)',
  'page.props.object.typeHint': 'Such as application/pdf. Filled in from the extension.',
  'page.props.object.typeNeeded':
    'A type is needed, written as type/subtype, such as application/pdf.',
  'page.props.object.width': 'Width (pixels or %)',
  'page.props.object.height': 'Height (pixels or %)',
  'page.props.object.lengthBad': 'Use whole numbers, such as 400 or 50%.',
  'page.props.object.fallback': 'Text if it cannot be shown',
  'page.props.object.fallbackKept':
    'The text for this object is more than one plain paragraph. It stays as it is; change it in the XML view.',
  'page.props.object.remove': 'Delete object',
  'page.props.object.dialogTitle': 'Embedded object',
  'page.props.object.insert': 'Insert',
  'page.props.object.cancel': 'Cancel',
  'page.props.object.fileNeeded': 'Give the file of the object.',
  'page.props.media.loopMismatch':
    'The file loops, but the question does not start it again at the end, so plays are counted once.',
  'page.props.media.loopFix': 'Make the question start again too',
  'page.props.media.params': 'Settings for the object',
  'page.props.media.paramN': 'Setting {{n}}',
  'page.props.media.noParams':
    'No settings yet. They are passed to the program that shows the object.',
  'page.props.media.paramAdd': 'Add a setting',
  'page.props.media.paramRemove': 'Delete setting {{n}}',
  'page.props.media.paramName': 'Name',
  'page.props.media.paramValue': 'Value',
  'page.props.media.paramValueType': 'Value is',
  'page.props.media.paramType': 'Type of the value (media type)',
  'page.props.media.paramData': 'Data: the value itself',
  'page.props.media.paramRef': 'Reference: the address of a file',
  'page.props.media.file': 'File {{n}}',
  'page.props.media.fileSrc': 'File (path)',
  'page.props.media.fileType': 'File type',
  'page.props.media.noTracks': 'No text tracks yet. Add one on the page.',
  'page.props.media.trackName': 'Name',
  'page.props.media.trackKind': 'Kind',
  'page.props.media.trackLang': 'Language (code)',
  'page.props.media.trackDefault': 'Shown by default',
  'page.props.media.kind.subtitles': 'Subtitles',
  'page.props.media.kind.captions': 'Captions',
  'page.props.media.kind.descriptions': 'Descriptions',
  'page.props.media.kind.chapters': 'Chapters',
  'page.props.media.kind.metadata': 'Metadata',
  'page.props.media.storage': 'Answer storage: a whole number, one value.',
  'page.props.drawing.tools': 'The player of the test decides which drawing tools students get.',
  'page.props.drawing.gives': 'What it gives: the drawing as a picture file.',
  'page.props.drawing.picture': 'Picture (file or address)',
  'page.props.drawing.storedAs': 'Stored as',
  'page.props.drawing.as.img': 'A picture (img)',
  'page.props.drawing.as.picture': 'A picture with alternatives (picture)',
  'page.props.drawing.as.object': 'An object',
  'page.props.drawing.storage': 'Answer storage: one file.',
  'page.props.upload.rowsHint': 'The same list stands on the page, under the question.',
  'page.props.upload.choose': 'Choose a type…',
  'page.props.upload.removeType': 'Delete a file type',
  'page.props.upload.promptOnPage': 'This prompt has formatting: change it on the page.',
  'page.props.upload.gives': 'What it gives: the file the student hands in.',
  'page.props.upload.storage': 'Answer storage: one file.',
  // ---- end 3c media ----
  'page.props.id': 'Anchor name',
  'page.props.scoring.mode': 'Scoring',
  'page.props.scoring.points': 'Maximum points',
  'page.props.scoring.autoPoints': 'Points for a right answer',
  'page.props.scoring.perAnswer': 'Points per answer…',
  'page.props.scoring.perAnswerSet': 'Each answer has its own points.',
  'page.props.scoring.perAnswerHint': 'Give each answer its own points in the Scoring view.',
  'page.props.scoring.allOrNothing.gaps_one':
    'All gaps right: {{count}} point. One gap wrong: 0 points. For points per gap, choose Points per answer…',
  'page.props.scoring.allOrNothing.gaps_other':
    'All gaps right: {{count}} points. One gap wrong: 0 points. For points per gap, choose Points per answer…',
  'page.props.scoring.allOrNothing.pairs_one':
    'All pairs right: {{count}} point. One pair wrong: 0 points. For points per pair, choose Points per answer…',
  'page.props.scoring.allOrNothing.pairs_other':
    'All pairs right: {{count}} points. One pair wrong: 0 points. For points per pair, choose Points per answer…',
  'page.props.scoring.margin': 'Margin',
  'page.props.scoring.margin.none': 'Exact',
  'page.props.scoring.margin.absolute': 'Plus or minus a number',
  'page.props.scoring.margin.relative': 'Plus or minus a percentage',
  'page.props.scoring.margin.tolerance': 'Margin size',
  'page.props.scoring.margin.toleranceHint': 'One number, or two for below and above, e.g. 0.5 1.',
  'page.props.scoring.margin.invalid': 'Use one or two numbers of zero or more.',
  'page.props.scoring.margin.lower': 'Lowest value counts',
  'page.props.scoring.margin.upper': 'Highest value counts',
  'page.export.itemDone': 'Exported {{name}}.',
  'page.export.bar': 'Export for delivery',
  'page.export.barDone': '{{name}} is ready for delivery: {{place}}.',
  'page.export.barDownloaded': '{{name}} was downloaded. Your browser decides where it went.',
  'page.export.show': 'Show in folder',
  'page.export.ok': 'OK',
  'page.export.deliveryDone':
    'Wrote {{name}} for delivery to {{place}}. Your working package was not changed.',
  'page.export.deliveryDownloaded':
    'Downloaded {{name}} for delivery. Your browser decides where it goes. Your working package was not changed.',
  'page.export.deliveryInUse':
    '{{name}} is the file of a package that is open. An export is always a new file, so nothing was written: choose another name or place.',
  'page.export.title.dialog': 'Name this item',
  'page.export.title.field': 'Title',
  'page.export.title.help':
    'The title names the file and is written into the item. Students and other tools see it.',
  'page.export.title.export': 'Export',
  'page.save.title.save': 'Save',
  'page.export.fresh': 'Made by your changes',
  'page.export.inherited': 'Already wrong when the item arrived',
  'page.props.scoring.storedIn': 'Stored in',
  'page.props.scoring.rubric': 'Instructions for the scorer',
  'page.props.scoring.rubricHelp':
    'Adds a block with instructions for the scorer after this question.',
  // ---- 3c slider ----
  'page.props.slider.lower': 'Runs from',
  'page.props.slider.upper': 'Runs to',
  'page.props.slider.step': 'Step',
  'page.props.slider.answerIs': 'Answer is',
  'page.props.slider.answerInteger': 'A whole number',
  'page.props.slider.answerFloat': 'A number with decimals',
  'page.props.slider.answerFloatForced':
    'The step or a limit has decimals, so the answer is a number with decimals.',
  'page.props.slider.start': 'Starts at',
  'page.props.slider.startHint': 'Leave empty to start without a value.',
  'page.props.slider.correct': 'Correct value',
  'page.props.slider.counts': 'Counts as correct',
  'page.props.slider.rangeFrom': 'Range from',
  'page.props.slider.rangeTo': 'Range up to',
  'page.props.slider.direction': 'Direction',
  'page.props.slider.dirPlayer': 'As the player shows it',
  'page.props.slider.dirHorizontal': 'Horizontal',
  'page.props.slider.dirVertical': 'Vertical',
  'page.props.slider.reverse': 'Turn it round',
  'page.props.slider.stepLabel': 'Write the value at each step',
  'page.props.slider.rangeHint':
    'The range is written in the scoring rule; the correct value is the middle when it lies outside the range.',
  'page.props.topHeading': 'Heading 1 in this question is',
  'page.props.topHeading.h2': 'A heading below the title (h2)',
  'page.props.topHeading.h1': 'The main heading of the page (h1)',
  'page.props.topHeading.hint':
    'Choose the main heading when the question is shown on a page of its own. Headings you have already made keep their level.',
  'page.preview.page': 'Page',
  'page.menu.moveUp': 'Move up',
  'page.menu.moveDown': 'Move down',
  'page.menu.editText': 'Edit text',
  'page.menu.properties': 'Properties',
  'page.menu.accessibility': 'Accessibility',
  'page.menu.delete': 'Delete',
  'page.menu.title': 'Block actions',
  'page.problem.place': 'In: {{element}}',
  'page.problem.nowhere': 'in the item',
  'page.problem.inQuestion': 'In the question',
  // A part of the page that is plain HTML, by what the teacher sees (W-L3: not "In th").
  'page.problem.html.th': 'a header cell',
  'page.problem.html.td': 'a cell',
  'page.problem.html.tr': 'a row of a table',
  'page.problem.html.table': 'a table',
  'page.problem.html.caption': 'the caption of a table',
  'page.problem.html.img': 'a picture',
  'page.problem.html.p': 'a paragraph',
  'page.problem.html.li': 'a list item',
  'page.problem.html.a': 'a link',
  'page.props.group.look': 'Look',
  'page.props.group.alignment': 'Alignment',
  'page.props.group.indent': 'Indent first line',
  'page.props.group.reading': 'Reading',
  'page.props.group.listNumbering': 'List numbering',
  'page.props.listNumbering': 'List numbering',
  'page.props.listNumberingDefault': 'Default',
  'page.props.altRequired':
    'Picture is not described yet. Saved with an empty description; export is blocked until you describe it or mark it decorative.',
  'page.props.showHide': 'Show or hide',
  'page.props.showHideShow': 'Show when the condition is met',
  'page.props.showHideHide': 'Hide when the condition is met',
  'page.props.outcome': 'Result',
  'page.props.condition': 'Condition',
  'page.props.view': 'Shown to',
  'page.props.viewHint': 'Choose at least one.',
  'page.props.view.candidate': 'Students',
  'page.props.view.author': 'Authors',
  'page.props.view.proctor': 'Proctors',
  'page.props.view.scorer': 'Scorers',
  'page.props.view.testConstructor': 'Test constructors',
  'page.props.view.tutor': 'Tutors',
  'page.props.use': 'Kind of instructions',
  'page.props.use.none': 'Not said',
  'page.props.use.instructions': 'Instructions',
  'page.props.use.scoring': 'Scoring',
  'page.props.use.navigation': 'Navigation',
  'page.props.use.other': 'Other: {{value}}',
  'page.props.label': 'Note for authors',
  'page.props.dir': 'Text direction',
  'page.props.dirNone': 'Not set',
  'page.props.dirLtr': 'Left to right',
  'page.props.dirRtl': 'Right to left',
  'page.props.dirAuto': 'Automatic',
  'page.props.classSearch': 'Search styles and classes',
  'page.props.classDoubt': 'Unclear in the spec — kept, never suggested.',
  'page.props.classPattern': 'Pattern, not a class.',
  'page.props.classOwn': 'Own classes',
  'page.props.noRoleHere': 'Only heading, tab and presentation are allowed on a heading.',
  'page.props.accessibilityNone': 'Select a block on the page.',
  'page.props.breadcrumbLabel': 'Selection',
} as const;

export type AppTextKey = keyof typeof APP_TEXTS;

/** The texts of the model: problems (`validation.*`), packages (`cp.*`) and test runs (`rp.*`). */
const validation: Record<string, string> = Object.fromEntries(
  Object.entries({ ...validationMessagesEn, ...cp.packageMessagesEn, ...rp.rpMessagesEn })
    .filter(([key]) => !REPLACED_KEYS.has(key))
    .map(([key, text]) => [key, text.replaceAll(/\{([\w-]+)\}/g, '{{$1}}')]),
);

export const EDITOR_RESOURCES: Record<string, string> = {
  ...INSERT_REASONS,
  ...SHOW_TEXTS,
  ...FORMULA_TEXTS,
  ...PASTE_TEXTS_EN,
  ...VIEW_TEXTS,
  ...INTERACTION_TEXTS,
  ...TRY_TEXTS,
  ...MENU_TEXTS,
  ...PROBLEM_TEXTS,
  ...INLINE_TEXTS,
  ...CONVERT_TEXTS,
  ...MATCH_TEXTS,
  ...TEXT_TEXTS,
  ...GRAPHIC_CANVAS_TEXTS,
  ...GRAPHIC_GAP_TEXTS, // ---- 3b graphic-gap ----
  ...GRAPHIC_TEXTS,
  ...GRAPHIC_ORDER_TEXTS, // ---- 3b order ----
  ...POINT_TEXTS, // ---- 3b point ----
  ...OVERIGE_TEXTS,
  ...A11Y_CHECK_EDITOR_TEXTS,
  ...CATALOG_TEXTS, // ---- a11y catalog ----
  ...SSML_TEXTS,
  ...COMMAND_TEXTS,
  ...APP_TEXTS,
  ...PLAIN_TEXTS,
  ...validation,
  ...XML_EDIT_TEXTS, // ---- ADR 0059 ----
  ...IMPORT_TEXTS, // ---- QTI 2.x import (ADR 0063) ----
  ...IMPORT_PLAIN_TEXTS,
};

i18n.addResourceBundle('en', 'editor', EDITOR_RESOURCES, true, true);

export type EditorTranslate = (key: string, params?: Record<string, string | number>) => string;

/** Translates a key of the `editor` namespace; an unknown key comes back as the key itself. */
export const editorT: EditorTranslate = (key, params = {}) => {
  const translate = i18n.t as unknown as (key: string, options: Record<string, unknown>) => string;
  return translate.call(i18n, key, {
    ns: 'editor',
    keySeparator: false,
    nsSeparator: false,
    ...params,
  });
};
