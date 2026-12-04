import {
  getItemParts,
  type ItemDocument,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { qel, textNode } from '../scoring/xmlUtil';

/**
 * Companion materials of an item (ADR 0043; `info` 5.33 `qti-companion-materials-info`): the
 * tools a student may use with this question. Pure functions on the item tree. The XML order is
 * fixed by the XSD and always written the same way: calculators, rulers, protractors, digital
 * materials, physical materials, then elements of other namespaces (kept as they were).
 */

export const CALCULATOR_KINDS = ['basic', 'standard', 'scientific', 'graphing'] as const;
export type CalculatorKind = (typeof CALCULATOR_KINDS)[number];

export type System = 'si' | 'us';

/** Units of the increments (`SILinearValueDType`, `USLinearValueDType`, `Radial*ValueDType`). */
export const RULE_UNITS: Record<System, readonly string[]> = {
  si: ['Millimeter', 'Centimeter', 'Meter', 'Kilometer'],
  us: ['Inch', 'Foot', 'Yard', 'Mile'],
};
export const PROTRACTOR_UNITS: Record<System, readonly string[]> = {
  si: ['Radian'],
  us: ['Degree', 'Minute', 'Second'],
};

/** A file of the package for a tool (`ItemFileInfoDType`: `qti-file-href`, `qti-resource-icon`). */
export interface FileInfo {
  href: string;
  mimeType: string;
  label: string;
  icon: string;
}

export interface LinearValue {
  /** Decimal as typed (`1`, `0.5`). */
  value: string;
  unit: string;
}

interface Sourced {
  /** The element this was read from; attributes the editor does not know are kept. */
  source?: XmlElement;
}

export interface CalculatorData extends Sourced {
  kind: CalculatorKind;
  description: string;
  /** `qti-calculator-info`: a calculator that comes as a file. */
  info: FileInfo | null;
}

export interface RuleData extends Sourced {
  system: System;
  description: string;
  /** `qti-minimum-length`: an integer, in the unit of the major increment (no `unit` attribute). */
  minimumLength: string;
  minor: LinearValue | null;
  major: LinearValue;
}

export interface ProtractorData extends Sourced {
  system: System;
  description: string;
  minor: LinearValue | null;
  major: LinearValue;
}

export interface DigitalData extends Sourced, FileInfo {}

export interface MaterialsData {
  calculators: CalculatorData[];
  rules: RuleData[];
  protractors: ProtractorData[];
  digital: DigitalData[];
  physical: string[];
}

export const emptyMaterials = (): MaterialsData => ({
  calculators: [],
  rules: [],
  protractors: [],
  digital: [],
  physical: [],
});

export const defaultCalculator = (): CalculatorData => ({
  kind: 'basic',
  description: '',
  info: null,
});
export const defaultRule = (): RuleData => ({
  system: 'si',
  description: '',
  minimumLength: '30',
  minor: { value: '1', unit: 'Millimeter' },
  major: { value: '1', unit: 'Centimeter' },
});
export const defaultProtractor = (): ProtractorData => ({
  system: 'us',
  description: '',
  minor: { value: '1', unit: 'Degree' },
  major: { value: '10', unit: 'Degree' },
});
export const emptyFile = (): FileInfo => ({ href: '', mimeType: '', label: '', icon: '' });

/** What `qti-description` says when the author left it empty. */
export function defaultDescription(
  what: 'calculator' | 'rule' | 'protractor',
  kind?: CalculatorKind,
): string {
  if (what === 'rule') return 'Ruler';
  if (what === 'protractor') return 'Protractor';
  const k = kind ?? 'basic';
  return `${k.charAt(0).toUpperCase()}${k.slice(1)} calculator`;
}

// ---- reading -----------------------------------------------------------------------------------

const elementsOf = (el: XmlElement, name?: string): XmlElement[] =>
  el.children.filter(
    (c): c is XmlElement => c.kind === 'element' && (name === undefined || c.name === name),
  );

function textOf(el: XmlElement | undefined): string {
  if (!el) return '';
  return el.children
    .map((c) => (c.kind === 'text' ? c.value : ''))
    .join('')
    .trim();
}

function fileInfo(el: XmlElement): FileInfo {
  return {
    href: textOf(elementsOf(el, 'qti-file-href')[0]),
    mimeType: el.attributes['mime-type'] ?? '',
    label: el.attributes['label'] ?? '',
    icon: textOf(elementsOf(el, 'qti-resource-icon')[0]),
  };
}

function linear(el: XmlElement | undefined): LinearValue | null {
  return el ? { value: textOf(el), unit: el.attributes['unit'] ?? '' } : null;
}

const INFO_PARENT = 'qti-companion-materials-info';

export function readMaterials(item: ItemDocument): MaterialsData {
  const info = getItemParts(item.root).companionMaterialsInfo;
  const out = emptyMaterials();
  if (!info) return out;
  for (const c of elementsOf(info, 'qti-calculator')) {
    const type = textOf(elementsOf(c, 'qti-calculator-type')[0]);
    const extra = elementsOf(c, 'qti-calculator-info')[0];
    out.calculators.push({
      kind: (CALCULATOR_KINDS as readonly string[]).includes(type)
        ? (type as CalculatorKind)
        : 'basic',
      description: textOf(elementsOf(c, 'qti-description')[0]),
      info: extra ? fileInfo(extra) : null,
      source: c,
    });
  }
  for (const r of elementsOf(info, 'qti-rule')) {
    const si = elementsOf(r, 'qti-rule-system-si')[0];
    const sys = si ?? elementsOf(r, 'qti-rule-system-us')[0];
    out.rules.push({
      system: si ? 'si' : 'us',
      description: textOf(elementsOf(r, 'qti-description')[0]),
      minimumLength: textOf(sys ? elementsOf(sys, 'qti-minimum-length')[0] : undefined),
      minor: sys ? linear(elementsOf(sys, 'qti-minor-increment')[0]) : null,
      major: (sys ? linear(elementsOf(sys, 'qti-major-increment')[0]) : null) ?? {
        value: '1',
        unit: RULE_UNITS[si ? 'si' : 'us'][1] ?? '',
      },
      source: r,
    });
  }
  for (const p of elementsOf(info, 'qti-protractor')) {
    const si = elementsOf(p, 'qti-increment-si')[0];
    const inc = si ?? elementsOf(p, 'qti-increment-us')[0];
    out.protractors.push({
      system: si ? 'si' : 'us',
      description: textOf(elementsOf(p, 'qti-description')[0]),
      minor: inc ? linear(elementsOf(inc, 'qti-minor-increment')[0]) : null,
      major: (inc ? linear(elementsOf(inc, 'qti-major-increment')[0]) : null) ?? {
        value: '1',
        unit: PROTRACTOR_UNITS[si ? 'si' : 'us'][0] ?? '',
      },
      source: p,
    });
  }
  for (const d of elementsOf(info, 'qti-digital-material'))
    out.digital.push({ ...fileInfo(d), source: d });
  for (const p of elementsOf(info, 'qti-physical-material')) out.physical.push(textOf(p));
  return out;
}

/** How many tools the item offers (for the line "With this question the student may use"). */
export const materialCount = (m: MaterialsData): number =>
  m.calculators.length +
  m.rules.length +
  m.protractors.length +
  m.digital.length +
  m.physical.length;

// ---- checking ----------------------------------------------------------------------------------

export type MaterialProblem =
  'minimumLength' | 'increment' | 'unit' | 'file' | 'mimeType' | 'physical';

const DECIMAL = /^\d+(\.\d+)?$/;
const INTEGER = /^\d+$/;

function valueProblem(v: LinearValue | null, units: readonly string[]): MaterialProblem | null {
  if (v === null) return null;
  if (!DECIMAL.test(v.value.trim()) || Number(v.value) <= 0) return 'increment';
  return units.includes(v.unit) ? null : 'unit';
}

function fileProblem(f: FileInfo): MaterialProblem | null {
  if (f.href.trim() === '') return 'file';
  return f.mimeType.trim() === '' ? 'mimeType' : null;
}

/** The first reason a material cannot be written. Empty descriptions are filled with a default. */
export function materialProblem(
  kind: 'calculator' | 'rule' | 'protractor' | 'digital' | 'physical',
  data: CalculatorData | RuleData | ProtractorData | DigitalData | string,
): MaterialProblem | null {
  if (typeof data === 'string') return data.trim() === '' ? 'physical' : null;
  if (kind === 'digital') return fileProblem(data as DigitalData);
  if (kind === 'calculator') {
    const info = (data as CalculatorData).info;
    return info ? fileProblem(info) : null;
  }
  if (kind === 'rule') {
    const r = data as RuleData;
    if (!INTEGER.test(r.minimumLength.trim()) || Number(r.minimumLength) < 1)
      return 'minimumLength';
    return (
      valueProblem(r.major, RULE_UNITS[r.system]) ?? valueProblem(r.minor, RULE_UNITS[r.system])
    );
  }
  const p = data as ProtractorData;
  return (
    valueProblem(p.major, PROTRACTOR_UNITS[p.system]) ??
    valueProblem(p.minor, PROTRACTOR_UNITS[p.system])
  );
}

// ---- writing -----------------------------------------------------------------------------------

function keep(
  source: XmlElement | undefined,
  own: Record<string, string | undefined>,
  managed: readonly string[],
): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  if (source)
    for (const [k, v] of Object.entries(source.attributes))
      if (v !== undefined && !managed.includes(k)) out[k] = v;
  for (const [k, v] of Object.entries(own)) if (v !== undefined && v !== '') out[k] = v;
  return out;
}

