import type { RecoverySummary } from '@qti3-editor/platform';

type Group = [RecoverySummary, ...RecoverySummary[]];

/**
 * Start offers the never-saved documents of one window together: the author saw them as one unsaved
 * package (ADR 0057), and one of them alone is only part of that work. Everything else is on its own.
 */
export function groupRecovered(entries: readonly RecoverySummary[]): Group[] {
  const groups = new Map<string, Group>();
  for (const entry of entries) {
    const unsaved = entry.location === null && entry.lastDownloadAt === null;
    const key = unsaved && entry.session !== undefined ? `s:${entry.session}` : `i:${entry.id}`;
    const group = groups.get(key);
    if (group) group.push(entry);
    else groups.set(key, [entry]);
  }
  for (const group of groups.values())
    group.sort((a, b) => a.lastChangeAt.getTime() - b.lastChangeAt.getTime());
  return [...groups.values()];
}
