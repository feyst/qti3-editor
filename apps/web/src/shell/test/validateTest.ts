import { validation, type XmlDocument } from '@qti3-editor/qti-model';
import { problemsOf, type Problem } from '../problems';
import { editorT } from '../editorTexts';
import { quoted } from '@qti3-editor/editor';

/**
 * The problems of a test document as the shell lists them (the validation layer's problems of the
 * test file, in the order of the margin): the one source of the notes under the outline
 * (`TestNotes`, with solutions as buttons) and of the Problems panel of the test page.
 */
export function validateTest(doc: XmlDocument, draft = true): Problem[] {
  return problemsOf(validation.validate(doc, draft ? { draft: true } : {})).map((p) => {
    // "in section" alone does not say which one: name it by its title (walkthrough 23 Dec, H2)
    const at = p.source ? validation.resolvePath(doc, p.source.location) : undefined;
    const title = at?.attributes['title']?.trim();
    return title ? { ...p, place: `${p.place} ${quoted(editorT, title)}` } : p;
  });
}
