/**
 * Messages of the model (`validation.*`, `fix.*`) that fill in an English word, as whole sentences:
 * one key per value, so that every language can write its own article, case and word order.
 * Values that stand in a file (identifiers, names, numbers) stay filled in.
 */
export const SENTENCE_TEXTS = {
  'cp.import-extension.item': 'The file "{{path}}" is a QTI item; its name must end in .xml.',
  'cp.resource-type-mismatch.item':
    'The file "{{path}}" of resource "{{resource}}" is a QTI item, but its type is now "{{type}}".',
  'cp.import-extension.stimulus':
    'The file "{{path}}" is a shared text; its name must end in .xml.',
  'cp.resource-type-mismatch.stimulus':
    'The file "{{path}}" of resource "{{resource}}" is a shared text, but its type is now "{{type}}".',
  'cp.import-extension.test': 'The file "{{path}}" is a QTI test; its name must end in .xml.',
  'cp.resource-type-mismatch.test':
    'The file "{{path}}" of resource "{{resource}}" is a QTI test, but its type is now "{{type}}".',
  'cp.import-extension.section': 'The file "{{path}}" is a QTI section; its name must end in .xml.',
  'cp.resource-type-mismatch.section':
    'The file "{{path}}" of resource "{{resource}}" is a QTI section, but its type is now "{{type}}".',
  'cp.import-extension.fragment':
    'The file "{{path}}" is a QTI fragment; its name must end in .xml.',
  'cp.resource-type-mismatch.fragment':
    'The file "{{path}}" of resource "{{resource}}" is a QTI fragment, but its type is now "{{type}}".',
  'cp.import-extension.usage-data':
    'The file "{{path}}" is a QTI usage data file; its name must end in .xml.',
  'cp.resource-type-mismatch.usage-data':
    'The file "{{path}}" of resource "{{resource}}" is a QTI usage data file, but its type is now "{{type}}".',
  'validation.TEST-10.ref-identifier-differs.plain':
    'The test and the item "{{title}}" use a different name for the item, so results may not be linked to it.',
  'validation.PKG-04.identifier-mismatch.plain':
    'The packing list and the file itself use a different internal name; they should be the same.',
  'fix.PKG-04.use-metadata-identifier.plain': 'Use the internal name from the packing list',
  'validation.PKG-08.duplicate-item-identifier.plain':
    'This item and the item "{{other}}" use the same name for results; every item needs its own.',
  'fix.TEST-10.use-item-identifier.plain': "Use the item's own name in the test",
  'fix.TEST-10.use-item-identifier.plain_one': "Use the item's own name in the test",
  'fix.TEST-10.use-item-identifier.plain_other':
    "Use each item's own name in all {{count}} places of the test",
  'validation.Q-01.quote-outside.before':
    'The browser adds quotation marks before a quotation itself. Leave them out.',
  'validation.Q-01.quote-outside.after':
    'The browser adds quotation marks after a quotation itself. Leave them out.',
  'validation.Q-01.quote-inside.start':
    'The browser adds quotation marks at the start of a quotation itself. Leave them out.',
  'validation.Q-01.quote-inside.end':
    'The browser adds quotation marks at the end of a quotation itself. Leave them out.',
  'validation.SHOW-01.undeclared.outcome':
    'The result{{qti}} variable "{{identifier}}" does not exist in this item. Choose one that exists. For a pop-up, change "Feedback variable" under "Pop-ups after submitting" below the page; for other feedback, select it and change "Shown when" in Properties.',
  'validation.SHOW-01.undeclared.template':
    'The drawn value{{qti}} "{{identifier}}" does not exist in this item. Choose one that exists.',
  'validation.PV-01.not-printable.response':
    'The answer{{qti}} variable "{{identifier}}" cannot be shown in the text: use a result or a drawn value. Choose another one.',
  'validation.PV-01.not-printable.context':
    'The value from outside{{qti}} "{{identifier}}" cannot be shown in the text: use a result or a drawn value. Choose another one.',
  'validation.TPL-04.not-a-template-variable.response':
    'A rule before the question may only read drawn values; "{{identifier}}" is an answer{{qti}} variable. Choose a drawn value.',
  'validation.TPL-04.not-a-template-variable.outcome':
    'A rule before the question may only read drawn values; "{{identifier}}" is a result{{qti}} variable. Choose a drawn value.',
  'validation.TPL-04.not-a-template-variable.context':
    'A rule before the question may only read drawn values; "{{identifier}}" is a value from outside{{qti}}. Choose a drawn value.',
  'validation.TPL-04.not-a-template-variable.builtin':
    'A rule before the question may only read drawn values; "{{identifier}}" is a built-in variable{{qti}}. Choose a drawn value.',
  'validation.TPL-01.wrong-kind.is.response':
    'The variable "{{identifier}}" is an answer{{qti}} variable; {{needs}}',
  'validation.TPL-01.wrong-kind.is.outcome':
    'The variable "{{identifier}}" is a result{{qti}} variable; {{needs}}',
  'validation.TPL-01.wrong-kind.is.template':
    'The variable "{{identifier}}" is a drawn value{{qti}}; {{needs}}',
  'validation.TPL-01.wrong-kind.is.context':
    'The variable "{{identifier}}" is a value from outside{{qti}}; {{needs}}',
  'validation.TPL-01.wrong-kind.needs.template':
    'this rule needs a drawn value. Choose another variable.',
  'validation.TPL-01.wrong-kind.needs.response':
    'this rule needs an answer variable. Choose another variable.',
  'validation.TPL-01.wrong-kind.needs.responseOrOutcome':
    'this rule needs an answer or result variable. Choose another variable.',
  'validation.TEST-09.reads-outcome-before-submission.condition':
    'The condition of "{{element}}" reads a result, but a test part that is submitted all at once works out its results only after submitting, so it sees starting values or values from an earlier part. Submit the part item by item, or delete the rule.',
  'validation.TEST-09.reads-outcome-before-submission.jump':
    'The jump rule of "{{element}}" reads a result, but a test part that is submitted all at once works out its results only after submitting, so it sees starting values or values from an earlier part. Submit the part item by item, or delete the rule.',
  'validation.TEST-01.nonlinear-ignored.condition':
    'The condition{{qti}} has no effect in a test part where students are free to go back (Nonlinear).',
  'validation.TEST-01.nonlinear-ignored.jump':
    'The jump rule{{qti}} has no effect in a test part where students are free to go back (Nonlinear).',
  'validation.TABLE-01.cell-span-not-positive.columns':
    'This cell spans {{value}} columns. It is shown as a cell of one column, and a player may show it differently.',
  'validation.TABLE-01.cell-span-not-positive.rows':
    'This cell spans {{value}} rows. It is shown as a cell of one row, and a player may show it differently.',
  'validation.STIM-01.wrong-root.item':
    'The file "{{href}}" is an item{{qti}}, not a shared text. Link a shared text instead.',
  'validation.STIM-01.wrong-root.test':
    'The file "{{href}}" is a test{{qti}}, not a shared text. Link a shared text instead.',
  'validation.STIM-01.wrong-root.section':
    'The file "{{href}}" is a section{{qti}}, not a shared text. Link a shared text instead.',
  'validation.TEST-07.wrong-root.item.test':
    'The file "{{href}}" is a test{{qti}}, but an item{{qtiExpected}} is expected. Refer to another file.',
  'validation.TEST-07.wrong-root.item.section':
    'The file "{{href}}" is a section{{qti}}, but an item{{qtiExpected}} is expected. Refer to another file.',
  'validation.TEST-07.wrong-root.item.stimulus':
    'The file "{{href}}" is a shared text{{qti}}, but an item{{qtiExpected}} is expected. Refer to another file.',
  'validation.TEST-07.wrong-root.item.other':
    'The file "{{href}}" is a {{found}}, but an item{{qtiExpected}} is expected. Refer to another file.',
  'validation.TEST-07.wrong-root.section.item':
    'The file "{{href}}" is an item{{qti}}, but a section{{qtiExpected}} is expected. Refer to another file.',
  'validation.TEST-07.wrong-root.section.test':
    'The file "{{href}}" is a test{{qti}}, but a section{{qtiExpected}} is expected. Refer to another file.',
  'validation.TEST-07.wrong-root.section.stimulus':
    'The file "{{href}}" is a shared text{{qti}}, but a section{{qtiExpected}} is expected. Refer to another file.',
  'validation.TEST-07.wrong-root.section.other':
    'The file "{{href}}" is a {{found}}, but a section{{qtiExpected}} is expected. Refer to another file.',
  'validation.AUTH-11.required-not-in-key.gap':
    'The gap{{qti}} "{{identifier}}" must be paired, but the correct answer does not use it enough. Change the correct answer.',
  'validation.AUTH-11.required-not-in-key.gap-text':
    'The word to drag{{qti}} "{{identifier}}" must be paired, but the correct answer does not use it enough. Change the correct answer.',
  'validation.AUTH-11.required-not-in-key.gap-img':
    'The picture to drag{{qti}} "{{identifier}}" must be paired, but the correct answer does not use it enough. Change the correct answer.',
  'validation.AUTH-11.required-not-in-key.associable-hotspot':
    'The area{{qti}} "{{identifier}}" must be paired, but the correct answer does not use it enough. Change the correct answer.',
  'validation.AUTH-11.required-not-in-key.simple-associable-choice':
    'The option{{qti}} "{{identifier}}" must be paired, but the correct answer does not use it enough. Change the correct answer.',
  'validation.AUTH-20.question-element.feedback-block':
    'A shared text cannot hold feedback{{qti}}: it has no answer, score or variables of its own. Move it into an item.',
  'validation.AUTH-20.question-element.feedback-inline':
    'A shared text cannot hold feedback{{qti}}: it has no answer, score or variables of its own. Move it into an item.',
  'validation.AUTH-20.question-element.template-block':
    'A shared text cannot hold conditional text{{qti}}: it has no answer, score or variables of its own. Move it into an item.',
  'validation.AUTH-20.question-element.template-inline':
    'A shared text cannot hold conditional words{{qti}}: it has no answer, score or variables of its own. Move them into an item.',
  'validation.AUTH-20.question-element.printed-variable':
    'A shared text cannot hold a value shown in the text{{qti}}: it has no answer, score or variables of its own. Move it into an item.',
  'validation.AUTH-20.question-element.rubric-block':
    'A shared text cannot hold instructions{{qti}}: it has no answer, score or variables of its own. Move them into an item.',
  'validation.CHILD-01.unexpected-position.listed':
    'Not expected at this place: {{child}}, inside {{parent}}. The order of the content is fixed.',
  'validation.COORDS-01.wrong-count.polygon':
    'The shape "{{shape}}" needs an even number of at least 6 coordinates, found {{found}}.',
  'validation.EXPR-01.operand-count.orMore':
    '{{operator}} needs {{expected}} or more inputs, found {{found}}. Add or delete inputs.',
  'validation.VOCAB-01.invalid-value.controls':
    'The value "{{value}}" of {{attribute}} is not valid: expected one or more of none, default, play, rewind, captions, audioDescription.',
  'validation.VOCAB-01.invalid-value.pauseDelay':
    'The value "{{value}}" of {{attribute}} is not valid: expected a number of seconds, 0 or more.',
  'validation.VOCAB-01.invalid-value.pauseDuration':
    'The value "{{value}}" of {{attribute}} is not valid: expected a number of seconds greater than 0.',
  'validation.VOCAB-01.invalid-value.pauseCount':
    'The value "{{value}}" of {{attribute}} is not valid: expected a whole number of 1 or more.',
  'fix.TEST-01.remove-rule.jump': 'Delete this jump',
  'fix.TEST-01.remove-rule.condition': 'Delete this condition',
} as const;

