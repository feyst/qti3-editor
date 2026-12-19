import {
  cp,
  parseItem,
  parseXml,
  QtiParseError,
  serializeItem,
  type ItemDocument,
} from '@qti3-editor/qti-model';
import {
  CALCULATOR_KINDS,
  defaultDescription,
  defaultProtractor,
  defaultRule,
  readMaterials,
  writeMaterials,
  type CalculatorKind,
  type MaterialsData,
  type ProtractorData,
  type RuleData,
} from '../a11y/companion';

/**
 * The package sheet (ADR 0050, from variant D "The sharing sheet"): the items of a package as rows,
 * the shared texts (`qti-assessment-stimulus`, info§4.3) and the companion materials (info§5.33,
 * `qti-companion-materials-info`) as columns. A stimulus cell says whether the item shows that text
 * (`qti-assessment-stimulus-ref`, info§7.6); a material cell says what the item gives along. QTI
 * keeps materials per item (ADR 0015 point 3); the sheet puts them side by side so that a
 * difference shows ("differs", a count per value in the foot).
 *
 * Pure functions on a `QtiPackage`; edits change it in place, as the `cp` edits do, and return the
 * paths of the documents that changed.
 */

export type MaterialColumn = 'calculator' | 'rule' | 'protractor' | 'other';
export const MATERIAL_COLUMNS: readonly MaterialColumn[] = [
  'calculator',
  'rule',
  'protractor',
  'other',
];

export type SheetColumn =
  | {
      readonly kind: 'stimulus';
      readonly key: string;
      readonly path: string;
      readonly title: string;
      readonly missing: boolean;
    }
  | { readonly kind: 'material'; readonly key: string; readonly material: MaterialColumn };

export interface SheetRow {
  readonly path: string;
  readonly identifier: string;
  readonly title: string;
  /** Per column key: the value of the cell (`''` empty; a stimulus cell is `'yes'` or `''`). */
  readonly cells: Readonly<Record<string, string>>;
}

export interface SheetFoot {
  /** Value → how many rows have it, most first (empty values not counted). */
  readonly counts: readonly { value: string; count: number }[];
  /** The value most rows have, counting empty cells too; `null` when there is no single one. */
  readonly most: string | null;
  /** How many rows have a value. */
  readonly filled: number;
}

export interface Sheet {
  readonly rows: readonly SheetRow[];
  readonly columns: readonly SheetColumn[];
  readonly feet: Readonly<Record<string, SheetFoot>>;
}

/** The manifest is not among `pkg.files`; the sheet writes it when the dependencies change. */
export const MANIFEST = 'imsmanifest.xml';
const ITEM_ROOT = 'qti-assessment-item';
const STIMULUS_ROOT = 'qti-assessment-stimulus';
const text = (pkg: cp.QtiPackage, path: string): string | null => {
  const bytes = pkg.files.get(path);
  return bytes ? cp.bytesToText(bytes) : null;
};

function rootOf(pkg: cp.QtiPackage, path: string) {
  const t = text(pkg, path);
  if (t === null || !path.endsWith('.xml')) return null;
  try {
    return parseXml(t).root;
  } catch {
    return null;
  }
}

/** The item at a path, parsed, or null when it is not one. */
export function itemAt(pkg: cp.QtiPackage, path: string): ItemDocument | null {
  const t = text(pkg, path);
  if (t === null || rootOf(pkg, path)?.name !== ITEM_ROOT) return null;
  try {
    return parseItem(t);
  } catch {
    return null;
  }
}

/** The value of a material cell: what the item gives along of that kind, in one word or a few. */
export function materialValue(data: MaterialsData, column: MaterialColumn): string {
  switch (column) {
    case 'calculator':
      return data.calculators.map((c) => c.kind).join(' + ');
    case 'rule':
      return data.rules.map((r) => r.system).join(' + ');
    case 'protractor':
      return data.protractors.map((p) => p.system).join(' + ');
    case 'other':
      return [...data.physical, ...data.digital.map((d) => d.label || d.href)].join(' + ');
  }
}

