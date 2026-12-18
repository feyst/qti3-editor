import { isObjectElement } from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import { editorT } from '../editorTexts';

/** `qti-match-interaction` becomes `match`, `qti-position-object-stage` `position-object`. */
export function interactionId(element: string): string {
  return element.replace(/^qti-/, '').replace(/-(interaction|stage)$/, '');
}

const GAP_MATCH = 'gap_match_interaction';
const HOTTEXT = 'hottext_interaction';

/**
 * The name of the kind of what is selected: the name the frame on the sheet and the Insert menu
 * give it (woordenlijst W2), never "Block" or "Question" for everything.
 */
export function kindName(node: PMNode): string {
  const type = node.type.name;
  if (type === GAP_MATCH) return editorT('scoringView.kind.gap-match');
  if (type === HOTTEXT) return editorT('scoringView.kind.hottext');
  if (type === 'interaction' || type === 'interaction_inline') {
    const xml = node.attrs['xml'] as XmlElement | null | undefined;
    if (!xml) return editorT('scoringView.kind.other');
    const key = `scoringView.kind.${interactionId(xml.name)}`;
    const name = editorT(key);
    return name === key ? editorT('scoringView.kind.other') : name;
  }
  if (type === 'opaque_inline') {
    const el = node.attrs['xml'] as XmlElement | undefined;
    return isObjectElement(el) ? editorT('props.kind.object') : editorT('props.kind.other');
  }
  const map: Record<string, string> = {
    paragraph: 'paragraph',
    heading: 'heading',
    bullet_list: 'bulletList',
    ordered_list: 'orderedList',
    table: 'table',
    blockquote: 'quote',
    code_block: 'code',
    image: 'picture',
    feedback_block: 'feedback',
    feedback_inline: 'feedback',
    rubric_block: 'instructions',
    template_block: 'template',
    template_inline: 'template',
    printed_variable: 'drawnValue',
    xinclude_block: 'include',
    xinclude_inline: 'include',
    media: 'media',
    ruby: 'ruby',
    math: 'formula',
  };
  return editorT(`props.kind.${map[type] ?? 'other'}`);
}
