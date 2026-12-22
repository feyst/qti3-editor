/**
 * Who the preview shows the item to. Citolab's stylesheet hides every element with a `view`
 * attribute until it has the class `show`; only its `qti-item` element sets that class, from its
 * own `view` property. The preview places the item without `qti-item`, so without this step a
 * block for students stays hidden as well (walkthrough Instructions 2026-12-22, B1).
 *
 * `view` is a list of audiences (info§5.120.2, §5.160.1): an element is shown when the list holds
 * the audience of the preview. Citolab compares the whole attribute with one value, so a block
 * `view="candidate scorer"` would stay hidden there; this step reads it as a list.
 */

/** The audience a student preview runs as (info§5.120.2: `candidate`). */
export const CANDIDATE_VIEW = 'candidate';

/** An element of the item the preview does not show, because it is for another audience. */
export interface NotShownForView {
  /** The element, e.g. `qti-rubric-block`. */
  element: string;
  /** Its `use` (instructions, scoring, navigation, …); null: none. */
  use: string | null;
  /** The audiences it is for; empty: the attribute names none. */
  views: string[];
  /** The start of its text, to recognise it by. */
  text: string;
}

const EXCERPT = 60;

const excerpt = (el: Element): string => {
  const text = el.textContent.replace(/\s+/g, ' ').trim();
  return text.length > EXCERPT ? `${text.slice(0, EXCERPT - 1)}…` : text;
};

/** Shows the elements meant for `view` under `root` and returns the ones that stay hidden. */
export function applyView(root: Element, view: string = CANDIDATE_VIEW): NotShownForView[] {
  const out: NotShownForView[] = [];
  for (const el of Array.from(root.querySelectorAll('[view]'))) {
    const views = (el.getAttribute('view') ?? '').split(/\s+/).filter((v) => v !== '');
    const shown = views.includes(view);
    el.classList.toggle('show', shown);
    if (!shown)
      out.push({ element: el.localName, use: el.getAttribute('use'), views, text: excerpt(el) });
  }
  return out;
}