/** The stimulus paths an item shows (its `qti-assessment-stimulus-ref`s, resolved). */
function stimulusRefs(item: ItemDocument, path: string): string[] {
  const out: string[] = [];
  const visit = (el: typeof item.root) => {
    for (const c of el.children) {
      if (c.kind !== 'element') continue;
      if (c.name === 'qti-assessment-stimulus-ref') {
        const href = c.attributes['href'];
        const resolved = href === undefined ? undefined : cp.resolvePackagePath(path, href);
        if (resolved && !out.includes(resolved)) out.push(resolved);
      }
    }
  };
  visit(item.root);
  return out;
}

function foot(rows: readonly SheetRow[], key: string): SheetFoot {
  const all = new Map<string, number>();
  for (const r of rows) all.set(r.cells[key] ?? '', (all.get(r.cells[key] ?? '') ?? 0) + 1);
  const sorted = [...all].sort((a, b) => b[1] - a[1]);
  const top = sorted[0];
  const second = sorted[1];
  const most = top && (!second || second[1] < top[1]) ? top[0] : null;
  const counts = sorted.filter(([v]) => v !== '').map(([value, count]) => ({ value, count }));
  return { counts, most, filled: counts.reduce((n, c) => n + c.count, 0) };
}

/** The sheet of a package: its items in package order, its stimuli, then the materials. */
export function readSheet(pkg: cp.QtiPackage): Sheet {
  const stimuli: SheetColumn[] = [];
  const items: { path: string; item: ItemDocument }[] = [];
  for (const path of pkg.files.keys()) {
    const root = rootOf(pkg, path);
    if (root?.name === STIMULUS_ROOT)
      stimuli.push({
        kind: 'stimulus',
        key: `stimulus:${path}`,
        path,
        title: root.attributes['title'] ?? path,
        missing: false,
      });
    if (root?.name === ITEM_ROOT) {
      const item = itemAt(pkg, path);
      if (item) items.push({ path, item });
    }
  }
  // A reference to a stimulus that is not in the package (STIM-01): a column of its own.
  for (const { path, item } of items)
    for (const ref of stimulusRefs(item, path))
      if (!stimuli.some((s) => s.kind === 'stimulus' && s.path === ref))
        stimuli.push({
          kind: 'stimulus',
          key: `stimulus:${ref}`,
          path: ref,
          title: ref,
          missing: true,
        });
  const columns: SheetColumn[] = [
    ...stimuli,
    ...MATERIAL_COLUMNS.map((m): SheetColumn => ({
      kind: 'material',
      key: `material:${m}`,
      material: m,
    })),
  ];
  const rows: SheetRow[] = items.map(({ path, item }) => {
    const refs = stimulusRefs(item, path);
    const data = readMaterials(item);
    const cells: Record<string, string> = {};
    for (const c of columns)
      cells[c.key] =
        c.kind === 'stimulus'
          ? refs.includes(c.path)
            ? 'yes'
            : ''
          : materialValue(data, c.material);
    return {
      path,
      identifier: item.root.attributes['identifier'] ?? '',
      title: item.root.attributes['title'] ?? path,
      cells,
    };
  });
  const feet: Record<string, SheetFoot> = {};
  for (const c of columns) feet[c.key] = foot(rows, c.key);
  return { rows, columns, feet };
}

/** A cell that is not what most rows have ("differs"); never when there is no single majority. */
export function differs(sheet: Sheet, row: SheetRow, key: string): boolean {
  const most = sheet.feet[key]?.most;
  return most !== null && most !== undefined && (row.cells[key] ?? '') !== most;
}

// ---- edits ---------------------------------------------------------------------------------------

export interface SheetEdit {
  /** Paths of the documents that changed. */
  readonly changed: readonly string[];
}

function writeItemAt(pkg: cp.QtiPackage, path: string, item: ItemDocument): boolean {
  const xml = serializeItem(item);
  if (xml === text(pkg, path)) return false;
  pkg.files.set(path, cp.textToBytes(xml));
  return true;
}

