/**
 * English source texts of the Accessibility check, alt text and ARIA (ADR 0043; part of the
 * `editor` namespace). `{{object}}` is the name of the thing the button works on, so every button
 * has an accessible name that says what it will change.
 */
export const A11Y_CHECK_EDITOR_TEXTS: Record<string, string> = {
  // Shift+F10 on a picture
  'editor.a11y.menu.editAlt': 'Edit description…',
  'editor.a11y.menu.decorative': 'Mark as decorative',
  'editor.a11y.menu.longDescription': 'Long description…',
  'editor.a11y.announce.decorative': 'Marked as decorative. Screen readers skip the picture.',
  'editor.a11y.announce.needsDescription': 'The picture needs a description again.',
  // the check
  'editor.a11y.check.formulaNoVoice':
    'The equation is read the way the player reads MathML. Say how it should sound, or let it be skipped.',
};
