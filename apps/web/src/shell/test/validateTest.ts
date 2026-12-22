import { validation, type XmlDocument } from '@qti3-editor/qti-model';
import { problemsOf, type Problem } from '../problems';

/**
 * The problems of a test document as the shell lists them (the validation layer's problems of the
 * test file, in the order of the margin): the one source of the notes under the outline
 * (`TestNotes`, with solutions as buttons) and of the Problems panel of the test page.
 */
export function validateTest(doc: XmlDocument, draft = false): Problem[] {
  return problemsOf(validation.validate(doc, draft ? { draft: true } : {}));
}