/** The materials of one kind set to a value; `''` removes that kind. Other kinds stay as they are. */
export function withMaterial(
  data: MaterialsData,
  column: MaterialColumn,
  value: string,
): MaterialsData {
  const next: MaterialsData = { ...data };
  if (column === 'calculator') {
    const kind = CALCULATOR_KINDS.find((k) => k === value);
    const first = data.calculators[0];
    next.calculators = kind
      ? [
          {
            ...(first ?? { info: null }),
            kind,
            // A description the editor wrote follows the kind; one of the author stays.
            description:
              !first ||
              first.description === '' ||
              first.description.toLowerCase() ===
                defaultDescription('calculator', first.kind).toLowerCase()
                ? defaultDescription('calculator', kind)
                : first.description,
          },
        ]
      : [];
  } else if (column === 'rule') {
    const first = data.rules[0];
    if (value === 'si' || value === 'us') {
      const fresh: RuleData = { ...defaultRule(), system: value };
      const base = first && first.system === value ? first : fresh;
      next.rules = [
        value === 'us' && (!first || first.system !== 'us')
          ? {
              ...base,
              minimumLength: '12',
              minor: { value: '0.0625', unit: 'Inch' },
              major: { value: '1', unit: 'Inch' },
            }
          : base,
      ];
    } else next.rules = [];
  } else if (column === 'protractor') {
    const first = data.protractors[0];
    if (value === 'si' || value === 'us') {
      const fresh: ProtractorData = { ...defaultProtractor(), system: value };
      const base = first && first.system === value ? first : fresh;
      next.protractors = [
        value === 'si' && (!first || first.system !== 'si')
          ? { ...base, minor: null, major: { value: '0.1', unit: 'Radian' } }
          : base,
      ];
    } else next.protractors = [];
  } else {
    next.physical = value.trim() ? [value.trim()] : [];
    if (!value.trim()) next.digital = [];
  }
  return next;
}

/** Sets a material column of these items to a value (`''` removes it). */
export function setMaterial(
  pkg: cp.QtiPackage,
  items: readonly string[],
  column: MaterialColumn,
  value: string,
): SheetEdit {
  const changed: string[] = [];
  for (const path of items) {
    const item = itemAt(pkg, path);
    if (!item) continue;
    const data = readMaterials(item);
    if (materialValue(data, column) === value) continue;
    if (writeItemAt(pkg, path, writeMaterials(item, withMaterial(data, column, value))))
      changed.push(path);
  }
  return { changed };
}

/**
 * Ctrl+D, "the same as above": the materials of that kind of `from` (all of them, with their
 * settings) go to the other items. Elements the editor does not know stay where they are.
 */
export function copyMaterial(
  pkg: cp.QtiPackage,
  from: string,
  to: readonly string[],
  column: MaterialColumn,
): SheetEdit {
  const source = itemAt(pkg, from);
  if (!source) return { changed: [] };
  const src = readMaterials(source);
  const changed: string[] = [];
  for (const path of to) {
    if (path === from) continue;
    const item = itemAt(pkg, path);
    if (!item) continue;
    const data = readMaterials(item);
    const next: MaterialsData = { ...data };
    const strip = <T extends { source?: unknown }>(list: readonly T[]): T[] =>
      list.map((x) => {
        const copy = { ...x };
        Reflect.deleteProperty(copy, 'source');
        return copy;
      });
    if (column === 'calculator') next.calculators = strip(src.calculators);
    else if (column === 'rule') next.rules = strip(src.rules);
    else if (column === 'protractor') next.protractors = strip(src.protractors);
    else {
      next.physical = [...src.physical];
      next.digital = strip(src.digital);
    }
    if (writeItemAt(pkg, path, writeMaterials(item, next))) changed.push(path);
  }
  return { changed };
}

/** A label for a material value as the sheet shows it ("Scientific", "Metric"). */
export function materialLabelKey(column: MaterialColumn, value: string): string | null {
  if (value === '' || column === 'other') return null;
  if (column === 'calculator')
    return CALCULATOR_KINDS.includes(value as CalculatorKind) ? `calc.${value}` : null;
  return value === 'si' || value === 'us' ? `${column}.${value}` : null;
}

/** The identifier of the item's `qti-assessment-stimulus-ref` that points at `stimulusPath`. */
function refTo(item: ItemDocument, itemPath: string, stimulusPath: string): string | undefined {
  for (const c of item.root.children) {
    if (c.kind !== 'element' || c.name !== 'qti-assessment-stimulus-ref') continue;
    const href = c.attributes['href'];
    if (href !== undefined && cp.resolvePackagePath(itemPath, href) === stimulusPath)
      return c.attributes['identifier'];
  }
  return undefined;
}

