/** UI texts of the SSML elements in the text (ADR 0014 nr. 7, ADR 0043). */
export const SSML_TEXTS = {
  'editor.ssml.menu.toData': 'Write as data-ssml',
  'editor.ssml.menu.unwrap': 'Remove the SSML markup, keep the words',
  'editor.ssml.reason.cannot': 'data-ssml cannot say all of this element. It stays as it is.',
  'editor.ssml.reason.noWord': 'There is no word before it to carry the pause.',
  'editor.ssml.reason.hasBreak': 'The word before it already has a pause. It stays as it is.',
  'editor.ssml.done.toDataBreak': 'The pause after “{{words}}” is written as data-ssml.',
  'editor.ssml.done.toData': '“{{words}}” is written as data-ssml.',
  'editor.ssml.done.unwrap': 'The SSML markup around “{{words}}” is removed.',
  'editor.ssml.object': 'Spoken as marked: {{name}}, “{{words}}”',
  'editor.ssml.objectEmpty': 'Spoken as marked: {{name}}',
} as const;
