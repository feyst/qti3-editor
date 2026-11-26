import type { XmlDocument, XmlElement } from '../xml/nodes';
import type { ModelPath, PathStep } from './types';

/** `/qti-assessment-item[1]/qti-item-body[1]/qti-choice-interaction[2]@max-choices` (1-based). */
export function pathToString(path: ModelPath): string {
  const steps = path.steps.map((s) => `/${s.name}[${String(s.index + 1)}]`).join('');
  return path.attribute === undefined ? steps : `${steps}@${path.attribute}`;
}

/** Parses the text form made by {@link pathToString}. Returns `undefined` for anything else. */
export function parsePath(text: string): ModelPath | undefined {
  const at = text.indexOf('@');
  const stepsText = at === -1 ? text : text.slice(0, at);
  const steps: PathStep[] = [];
  const re = /\/([^/[@]+)\[(\d+)\]/y;
  let pos = 0;
  while (pos < stepsText.length) {
    re.lastIndex = pos;
    const m = re.exec(stepsText);
    if (!m) return undefined;
    steps.push({ name: m[1] ?? '', index: Number(m[2]) - 1 });
    pos = re.lastIndex;
  }
  if (steps.length === 0) return undefined;
  return at === -1 ? { steps } : { steps, attribute: text.slice(at + 1) };
}

function qualified(el: XmlElement): string {
  return el.prefix ? `${el.prefix}:${el.name}` : el.name;
}

/** Finds the element a path points at, or `undefined` when the tree changed under it. */
export function resolvePath(doc: XmlDocument, path: ModelPath): XmlElement | undefined {
  const [first, ...rest] = path.steps;
  if (!first || qualified(doc.root) !== first.name || first.index !== 0) return undefined;
  let cur: XmlElement = doc.root;
  for (const step of rest) {
    let seen = 0;
    let next: XmlElement | undefined;
    for (const c of cur.children) {
      if (c.kind !== 'element' || qualified(c) !== step.name) continue;
      if (seen === step.index) {
        next = c;
        break;
      }
      seen++;
    }
    if (!next) return undefined;
    cur = next;
  }
  return cur;
}

/** Builds the path of every element below `root` in one pass. */
export function buildPaths(root: XmlElement): Map<XmlElement, readonly PathStep[]> {
  const paths = new Map<XmlElement, readonly PathStep[]>();
  const visit = (el: XmlElement, steps: readonly PathStep[]): void => {
    paths.set(el, steps);
    const counts = new Map<string, number>();
    for (const c of el.children) {
      if (c.kind !== 'element') continue;
      const name = qualified(c);
      const index = counts.get(name) ?? 0;
      counts.set(name, index + 1);
      visit(c, [...steps, { name, index }]);
    }
  };
  visit(root, [{ name: qualified(root), index: 0 }]);
  return paths;
}