export interface LinkEdit extends SheetEdit {
  /** Messages of the package for the items that could not be linked. */
  readonly messages: readonly cp.PackageMessage[];
}

/**
 * Space on a shared-text column: link the stimulus to these items (`cp.linkSharedText`, a
 * `qti-assessment-stimulus-ref` and the dependency, info§7.6, PKG-03) or take it away again
 * (`cp.unlinkSharedText`, with its placement). The stimulus itself stays in the package. The
 * manifest is among the changed paths when the dependencies changed.
 */
export function linkStimulus(
  pkg: cp.QtiPackage,
  items: readonly string[],
  stimulusPath: string,
  on: boolean,
): LinkEdit {
  const changed: string[] = [];
  const messages: cp.PackageMessage[] = [];
  for (const path of items) {
    const item = itemAt(pkg, path);
    if (!item) continue;
    const ref = refTo(item, path, stimulusPath);
    if (on === (ref !== undefined)) continue;
    const result = on
      ? cp.linkSharedText(pkg, path, stimulusPath)
      : cp.unlinkSharedText(pkg, path, ref ?? '');
    if (result.ok) changed.push(path);
    else messages.push(...result.messages);
  }
  if (changed.length) changed.push(MANIFEST);
  return { changed, messages };
}

// ---- step 2: dialogs outside the page ------------------------------------------------------------

const materialKey = (m: MaterialColumn): string => `material:${m}`;

/** What a row gives along, all material columns in one string (to compare rows). */
export const materialSignature = (row: SheetRow): string =>
  MATERIAL_COLUMNS.map((m) => row.cells[materialKey(m)] ?? '').join('\u0001');

/**
 * The row whose materials most of these rows have (*Make the same*, ADR 0050 from variant B);
 * `undefined` when there is no single majority (then nothing is "the same" to make).
 */
export function majorityRow(rows: readonly SheetRow[]): SheetRow | undefined {
  const count = new Map<string, number>();
  for (const r of rows) count.set(materialSignature(r), (count.get(materialSignature(r)) ?? 0) + 1);
  const sorted = [...count].sort((a, b) => b[1] - a[1]);
  const top = sorted[0];
  const second = sorted[1];
  if (!top || (second && second[1] === top[1])) return undefined;
  return rows.find((r) => materialSignature(r) === top[0]);
}

/** *Make the same*: all materials of `from` (with their settings) go to the other items. */
export function copyMaterials(pkg: cp.QtiPackage, from: string, to: readonly string[]): SheetEdit {
  const changed = new Set<string>();
  for (const m of MATERIAL_COLUMNS)
    for (const path of copyMaterial(pkg, from, to, m).changed) changed.add(path);
  return { changed: [...changed] };
}

/**
 * A broken shared-text column (STIM-01): every reference to `from` points at the stimulus `to`
 * instead, and the dependencies follow in the same step (PKG-03; `cp.pointReferences`, ADR 0050
 * repair 3).
 */
export function pointStimulus(pkg: cp.QtiPackage, from: string, to: string): LinkEdit {
  try {
    const { documents, messages } = cp.pointReferences(pkg, from, to);
    return { changed: documents.length ? [...documents, MANIFEST] : [], messages };
  } catch (error) {
    if (!(error instanceof QtiParseError)) throw error;
    return {
      changed: [],
      messages: [{ code: error.code, severity: 'error', params: { ...error.params } }],
    };
  }
}

/** The stimuli that look most like a missing one (on name or title; `cp.suggestReplacement`). */
export function stimulusSuggestions(pkg: cp.QtiPackage, missing: string): string[] {
  return cp.suggestReplacement(pkg, missing, { kind: 'stimulus' }).map((s) => s.path);
}

/** A title as a file name or identifier: lower case, without accents, `-` between the words. */
export function titleStem(title: string): string {
  return (
    title
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'shared-text'
  );
}

/** A free package path for a new shared text with this title: `stimuli/the-life-of-a-bee.xml`. */
export function sharedTextPath(pkg: cp.QtiPackage, title: string): string {
  const stem = titleStem(title);
  let path = `stimuli/${stem}.xml`;
  for (let i = 2; pkg.files.has(path); i++) path = `stimuli/${stem}-${String(i)}.xml`;
  return path;
}
