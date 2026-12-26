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
 * A step of the path above the selection ("Table › Row 2 › Cell 3 › Paragraph"): the kind, and for a
 * row, a cell or a list item its number, counted as the teacher counts (from 1, in reading order).
 * `ancestors` are the nodes from the document down to this one; `index` its place in its parent.
 */
export function pathName(ancestors: readonly PMNode[], index: number): string {
  const node = ancestors[ancestors.length - 1];
  if (!node) return '';
  const type = node.type.name;
  if (type === 'table_cell') return editorT('props.kind.cell', { n: index + 1 });
  if (type === 'table_header') return editorT('props.kind.headerCell', { n: index + 1 });
  if (type === 'list_item') return editorT('props.kind.listItem', { n: index + 1 });
  if (type === 'table_row') {
    const table = [...ancestors].reverse().find((a) => a.type.name === 'table');
    let n = 0;
    let found = 0;
    table?.descendants((d) => {
      if (d.type.name === 'table_row') {
        n += 1;
        if (d === node) found = n;
      }
      return d.type.name !== 'table_row';
    });
    return editorT('props.kind.row', { n: found || index + 1 });
  }
  return kindName(node);
}

/**
 * The name of the kind of what is selected: the name the frame on the sheet and the Insert menu
 * give it (woordenlijst W2), never "Block" or "Question" for everything.
 */
export function kindName(node: PMNode): string {
  const type = node.type.name;
  if (type === GAP_MATCH) return editorT('scoringView.kind.gap-match');
  if (type === HOTTEXT) return editorT('scoringView.kind.hottext');
  // Selected cells: the number of a cell is in the path, the heading names the kind.
  if (type === 'table_cell' || type === 'table_header') return editorT('page.props.table.cell');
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
    table_head: 'tableHead',
    table_body: 'tableBody',
    table_foot: 'tableFoot',
    table_caption: 'caption',
    figure: 'figure',
    figcaption: 'caption',
    section_block: 'section',
    details: 'details',
    summary: 'summary',
    qti_prompt: 'prompt',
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
