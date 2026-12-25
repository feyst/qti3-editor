import { plainParts, plainText, type PlainKey } from '@qti3-editor/qti-import';
import type { ImportLevel, ImportMessage, ImportReport } from '@qti3-editor/qti-import';
import { i18n } from '../../i18n';
import { editorT } from '../editorTexts';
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

/** "3 things were changed, 1 to check." */
export function summaryOf(counts: Counts): string {
  if (counts.changed === 0 && counts.attention === 0) return ir('bar.nothing');
  const parts = [
    ...(counts.changed > 0 ? [ir('bar.changed', { count: counts.changed })] : []),
    ...(counts.attention > 0 ? [ir('report.check', { count: counts.attention })] : []),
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
export function barSummary(
  changed: number,
  open: OpenCounts | null,
  /** What only the check of the whole package sees about this document (H2). */
  elsewhere: OpenCounts = { errors: 0, warnings: 0 },
  /** What the converter asks the author to check: no problem of the package, so never counted as open. */
  check = 0,
): string {
  // `null`: not counted yet. The bar says what was changed and nothing about what is left.
  if (open === null) return changed > 0 ? `${ir('bar.changed', { count: changed })}.` : '';
  const total = open.errors + open.warnings;
  const more = elsewhere.errors + elsewhere.warnings;
  const parts = [
    ...(changed > 0 ? [ir('bar.changed', { count: changed })] : []),
    ...(total > 0
      ? [ir('bar.open', { count: total, what: kinds(open) })]
      : more > 0
        ? []
        : check > 0
          ? [ir('bar.check', { count: check })]
          : [ir(changed > 0 ? 'bar.doneAfter' : 'bar.done')]),
  ];
  const joined = parts.join(', ');
  const full = joined === '' || joined.endsWith('.') ? joined : `${joined}.`;
  // It follows "Converted from QTI 2.2.", and in some languages it does not start with the number.
  const text = full.charAt(0).toLocaleUpperCase(i18n.language) + full.slice(1);
  if (more === 0) return text;
  const rest = ir('bar.elsewhere', { count: more, what: kinds(elsewhere) });
  return text === '' ? rest : `${text} ${rest}`;
}

export const toCheck = (report: ImportReport | null | undefined): number =>
  report?.messages.filter((m) => m.level === 'warning').length ?? 0;

export const levelLabel = (level: ImportLevel): string => ir(`level.${level}`);

const word = (key: PlainKey | undefined): string =>
  key === undefined ? '' : editorT(`importPlain.${key}`);
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The sentence of a teacher, without QTI names (woordenlijst rule 3), in the language of the UI. A
 * message that brings a sentence of its own keeps it.
 */
export function plainOf(m: ImportMessage): string {
  if (m.plain !== undefined && m.plain !== plainText(m)) return m.plain;
  const parts = plainParts(m);
  if (parts === undefined) return m.text;
  const what = word(parts.what);
  const place = word(parts.place);
  return editorT(`importPlain.${parts.key}`, {
    what,
    What: cap(what),
    place,
    Place: cap(place),
  });
}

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
  // A change that was made in several documents is said once, with how many (H6).
  const shared = new Map<string, { group: MessageGroup; documents: number }>();
  const keyOf = (m: ImportMessage): string => `${m.code}\u0000${sentenceOf(m, names)}`;
  for (const path of only === undefined ? paths : []) {
    for (const g of groupMessages(entry.reports[path]?.messages ?? [])) {
      if (g.message.level !== 'info') continue;
      const seen = shared.get(keyOf(g.message));
      if (seen) seen.documents += 1;
      else shared.set(keyOf(g.message), { group: g, documents: 1 });
    }
  }
  const several = [...shared.values()].filter((x) => x.documents > 1);
  if (several.length > 0)
    out.push(
      ...several.map(
        ({ group, documents }) =>
          `- ${levelLabel('info')}: ${sentenceOf(group.message, names)} (${ir('group.documents', { count: documents })})`,
      ),
      '',
    );
  const saidOnce = (m: ImportMessage): boolean =>
    m.level === 'info' && (shared.get(keyOf(m))?.documents ?? 0) > 1;
  for (const path of paths) {
    const own = (entry.reports[path]?.messages ?? []).filter((m) => !saidOnce(m));
    if (own.length === 0) continue;
    out.push(path, ...groupMessages(own).map((g) => line(g, names)), '');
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

/** The same sentence of the same severity once in Problems, with every place it stands (walkthrough point 5, H5). */
export function groupRepeated(
  problems: readonly Problem[],
  /** `place`: only rows that also name the same place are one. */
  apart?: 'place',
): { problem: Problem; all: readonly Problem[] }[] {
  const groups = new Map<string, { problem: Problem; all: Problem[] }>();
  for (const problem of problems) {
    const key = `${problem.severity}\u0000${String(problem.todo === true)}\u0000${problem.message}\u0000${apart ? problem.place : ''}`;
    const group = groups.get(key);
    if (group) group.all.push(problem);
    else groups.set(key, { problem, all: [problem] });
  }
  return [...groups.values()];
}

/** The list of items of a package report: what stops Export first, then what to check, each by name (H6). */
export function orderItemLines<
  T extends { readonly name: string; readonly errors: number; readonly warnings: number },
>(lines: readonly T[]): T[] {
  const rank = (l: T): number => (l.errors > 0 ? 0 : l.warnings > 0 ? 1 : 2);
  return [...lines].sort(
    (a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, undefined, { numeric: true }),
  );
}

/** Path to name; items with the same title get their file, or the whole path when the files are equal too (H6). */
export function itemLabels(
  items: ReadonlyArray<readonly [path: string, title: string]>,
): Map<string, string> {
  const fileName = (path: string): string => path.slice(path.lastIndexOf('/') + 1);
  const count = (keys: readonly string[]) => {
    const n = new Map<string, number>();
    for (const k of keys) n.set(k, (n.get(k) ?? 0) + 1);
    return n;
  };
  const titles = count(items.map(([, title]) => title));
  const files = count(items.map(([path, title]) => `${title}\u0000${fileName(path)}`));
  return new Map(
    items.map(([path, title]) => {
      if ((titles.get(title) ?? 0) < 2) return [path, title];
      const file = fileName(path);
      const which = (files.get(`${title}\u0000${file}`) ?? 0) < 2 ? file : path;
      return [path, `${title} (${which})`];
    }),
  );
}
