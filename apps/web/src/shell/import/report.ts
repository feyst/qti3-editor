import { plainText } from '@qti3-editor/qti-import';
import type { ImportLevel, ImportMessage, ImportReport } from '@qti3-editor/qti-import';
import type { ImportedPackage } from './state';
import { ir } from './texts';

/** "Changed" is what was converted with a rule; the rest needs a look (ADR 0063, section 5). */
export interface Counts {
  readonly changed: number;
  readonly attention: number;
}

export const countsOf = (report: ImportReport): Counts => ({
  changed: report.counts.info,
  attention: report.counts.warning + report.counts.error,
});

export const sumCounts = (list: readonly Counts[]): Counts => ({
  changed: list.reduce((n, c) => n + c.changed, 0),
  attention: list.reduce((n, c) => n + c.attention, 0),
});

/** "3 things were changed, 1 needs your attention." */
export function summaryOf(counts: Counts): string {
  if (counts.changed === 0 && counts.attention === 0) return ir('bar.nothing');
  const parts = [
    ...(counts.changed > 0 ? [ir('bar.changed', { count: counts.changed })] : []),
    ...(counts.attention > 0 ? [ir('bar.attention', { count: counts.attention })] : []),
  ];
  return `${parts.join(', ')}.`;
}

export const levelLabel = (level: ImportLevel): string => ir(`level.${level}`);

/** The sentence of a teacher, without QTI names (woordenlijst rule 3). */
export const plainOf = (m: ImportMessage): string => m.plain ?? plainText(m);

/** The sentence, with the precise one after it when View > Show QTI names is on. */
export const sentenceOf = (m: ImportMessage, names: boolean): string =>
  names && m.text !== plainOf(m) ? `${plainOf(m)} (${m.text})` : plainOf(m);

const line = (m: ImportMessage, names: boolean): string =>
  `- ${levelLabel(m.level)}: ${sentenceOf(m, names)}${m.line === undefined ? '' : ` (${ir('line', { line: m.line })})`}`;

/** The report as text for a person: Copy report and Save report. */
export function reportAsText(entry: ImportedPackage, only?: string, names = false): string {
  const paths = only === undefined ? Object.keys(entry.reports) : [only];
  const out: string[] = [
    `${entry.source}: ${entry.version === null ? ir('bar.titleAny') : ir('bar.title', { version: entry.version })}`,
  ];
  const all: Counts[] = paths.flatMap((p) => {
    const r = entry.reports[p];
    return r ? [countsOf(r)] : [];
  });
  if (only === undefined && entry.manifest) all.push(countsOf(entry.manifest));
  out.push(summaryOf(sumCounts(all)), '');
  if (only === undefined && entry.manifest && entry.manifest.messages.length > 0) {
    out.push(ir('package.manifest'), ...entry.manifest.messages.map((m) => line(m, names)), '');
  }
  for (const path of paths) {
    const report = entry.reports[path];
    if (!report || report.messages.length === 0) continue;
    out.push(path, ...report.messages.map((m) => line(m, names)), '');
  }
  if (only === undefined && entry.omitted.length > 0)
    out.push(ir('package.left'), ...entry.omitted.map((id) => `- ${id}`), '');
  return `${out.join('\n').trimEnd()}\n`;
}

/** The report as data (ADR 0063, section 5): what an organisation can read to see what comes over. */
export function reportAsJson(entry: ImportedPackage, only?: string): string {
  const paths = only === undefined ? Object.keys(entry.reports) : [only];
  const documents = Object.fromEntries(
    paths.flatMap((path) => {
      const r = entry.reports[path];
      return r ? [[path, { counts: r.counts, draft: r.draft, messages: r.messages }] as const] : [];
    }),
  );
  return `${JSON.stringify(
    {
      source: entry.source,
      version: entry.version,
      kind: entry.kind,
      ...(only === undefined && entry.manifest
        ? { manifest: { counts: entry.manifest.counts, messages: entry.manifest.messages } }
        : {}),
      documents,
      ...(only === undefined ? { omitted: entry.omitted, drafts: entry.drafts } : {}),
    },
    null,
    2,
  )}\n`;
}
