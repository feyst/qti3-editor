import type { ModelMessage } from '../messages';

/**
 * English texts for the messages of the test session (`createTestSession`, ADR 0036/0037).
 * The model produces codes; this table is the default text for UIs without their own i18n
 * (same pattern as `validationMessagesEn`). Codes of other engine parts fall back to the code.
 */
export const testSessionMessagesEn: Readonly<Record<string, string>> = {
  'rp.entered-text-bad-base': 'The number base "{base}" is not between 2 and 36; base 10 is used.',
  'rp.entered-text-base-ignored':
    'The response "{identifier}" is a float, which is always read in base 10.',
  'rp.entered-text-base-type':
    'The response "{identifier}" has base type {baseType}, which text cannot be read as.',
  'rp.entered-text-not-a-number': 'The text is not a number in base {base} for "{identifier}".',
  'rp.entered-text-string-identifier':
    '"{identifier}" is not a single string response and does not receive the text.',
  'rp.entered-text-undeclared': 'The response "{identifier}" is not declared.',
  'rp.template-math-not-single':
    'The drawn variable "{identifier}" has more than one value and is left as a letter in the equation.',
  'rp.template-param-file':
    'The drawn variable "{identifier}" is a file and cannot be used as an object parameter.',
  'rp.template-value-null':
    'The drawn variable "{identifier}" has no value and is left as written.',
  'rp.template-value-unusable':
    'The value of the drawn variable "{identifier}" cannot be written as text and is left as written.',
  'rp.item-missing': 'The item "{href}" was not supplied and is left out of the test.',
  'rp.section-ref-unresolved': 'The section reference "{href}" could not be resolved.',
  'rp.player-section-dissolved':
    'The hidden section "{section}" is mixed into the shuffle, so the player does not know it: rules that name it can differ.',
  'rp.player-occurrence-renamed':
    '"{identifier}" is drawn more than once; in the player its occurrence {occurrence} is called "{as}".',
  'rp.adaptive-selection-unsupported':
    'Adaptive selection in section "{section}" is not simulated; the section is left out.',
  'rp.branch-target-invalid':
    'The branch rule on "{owner}" jumps to "{target}", which is not ahead in the test part. It is ignored.',
  'rp.skipping-not-allowed': 'Item "{item}" cannot be skipped; submit a response first.',
  'rp.responses-invalid':
    'The responses to item "{item}" do not meet the constraints of the question ({count}); correct them before submitting.',
  'rp.goto-linear': 'Part "{part}" is linear: the student cannot go to another item.',
  'rp.goto-unknown': 'There is no item "{item}" in the test.',
  'rp.test-closed': 'The test has ended; there is nothing further to do.',
  'rp.time-limit-exceeded':
    'The time of the {level} "{identifier}" ran out ({elapsed} of {maxTime} seconds); the response was not accepted.',
  'rp.late-submission-accepted':
    'The time of the {level} "{identifier}" ran out ({elapsed} of {maxTime} seconds); the response is accepted because late submission is allowed.',
  'rp.min-time-not-reached':
    'The {level} "{identifier}" must stay open for at least {minTime} seconds ({elapsed} so far).',
};

/** English texts for the messages of the expression, rule, template and printed-variable engines. */
export const processingMessagesEn: Readonly<Record<string, string>> = {
  'rp.assignment-type-mismatch':
    'The value does not fit the type of "{identifier}"; it was not set.',
  'rp.coords-percent-no-size':
    'The coordinates of {element} are in percent but the image size is unknown ({response}).',
  'rp.custom-operator-unsupported': 'The custom operator "{definition}" is not supported here.',
  'rp.declaration-incomplete': 'A {element} is missing its identifier, cardinality or base type.',
  'rp.declaration-invalid-value':
    'The default or correct value of "{identifier}" is invalid: {detail}',
  'rp.declaration-without-base-type': 'The declaration "{identifier}" has no base type.',
  'rp.invalid-base-type': 'The base type of {element} is not valid.',
  'rp.invalid-figures': 'The number of figures "{figures}" is not valid.',
  'rp.invalid-pattern': 'The pattern "{pattern}" is not a valid regular expression.',
  'rp.invalid-value': 'The text "{text}" is not a valid {baseType}.',
  'rp.missing-lookup-table': 'The variable "{identifier}" has no lookup table.',
  'rp.missing-mapping': 'The variable "{identifier}" has no mapping.',
  'rp.missing-tolerance': 'The comparison with mode "{mode}" needs a tolerance.',
  'rp.no-test-context': '{element} can only be used in outcome processing of a test.',
  'rp.printed-variable-bad-base': 'The base "{base}" is not valid for this value.',
  'rp.printed-variable-bad-format': 'The format "{format}" is not valid.',
  'rp.printed-variable-field-missing': 'The record has no field "{field}".',
  'rp.printed-variable-format-type':
    'The conversion "{conversion}" does not fit a {baseType} value.',
  'rp.printed-variable-index-ignored':
    'The index {index} is ignored: the value is not a container.',
  'rp.printed-variable-index-range': 'The index {index} is outside the container of {size} values.',
  'rp.printed-variable-size-limit': 'The number is longer than {limit} characters.',
  'rp.printed-variable-unresolved': 'The variable "{value}" in {attribute} could not be resolved.',
  'rp.locked-value-unknown': '"{identifier}" is not a drawn variable; it cannot be locked.',
  'rp.session-closed': 'The item session has ended.',
  'rp.template-constraint-exhausted':
    'The template constraint was not met after {attempts} attempts. The declared defaults are used and the rules after the constraint still run.',
  'rp.template-unavailable': 'The template "{template}" is not available.',
  'rp.type-mismatch': '{element} needs {expected}.',
  'rp.undeclared-variable': 'The variable "{identifier}" is not declared.',
  'rp.unknown-constant': 'The constant "{name}" is not known.',
  'rp.unknown-expression': 'The expression {element} is not known.',
  'rp.unknown-function': 'The function "{name}" is not known.',
  'rp.unsupported-rule': 'The rule {element} is not supported.',
  'rp.weight-with-integer': '{element} uses a weight with an integer value.',
  'rp.wrong-argument-count': 'The function "{name}" takes {expected} arguments, not {found}.',
  'rp.wrong-variable-kind': '"{identifier}" is a {kind} variable and cannot be used in {element}.',
};

/** All `rp.*` texts. */
export const rpMessagesEn: Readonly<Record<string, string>> = {
  ...testSessionMessagesEn,
  ...processingMessagesEn,
};

/** Replaces `{name}` in the text of a message with its parameters; unknown codes give the code. Default table: all `rp.*` texts. */
export function formatModelMessage(
  message: ModelMessage,
  messages: Readonly<Record<string, string>> = rpMessagesEn,
): string {
  const template = messages[message.code] ?? message.code;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    String(message.params?.[name] ?? whole),
  );
}