const valueEl = (name: string, v: LinearValue): XmlElement =>
  qel(name, { unit: v.unit }, [textNode(v.value.trim())]);

function fileInfoEl(name: string, f: FileInfo, source: XmlElement | undefined): XmlElement {
  const kids: XmlNode[] = [qel('qti-file-href', {}, [textNode(f.href.trim())])];
  if (f.icon.trim() !== '') kids.push(qel('qti-resource-icon', {}, [textNode(f.icon.trim())]));
  return qel(
    name,
    keep(source, { 'mime-type': f.mimeType.trim(), label: f.label.trim() }, ['mime-type', 'label']),
    kids,
  );
}

function calculatorEl(c: CalculatorData): XmlElement {
  const kids: XmlNode[] = [
    qel('qti-calculator-type', {}, [textNode(c.kind)]),
    qel('qti-description', {}, [
      textNode(c.description.trim() || defaultDescription('calculator', c.kind)),
    ]),
  ];
  if (c.info)
    kids.push(
      fileInfoEl(
        'qti-calculator-info',
        c.info,
        elementsOf(c.source ?? qel('x'), 'qti-calculator-info')[0],
      ),
    );
  return qel('qti-calculator', keep(c.source, {}, []), kids);
}

function ruleEl(r: RuleData): XmlElement {
  const sys: XmlNode[] = [qel('qti-minimum-length', {}, [textNode(r.minimumLength.trim())])];
  if (r.minor) sys.push(valueEl('qti-minor-increment', r.minor));
  sys.push(valueEl('qti-major-increment', r.major));
  return qel('qti-rule', keep(r.source, {}, []), [
    qel('qti-description', {}, [textNode(r.description.trim() || defaultDescription('rule'))]),
    qel(`qti-rule-system-${r.system}`, {}, sys),
  ]);
}

