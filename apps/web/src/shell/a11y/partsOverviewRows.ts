import { A11Y_RULES } from '@qti3-editor/editor';
import type { AttentionList } from '../package/attention';
import type { Line, PackageIndex } from '../package/lines';

/**
 * The accessibility overview of a test or a package (properties-opbouw section 4): the parts that
 * have an Accessibility tab of their own, questions and shared texts, and how many accessibility
 * problems each has. The problems are the ones of "Accessibility problems" (`A11Y_RULES`) as the
 * package check finds them; nothing here decides what is a problem.
 */

export interface PartRow {
  readonly path: string;
  readonly title: string;
  readonly kind: 'item' | 'stimulus' | 'test' | 'section';
  readonly folder: string;
  readonly draft: boolean;
  readonly problems: number;
}

/** The accessibility problems per file path. */
export function accessibilityCounts(list: AttentionList): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const group of list.groups) {
    if (group.path === null) continue;
    const n = group.entries.filter((e) => A11Y_RULES.has(e.rule)).length;
    if (n > 0) counts.set(group.path, (counts.get(group.path) ?? 0) + n);
  }
  return counts;
}

const isPart = (line: Line | undefined): line is Line & { kind: 'item' | 'stimulus' } =>
  line?.kind === 'item' || line?.kind === 'stimulus';
const isTestFile = (line: Line | undefined): line is Line & { kind: 'test' | 'section' } =>
  line?.kind === 'test' || line?.kind === 'section';

/**
 * The questions and shared texts a document reaches: a test through its sections and questions, a
 * question through its shared text. `scope` `null` is every part of the package. In the order of
 * the packing list.
 */
export function partsOf(index: PackageIndex, list: AttentionList, scope: string | null): PartRow[] {
  const counts = accessibilityCounts(list);
  const wanted = new Set<string>();
  if (scope === null) {
    for (const line of index.lines) if (isPart(line) || isTestFile(line)) wanted.add(line.path);
  } else {
    wanted.add(scope);
    const queue = [scope];
    const seen = new Set<string>(queue);
    for (let at = queue.shift(); at !== undefined; at = queue.shift()) {
      for (const use of index.byPath.get(at)?.uses ?? []) {
        if (seen.has(use)) continue;
        seen.add(use);
        const line = index.byPath.get(use);
        if (isPart(line) || isTestFile(line)) wanted.add(use);
        if (line && (isPart(line) || isTestFile(line))) queue.push(use);
      }
    }
  }
  // A test or a section file is a row only when it has a problem of its own (its AUTH rules).
  const rows = (line: Line): line is Line & { kind: 'item' | 'stimulus' | 'test' | 'section' } =>
    isPart(line) || (isTestFile(line) && (counts.get(line.path) ?? 0) > 0);
  return index.lines.filter(rows).flatMap((line) =>
    wanted.has(line.path)
      ? [
          {
            path: line.path,
            title: line.title,
            kind: line.kind,
            folder: line.folder,
            draft: line.draft,
            problems: counts.get(line.path) ?? 0,
          },
        ]
      : [],
  );
}