/** The model's keys whose every value has a sentence above: the app has no text of its own for them. */
export const REPLACED_KEYS: ReadonlySet<string> = new Set([
  'validation.Q-01.quote-outside',
  'validation.Q-01.quote-inside',
  'validation.SHOW-01.undeclared',
  'validation.PV-01.not-printable',
  'validation.TPL-04.not-a-template-variable',
  'validation.TPL-01.wrong-kind',
  'validation.TEST-09.reads-outcome-before-submission',
  'validation.TEST-01.nonlinear-ignored',
  'validation.TABLE-01.cell-span-not-positive',
  'validation.AUTH-11.required-not-in-key',
  'validation.CHILD-01.unexpected-position',
  'fix.TEST-01.remove-rule',
  'cp.import-extension',
  'cp.resource-type-mismatch',
]);

type Params = Readonly<Record<string, unknown>>;

export interface Sentence {
  readonly key: string;
  /** What is filled in besides the parameters of the message. */
  readonly extra: Readonly<Record<string, string>>;
}

/** The last part of a key that a value picks. */
const local = (name: unknown): string => String(name).replace(/^qti-(assessment-)?/, '');

const MEDIA_PLAYER: Readonly<Record<string, string>> = {
  'data-qti-media-player-controls': 'controls',
  'data-qti-media-player-pause-delay': 'pauseDelay',
  'data-qti-media-player-pause-duration': 'pauseDuration',
  'data-qti-media-player-pause-count': 'pauseCount',
};