function protractorEl(p: ProtractorData): XmlElement {
  const inc: XmlNode[] = [];
  if (p.minor) inc.push(valueEl('qti-minor-increment', p.minor));
  inc.push(valueEl('qti-major-increment', p.major));
  return qel('qti-protractor', keep(p.source, {}, []), [
    qel('qti-description', {}, [
      textNode(p.description.trim() || defaultDescription('protractor')),
    ]),
    qel(`qti-increment-${p.system}`, {}, inc),
  ]);
}

const KNOWN = new Set([
  'qti-calculator',
  'qti-rule',
  'qti-protractor',
  'qti-digital-material',
  'qti-physical-material',
]);

const withRoot = (item: ItemDocument, root: XmlElement): ItemDocument => ({
  ...item,
  root: root as ItemDocument['root'],
});

/** Where `qti-companion-materials-info` goes: before the stylesheets and the body (XSD order). */
function insertAt(root: XmlElement): number {
  const later = [
    'qti-stylesheet',
    'qti-item-body',
    'qti-catalog-info',
    'qti-response-processing',
    'qti-modal-feedback',
  ];
  const i = root.children.findIndex((c) => c.kind === 'element' && later.includes(c.name));
  return i < 0 ? root.children.length : i;
}

/**
 * Writes the materials into the item. Nothing left (and nothing foreign in the element) removes
 * `qti-companion-materials-info`. Elements of other namespaces stay, after the known ones.
 */
export function writeMaterials(item: ItemDocument, data: MaterialsData): ItemDocument {
  const current = getItemParts(item.root).companionMaterialsInfo;
  const foreign = current
    ? current.children.filter((c) => !(c.kind === 'element' && KNOWN.has(c.name)))
    : [];
  const known: XmlNode[] = [
    ...data.calculators.map(calculatorEl),
    ...data.rules.map(ruleEl),
    ...data.protractors.map(protractorEl),
    ...data.digital.map((d) => fileInfoEl('qti-digital-material', d, d.source)),
    ...data.physical.map((t) => qel('qti-physical-material', {}, [textNode(t.trim())])),
  ];
  const children = [...known, ...foreign];
  const root = item.root;
  if (!children.some((c) => c.kind === 'element')) {
    return current
      ? withRoot(item, { ...root, children: root.children.filter((c) => c !== current) })
      : item;
  }
  if (current) {
    const next = { ...current, children };
    return withRoot(item, {
      ...root,
      children: root.children.map((c) => (c === current ? next : c)),
    });
  }
  const at = insertAt(root);
  const el = qel(INFO_PARENT, {}, children);
  return withRoot(item, {
    ...root,
    children: [...root.children.slice(0, at), el, ...root.children.slice(at)],
  });
}
