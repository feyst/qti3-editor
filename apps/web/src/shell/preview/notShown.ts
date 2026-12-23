import type { NotShownForView } from '@qti3-editor/preview-citolab';
import { pt, type TryTextKey } from './texts';

const VIEW_NAMES = new Set([
  'author',
  'candidate',
  'proctor',
  'scorer',
  'testConstructor',
  'tutor',
]);

/** Why the student does not see this block, in a sentence. */
export function notShownLine(block: NotShownForView): string {
  const what = block.text === '' ? pt('happened.blockNoText') : `“${block.text}”`;
  if (block.views.length === 0) return pt('happened.notShownNobody', { what });
  const views = block.views
    .map((v) => (VIEW_NAMES.has(v) ? pt(`happened.view.${v}` as TryTextKey) : v))
    .join(', ');
  return pt('happened.notShown', { what, views });
}
