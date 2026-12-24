/** Texts of the Properties of the hint button and the old custom interaction (page.props.*). */
export const ENDATTEMPT_PROPS_TEXTS = {
  'page.props.endAttempt.title': 'Text on the button',
  'page.props.endAttempt.button': 'The button',
  'page.props.endAttempt.counts': 'Counts as an attempt',
  'page.props.endAttempt.adaptive': 'Students can answer again (adaptive item)',
  'page.props.endAttempt.noScore':
    'A button gives no points: pressing it ends the attempt. The points are in the questions.',
  'page.props.endAttempt.after': 'After it',
  'page.props.endAttempt.afterHint':
    'The hint is shown and the student can answer again. Handing in an answer finishes the question, also a wrong one. To let students try again after a wrong answer, turn that on in Item properties.',
  'page.props.endAttempt.afterHintRetry':
    'The hint is shown and stays. After a wrong answer the student can try again (Item properties).',
  'page.props.endAttempt.afterFinish': 'The question is finished.',
  'page.props.endAttempt.afterNotAdaptive':
    'Students get only one attempt: the hint cannot be followed by a new answer.',
  'page.props.custom.title': 'Custom question (old style)',
  'page.props.custom.readOnly':
    'Deprecated in QTI 3; most players cannot show this. Use a custom question (PCI) instead.',
  'page.props.custom.xml': 'Its XML',
  'page.props.custom.source': 'Content (XML)',
  'page.props.custom.sourceHint':
    'What stands inside the element. It has to be well-formed XML; any namespace is allowed. Elements from other namespaces declare their own prefix.',
  'page.props.custom.sourceBad':
    'Line {{line}}: this is not well-formed XML, so nothing was changed.',
  'page.props.custom.sourceBadNoLine': 'This is not well-formed XML, so nothing was changed.',
  'page.props.custom.dialogTitle': 'Custom question (deprecated)',
  'page.props.custom.answerName': 'Answer variable',
  'page.props.custom.answerNameBad':
    'Use letters, digits, dots, hyphens or underscores, starting with a letter.',
  'page.props.custom.answerNameTaken': 'Another question already uses this name.',
  'page.props.custom.class': 'Class (optional)',
  'page.props.custom.insert': 'Insert',
  'page.props.custom.cancel': 'Cancel',
} as const;
