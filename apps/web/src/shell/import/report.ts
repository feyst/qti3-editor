import { plainText } from '@qti3-editor/qti-import';
import type { ImportLevel, ImportMessage, ImportReport } from '@qti3-editor/qti-import';
import { i18n } from '../../i18n';
import type { Problem } from '../problems';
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

/** What is open now: errors and warnings, counted as the status bar counts them. */
export interface OpenCounts {
  readonly errors: number;
  readonly warnings: number;
}

const kinds = (what: OpenCounts): string => {
  const parts = [
    ...(what.errors > 0 ? [i18n.t('status.errors', { count: what.errors })] : []),
    ...(what.warnings > 0 ? [i18n.t('status.warnings', { count: what.warnings })] : []),
  ];
  return parts.length === 2
    ? ir('bar.and', { first: parts[0] ?? '', second: parts[1] ?? '' })
    : (parts[0] ?? '');
};

/**
 * The bar's own sentence: "1 thing was changed, 3 errors and 6 warnings need your attention." The open
 * part is the count of the status bar (one number everywhere); once it is 0 the bar says so.
 */
export function barSummary(changed: number, open: OpenCounts | null): string {
  // `null`: not counted yet. The bar says what was changed and nothing about what is left.
  if (open === null) return changed > 0 ? `${ir('bar.changed', { count: changed })}.` : '';
  const total = open.errors + open.warnings;
  const parts = [
    ...(changed > 0 ? [ir('bar.changed', { count: changed })] : []),
    total > 0
      ? ir('bar.open', { count: total, what: kinds(open) })
      : ir(changed > 0 ? 'bar.doneAfter' : 'bar.done'),
  ];
  const text = parts.join(', ');
  return text.endsWith('.') ? text : `${text}.`;
}

export const levelLabel = (level: ImportLevel): string => ir(`level.${level}`);

/** The sentence of a teacher, without QTI names (woordenlijst rule 3). */
export const plainOf = (m: ImportMessage): string => m.plain ?? plainText(m);

/** The sentence, with the precise one after it when View > Show QTI names is on. */
export const sentenceOf = (m: ImportMessage, names: boolean): string =>
  names && m.text !== plainOf(m) ? `${plainOf(m)} (${m.text})` : plainOf(m);

/** The same message more than once in one item: shown as one line with a count (walkthrough point 5). */
export interface MessageGroup {
  /** The first message of the group. */
  readonly message: ImportMessage;
  readonly count: number;
  /** The source lines of every message in the group, in order, where known. */
  readonly lines: readonly number[];
}

/** Groups messages with the same level, code and sentence of a teacher; the order of first appearance is kept. */
export function groupMessages(messages: readonly ImportMessage[]): MessageGroup[] {
  const groups = new Map<string, { message: ImportMessage; count: number; lines: number[] }>();
  for (const m of messages) {
    const key = `${m.level}\u0000${m.code}\u0000${plainOf(m)}`;
    const group = groups.get(key);
    if (group) {
      group.count += 1;
      if (m.line !== undefined) group.lines.push(m.line);
    } else groups.set(key, { message: m, count: 1, lines: m.line === undefined ? [] : [m.line] });
  }
  return [...groups.values()];
}

const SHOWN_LINES = 5;

/** "25 times, lines 12, 15, 18, 21, 24 and 20 more", "line 12" for a single one, "" for none. */
export function whereOf(group: MessageGroup): string {
  const { count, lines } = group;
  const list = lines.slice(0, SHOWN_LINES).join(', ');
  const where =
    lines.length === 0
      ? ''
      : lines.length === 1 && count === 1
        ? ir('line', { line: lines[0] ?? 0 })
        : lines.length > SHOWN_LINES
          ? ir('group.linesMore', { lines: list, more: lines.length - SHOWN_LINES })
          : ir('group.lines', { lines: list });
  if (count === 1) return where;
  const times = ir('group.count', { count });
  return where === '' ? times : `${times}, ${where}`;
}

const line = (g: MessageGroup, names: boolean): string => {
  const where = whereOf(g);
  return `- ${levelLabel(g.message.level)}: ${sentenceOf(g.message, names)}${where === '' ? '' : ` (${where})`}`;
};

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
    out.push(
      ir('package.manifest'),
      ...groupMessages(entry.manifest.messages).map((g) => line(g, names)),
      '',
    );
  }
  for (const path of paths) {
    const report = entry.reports[path];
    if (!report || report.messages.length === 0) continue;
    out.push(path, ...groupMessages(report.messages).map((g) => line(g, names)), '');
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

/** The same sentence of the same severity once in Problems, with how many there are (walkthrough point 5). */
export function groupImported(problems: readonly Problem[]): { problem: Problem; count: number }[] {
  const groups = new Map<string, { problem: Problem; count: number }>();
  for (const problem of problems) {
    const key = `${problem.severity}\u0000${problem.message}`;
    const group = groups.get(key);
    if (group) group.count += 1;
    else groups.set(key, { problem, count: 1 });
  }
  return [...groups.values()];
}