/**
 * The sentence for a message with its parameters as the model gives them; `undefined`: the text of
 * the message's own key. `qti` gives the QTI name of a value in brackets, or nothing.
 */
function variant(
  key: string,
  params: Params,
  qti: (value: unknown) => string,
  text: (key: string) => string,
): { suffix: string; extra?: Record<string, string> } | undefined {
  switch (key) {
    case 'validation.Q-01.quote-outside':
    case 'validation.Q-01.quote-inside':
      return { suffix: String(params['position']) };
    case 'validation.SHOW-01.undeclared':
    case 'validation.PV-01.not-printable':
    case 'validation.TPL-04.not-a-template-variable':
      return { suffix: String(params['kind']), extra: { qti: qti(params['kind']) } };
    case 'validation.TPL-01.wrong-kind': {
      const needs = params['expected'] === 'response or outcome' ? 'responseOrOutcome' : undefined;
      return {
        suffix: `is.${String(params['found'])}`,
        extra: {
          qti: qti(params['found']),
          needs: text(`${key}.needs.${needs ?? String(params['expected'])}`),
        },
      };
    }
    case 'validation.TEST-09.reads-outcome-before-submission':
      return { suffix: params['kind'] === 'pre-condition' ? 'condition' : 'jump' };
    case 'validation.TEST-01.nonlinear-ignored':
      return {
        suffix: params['rule'] === 'qti-pre-condition' ? 'condition' : 'jump',
        extra: { qti: qti(params['rule']) },
      };
    case 'validation.TABLE-01.cell-span-not-positive':
      return { suffix: String(params['unit']) };
    case 'validation.AUTH-11.required-not-in-key':
      return { suffix: local(params['element']), extra: { qti: qti(params['element']) } };
    case 'validation.AUTH-20.question-element':
      // An interaction is named by its menu name, which fits the sentence as it is.
      return String(params['element']).endsWith('-interaction')
        ? undefined
        : { suffix: local(params['element']), extra: { qti: qti(params['element']) } };
    case 'validation.STIM-01.wrong-root': {
      const found = local(params['found']);
      return ['item', 'test', 'section'].includes(found)
        ? { suffix: found, extra: { qti: qti(params['found']) } }
        : undefined;
    }
    case 'validation.TEST-07.wrong-root': {
      const found = local(params['found']);
      const known = ['item', 'test', 'section', 'stimulus'].includes(found);
      return {
        suffix: `${local(params['expected'])}.${known ? found : 'other'}`,
        extra: {
          ...(known ? { qti: qti(params['found']) } : {}),
          qtiExpected: qti(params['expected']),
        },
      };
    }
    case 'validation.CHILD-01.unexpected-position':
      return { suffix: 'listed' };
    case 'validation.COORDS-01.wrong-count':
      return /^\d+$/.test(String(params['expected'])) ? undefined : { suffix: 'polygon' };
    case 'validation.EXPR-01.operand-count': {
      const more = /^(\d+) or more$/.exec(String(params['expected']));
      return more ? { suffix: 'orMore', extra: { expected: more[1] ?? '' } } : undefined;
    }
    case 'validation.VOCAB-01.invalid-value': {
      const suffix = MEDIA_PLAYER[String(params['attribute'])];
      return suffix ? { suffix } : undefined;
    }
    case 'fix.TEST-01.remove-rule':
      return { suffix: String(params['what']) };
    default:
      return undefined;
  }
}

/**
 * Messages that name identifiers: without "Show QTI names" a sentence of its own, without them
 * (woordenlijst rule 3).
 */
const WITHOUT_IDENTIFIERS: ReadonlySet<string> = new Set([
  'validation.TEST-10.ref-identifier-differs',
  'fix.TEST-10.use-item-identifier',
  'validation.PKG-08.duplicate-item-identifier',
  'validation.PKG-04.identifier-mismatch',
  'fix.PKG-04.use-metadata-identifier',
]);

export function sentenceFor(
  key: string,
  params: Params,
  showQtiNames: boolean,
  text: (key: string) => string,
): Sentence {
  if (!showQtiNames && WITHOUT_IDENTIFIERS.has(key)) return { key: `${key}.plain`, extra: {} };
  const qti = (value: unknown) => (showQtiNames ? ` (${String(value)})` : '');
  const found = variant(key, params, qti, text);
  return found ? { key: `${key}.${found.suffix}`, extra: found.extra ?? {} } : { key, extra: {} };
}
