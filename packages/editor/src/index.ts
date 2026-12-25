/**
 * Editor engine: ProseMirror schema, node views and commands (ADR 0002).
 *
 * The schema is plain ProseMirror; it will be generated from the QTI model. This package must
 * not import `@citolab/*` (ADR 0003).
 */
import { Schema } from '@tiptap/pm/model';

/** Placeholder schema with only a document of paragraphs; replaced by the generated schema. */
export function createSkeletonSchema(): Schema {
  return new Schema({
    nodes: {
      doc: { content: 'paragraph+' },
      paragraph: {
        content: 'text*',
        parseDOM: [{ tag: 'p' }],
        toDOM: () => ['p', 0],
      },
      text: {},
    },
  });
}

export * from './page';
export * from './view';
export * from './scoring';
export * from './template'; // ---- 6 template (ADR 0045) ----
export * from './format/more'; // ---- ADR 0055 ----
export * from './a11y/speech';
export * from './a11y/catalogApi';
export * from './a11y/checkApi';
export * as testOutline from './test-outline'; // ---- 8 test outline (ADR 0046) ----
export * as sharedText from './shared-text'; // ---- 9 shared texts (ADR 0050) ----
// ---- ADR 0059 XML bewerken ----
// Types only: the editor itself (CodeMirror) is `@qti3-editor/editor/xml`, loaded when the XML view opens.
export type * from './xml';
