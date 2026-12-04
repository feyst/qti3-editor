import type { ModelMessage } from '../messages';

/**
 * English texts for the messages of the test session (`createTestSession`, ADR 0036/0037).
 * The model produces codes; this table is the default text for UIs without their own i18n
 * (same pattern as `validationMessagesEn`). Codes of other engine parts fall back to the code.
 */
export const testSessionMessagesEn: Readonly<Record<string, string>> = {
  'rp.item-missing': 'The item "{href}" was not supplied and is left out of the test.',
  'rp.section-ref-unresolved': 'The section reference "{href}" could not be resolved.',
  'rp.adaptive-selection-unsupported':
    'Adaptive selection in section "{section}" is not simulated; the section is left out.',
  'rp.branch-target-invalid':
    'The branch rule on "{owner}" jumps to "{target}", which is not ahead in the test part. It is ignored.',
  'rp.skipping-not-allowed': 'Item "{item}" cannot be skipped; submit a response first.',
  'rp.goto-linear': 'Part "{part}" is linear: the candidate cannot go to another item.',
  'rp.goto-unknown': 'There is no item "{item}" in the test.',
  'rp.test-closed': 'The test has ended; there is nothing further to do.',
};

/** Replaces `{name}` in the text of a message with its parameters; unknown codes give the code. */
export function formatModelMessage(
  message: ModelMessage,
  messages: Readonly<Record<string, string>> = testSessionMessagesEn,
): string {
  const template = messages[message.code] ?? message.code;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    String(message.params?.[name] ?? whole),
  );
}
