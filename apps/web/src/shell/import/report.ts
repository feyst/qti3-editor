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

const line = (m: ImportMessage): string =>
  `- ${levelLabel(m.level)}: ${m.text}${m.line === undefined ? '' : ` (${ir('line', { line: m.line })})`}`;

/** The report as text for a person: Copy report and Save report. */
export function reportAsText(entry: ImportedPackage, only?: string): string {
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
    out.push(ir('package.manifest'), ...entry.manifest.messages.map(line), '');
  }
  for (const path of paths) {
    const report = entry.reports[path];
    if (!report || report.messages.length === 0) continue;
    out.push(path, ...report.messages.map(line), '');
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

export type ReportExtension = 'txt' | 'json';

/** What "Save report…" asks the platform to write: the text for the extension the author picks. */
export interface SaveRequest {
  readonly suggestedName: string;
  readonly filters: readonly { name: string; extensions: readonly string[] }[];
  readonly text: (extension: string) => string;
}

export type ReportSaveOutcome =
  | { readonly kind: 'saved'; readonly location: string }
  | { readonly kind: 'downloaded'; readonly fileName: string }
  | { readonly kind: 'cancelled' };

const MIME: Record<string, string> = {
  txt: 'text/plain;charset=utf-8',
  json: 'application/json;charset=utf-8',
};

export function downloadText(name: string, text: string): void {
  const ext = name.slice(name.lastIndexOf('.') + 1);
  const url = URL.createObjectURL(
    new Blob([text], { type: MIME[ext] ?? 'text/plain;charset=utf-8' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 0);
}

interface PickerWindow {
  showSaveFilePicker?: (options: {
    suggestedName: string;
    types: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<{
    name: string;
    createWritable: () => Promise<{
      write: (data: string) => Promise<void>;
      close: () => Promise<void>;
    }>;
  }>;
}

/**
 * The browser's save dialog with .txt and .json (the platform layer has the native one in the desktop
 * app: `Platform.files.saveText`); a browser without a save dialog downloads the text file.
 */
export async function saveInBrowser(request: SaveRequest): Promise<ReportSaveOutcome> {
  const picker = (window as unknown as PickerWindow).showSaveFilePicker;
  if (!picker) {
    downloadText(`${request.suggestedName}.txt`, request.text('txt'));
    return { kind: 'downloaded', fileName: `${request.suggestedName}.txt` };
  }
  try {
    const handle = await picker.call(window, {
      suggestedName: `${request.suggestedName}.txt`,
      types: request.filters.map((f) => ({
        description: f.name,
        accept: {
          [MIME[f.extensions[0] ?? 'txt'] ?? 'text/plain']: f.extensions.map((e) => `.${e}`),
        },
      })),
    });
    const extension = handle.name.slice(handle.name.lastIndexOf('.') + 1).toLowerCase();
    const writable = await handle.createWritable();
    await writable.write(request.text(extension));
    await writable.close();
    return { kind: 'saved', location: handle.name };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return { kind: 'cancelled' };
    throw error;
  }
}
