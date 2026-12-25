import { validation } from '@qti3-editor/qti-model';

/** The messages of `checkXmlEdit` (`{name}` placeholders become i18next's `{{name}}`). */
const fromModel: Record<string, string> = Object.fromEntries(
  Object.entries(validation.xmlEditMessagesEn).map(([key, text]) => [
    key,
    text.replaceAll(/\{(\w+)\}/g, '{{$1}}'),
  ]),
);

/** Texts of View › XML as an editor (ADR 0059). */
export const XML_EDIT_TEXTS: Record<string, string> = {
  ...fromModel,
  'xmlEdit.label': 'XML of {{title}}',
  'xmlEdit.apply': 'Apply',
  'xmlEdit.applied': 'XML applied.',
  'xmlEdit.nothingToApply': 'No changes to apply.',
  'xmlEdit.problemsHeading': 'Problems in the XML',
  'xmlEdit.noProblems': 'No problems in the XML.',
  'xmlEdit.errors_one': '1 problem',
  'xmlEdit.errors_other': '{{count}} problems',
  'xmlEdit.blocked_one': 'Fix 1 error first',
  'xmlEdit.blocked_other': 'Fix {{count}} errors first',
  'xmlEdit.help':
    'Edit the XML and press Ctrl+Enter or Apply. F8 goes to the next problem, Tab leaves the editor.',
  'xmlEdit.conflict': 'The question has changed since you started editing the XML.',
  'xmlEdit.applyMine': 'Apply mine',
  'xmlEdit.reload': 'Reload XML',
  'xmlEdit.reloaded': 'XML reloaded from the question.',
  'xmlEdit.cursor': 'Line {{line}}, column {{column}}',
  'xmlEdit.pending': 'XML changes not applied',
  'xmlEdit.closeTitle': 'XML not applied',
  'xmlEdit.closeText':
    'The XML of "{{title}}" has changes that are not in the question. Apply them, or discard them?',
  'xmlEdit.closeBlocked': 'The XML has errors and cannot be applied. Fix them first.',
  'xmlEdit.keptQuestion': 'The XML you were editing before the app closed was kept. Restore it?',
  'xmlEdit.keptRestore': 'Restore XML',
  'xmlEdit.selectionTitle': 'Edit XML of selection',
  'xmlEdit.documentTitle': 'Edit XML',
  'xmlEdit.selectionLabel': 'XML of {{name}}',
  'xmlEdit.discardTitle': 'Discard changes?',
  'xmlEdit.discardText': 'The XML in this dialog has changes that were not applied.',
  'xmlEdit.keepEditing': 'Keep editing',
  'xmlEdit.noTarget': 'Select a block, an answer or an object on the page first.',
  'xmlEdit.discard': 'Discard',
  'xmlEdit.cancel': 'Cancel',
  'xmlEdit.leftApplied': 'The XML you wrote was applied.',
  'xmlEdit.leftKept':
    'The XML you wrote has problems and was not applied. It is kept for when you come back.',
};
