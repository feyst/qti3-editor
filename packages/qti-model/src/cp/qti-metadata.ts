/**
 * QTI metadata (`qtim:qtiMetadata`, md§2.3#RootClasses) derived from an item (ADR 0015: the
 * editor generates it at every export; only `toolVendor` and the scoring modes `human` and
 * `externalmachine` are given by hand), a minimal LOM record, and the check of existing metadata
 * against the item (differences are warnings at import).
 */
import { INTERACTION_ELEMENTS } from '../generated/schema';
import { QTI_ASI_NAMESPACE } from '../namespaces';
import {
  childElements,
  descendants,
  getBooleanAttribute,
  type ItemElement,
  parseXsBoolean,
} from '../model';
import type { XmlElement, XmlNode } from '../xml/nodes';
import type { PackageMessage } from './manifest';
import { LOM_NAMESPACE, QTI_METADATA_NAMESPACE } from './namespaces';

export type FeedbackType = 'adaptive' | 'nonadaptive' | 'none';
export type ScoringMode = 'human' | 'externalmachine' | 'responseprocessing';

/** The values of `qtim:qtiMetadata`, in schema order. Absent members are not written. */
export interface QtiMetadata {
  itemTemplate?: boolean;
  timeDependent?: boolean;
  composite?: boolean;
  interactionType: string[];
  portableCustomInteractionContext?: { customTypeIdentifier?: string; interactionKind?: string };
  feedbackType?: FeedbackType;
  solutionAvailable?: boolean;
  scoringMode: ScoringMode[];
  toolName?: string;
  toolVersion?: string;
  toolVendor?: string;
}

/** Values only a person can give. */
export interface ManualMetadata {
  /** `''` takes a vendor that was set before away (see `refreshItemMetadata`). */
  toolVendor?: string;
  /**
   * Added to the derived modes (`human`, `externalmachine`). Given to `refreshItemMetadata` it is
   * the whole set of manual modes, so `[]` removes the ones set before; left out they are kept.
   */
  scoringMode?: ScoringMode[];
  /**
   * `portableCustomInteractionContext/interactionKind` (md§2.4.1.2): free text, only for an item
   * with a PCI. Given to `refreshItemMetadata`, `''` removes a value set before; left out it is kept.
   */
  interactionKind?: string;
}

/** `qti-choice-interaction` -> `choiceInteraction`. */
export const interactionTypeName = (element: string): string =>
  element.replace(/^qti-/, '').replace(/-([a-z])/g, (_m, c: string) => c.toUpperCase());

const interactionNames: ReadonlySet<string> = new Set(INTERACTION_ELEMENTS);

/** Derives the QTI metadata from the item (info§4.1 item attributes, declarations, body). */
export function deriveQtiMetadata(item: ItemElement, manual: ManualMetadata = {}): QtiMetadata {
  const all = descendants(item);
  const interactions = all.filter(
    (e) => e.ns === QTI_ASI_NAMESPACE && interactionNames.has(e.name),
  );
  const interactionType: string[] = [];
  for (const i of interactions) {
    const t = interactionTypeName(i.name);
    if (!interactionType.includes(t)) interactionType.push(t);
  }
  const has = (name: string): boolean =>
    all.some((e) => e.ns === QTI_ASI_NAMESPACE && e.name === name);
  const pci = interactions.find((i) => i.name === 'qti-portable-custom-interaction');

  const adaptive = getBooleanAttribute(item, 'adaptive') === true;
  const feedback =
    has('qti-modal-feedback') || has('qti-feedback-block') || has('qti-feedback-inline');
  const scoringMode: ScoringMode[] = [];
  if (has('qti-response-processing')) scoringMode.push('responseprocessing');
  for (const d of childElements(item, 'qti-outcome-declaration')) {
    const m = d.attributes['external-scored'];
    const mode = m === 'human' ? 'human' : m === 'externalMachine' ? 'externalmachine' : undefined;
    if (mode && !scoringMode.includes(mode)) scoringMode.push(mode);
  }
  for (const m of manual.scoringMode ?? []) if (!scoringMode.includes(m)) scoringMode.push(m);

  const md: QtiMetadata = {
    itemTemplate: has('qti-template-declaration') || has('qti-template-processing'),
    timeDependent: getBooleanAttribute(item, 'time-dependent') ?? false,
    composite: interactions.length > 1,
    interactionType,
    feedbackType: adaptive ? 'adaptive' : feedback ? 'nonadaptive' : 'none',
    solutionAvailable: has('qti-correct-response'),
    scoringMode,
  };
  // md§2.4.1.1 does not name the source; the only attribute that identifies the PCI type is
  // `custom-interaction-type-identifier` (info§5.106.1). With several PCIs the first one counts.
  const typeId = pci?.attributes['custom-interaction-type-identifier'];
  const kind = manual.interactionKind === '' ? undefined : manual.interactionKind;
  if (pci && (typeId !== undefined || kind !== undefined)) {
    md.portableCustomInteractionContext = {
      ...(typeId === undefined ? {} : { customTypeIdentifier: typeId }),
      ...(kind === undefined ? {} : { interactionKind: kind.slice(0, 256) }),
    };
  } else if (kind !== undefined) md.portableCustomInteractionContext = { interactionKind: kind };
  if (item.attributes['tool-name'] !== undefined)
    md.toolName = item.attributes['tool-name'].slice(0, 256);
  if (item.attributes['tool-version'] !== undefined)
    md.toolVersion = item.attributes['tool-version'].slice(0, 256);
  if (manual.toolVendor !== undefined) md.toolVendor = manual.toolVendor.slice(0, 256);
  return md;
}

const qtim = (
  name: string,
  children: XmlNode[] = [],
  prefix: string | null = 'qtim',
): XmlElement => ({
  kind: 'element',
  name,
  prefix,
  ns: QTI_METADATA_NAMESPACE,
  namespaces: {},
  attributes: {},
  children,
});
const leaf = (name: string, value: string): XmlElement => qtim(name, [{ kind: 'text', value }]);

/** The `qtim:qtiMetadata` element (children in schema order). */
export function qtiMetadataElement(md: QtiMetadata): XmlElement {
  const kids: XmlElement[] = [];
  const bool = (name: string, v: boolean | undefined): void => {
    if (v !== undefined) kids.push(leaf(name, String(v)));
  };
  bool('itemTemplate', md.itemTemplate);
  bool('timeDependent', md.timeDependent);
  bool('composite', md.composite);
  for (const t of md.interactionType) kids.push(leaf('interactionType', t));
  const ctx = md.portableCustomInteractionContext;
  if (ctx) {
    const c: XmlElement[] = [];
    if (ctx.customTypeIdentifier !== undefined)
      c.push(leaf('customTypeIdentifier', ctx.customTypeIdentifier));
    if (ctx.interactionKind !== undefined) c.push(leaf('interactionKind', ctx.interactionKind));
    kids.push(qtim('portableCustomInteractionContext', c));
  }
  if (md.feedbackType !== undefined) kids.push(leaf('feedbackType', md.feedbackType));
  bool('solutionAvailable', md.solutionAvailable);
  for (const m of md.scoringMode) kids.push(leaf('scoringMode', m));
  for (const [n, v] of [
    ['toolName', md.toolName],
    ['toolVersion', md.toolVersion],
    ['toolVendor', md.toolVendor],
  ] as const) {
    if (v !== undefined) kids.push(leaf(n, v));
  }
  const el = qtim('qtiMetadata', kids);
  el.namespaces = {};
  return el;
}

/** Reads a `qtim:qtiMetadata` element back into values (unknown children are ignored). */
export function readQtiMetadata(el: XmlElement): QtiMetadata {
  const md: QtiMetadata = { interactionType: [], scoringMode: [] };
  const text = (e: XmlElement): string =>
    e.children
      .map((c) => (c.kind === 'text' ? c.value : ''))
      .join('')
      .trim();
  for (const c of el.children) {
    if (c.kind !== 'element' || c.ns !== QTI_METADATA_NAMESPACE) continue;
    const v = text(c);
    switch (c.name) {
      case 'itemTemplate':
      case 'timeDependent':
      case 'composite':
      case 'solutionAvailable':
        md[c.name] = parseXsBoolean(v) === true;
        break;
      case 'interactionType':
        md.interactionType.push(v);
        break;
      case 'feedbackType':
        md.feedbackType = v as FeedbackType;
        break;
      case 'scoringMode':
        md.scoringMode.push(v as ScoringMode);
        break;
      case 'toolName':
      case 'toolVersion':
      case 'toolVendor':
        md[c.name] = v;
        break;
      case 'portableCustomInteractionContext': {
        const ctx: { customTypeIdentifier?: string; interactionKind?: string } = {};
        for (const k of c.children) {
          if (k.kind === 'element' && k.name === 'customTypeIdentifier')
            ctx.customTypeIdentifier = text(k);
          if (k.kind === 'element' && k.name === 'interactionKind') ctx.interactionKind = text(k);
        }
        md.portableCustomInteractionContext = ctx;
        break;
      }
      default:
        break;
    }
  }
  return md;
}

/**
 * Differences between metadata found in a package and what the item says (ADR 0015: warnings at
 * import, the editor regenerates the metadata at export). `toolVendor` and manual scoring modes
 * cannot be derived and are not compared.
 */
export function checkQtiMetadata(
  found: QtiMetadata,
  derived: QtiMetadata,
  resource: string,
): PackageMessage[] {
  const out: PackageMessage[] = [];
  const diff = (field: string, a: unknown, b: unknown): void => {
    if (a !== undefined && JSON.stringify(a) !== JSON.stringify(b)) {
      out.push({
        code: 'cp.metadata-differs',
        params: { resource, field, found: JSON.stringify(a), item: JSON.stringify(b) },
        severity: 'warning',
      });
    }
  };
  diff('itemTemplate', found.itemTemplate, derived.itemTemplate);
  diff('timeDependent', found.timeDependent, derived.timeDependent);
  diff('composite', found.composite, derived.composite);
  if (found.interactionType.length > 0)
    diff('interactionType', [...found.interactionType].sort(), [...derived.interactionType].sort());
  diff('feedbackType', found.feedbackType, derived.feedbackType);
  diff('solutionAvailable', found.solutionAvailable, derived.solutionAvailable);
  const auto = (m: ScoringMode[]): ScoringMode[] =>
    m.filter((x) => x === 'responseprocessing').sort();
  if (found.scoringMode.length > 0)
    diff('scoringMode', auto(found.scoringMode), auto(derived.scoringMode));
  // A tool name or version only in the metadata is not a difference: the item does not say.
  if (derived.portableCustomInteractionContext?.customTypeIdentifier !== undefined)
    diff(
      'customTypeIdentifier',
      found.portableCustomInteractionContext?.customTypeIdentifier,
      derived.portableCustomInteractionContext.customTypeIdentifier,
    );
  if (derived.toolName !== undefined) diff('toolName', found.toolName, derived.toolName);
  if (derived.toolVersion !== undefined)
    diff('toolVersion', found.toolVersion, derived.toolVersion);
  return out;
}

const lom = (
  name: string,
  children: XmlNode[] = [],
  attributes: Record<string, string> = {},
): XmlElement => ({
  kind: 'element',
  name,
  prefix: 'lom',
  ns: LOM_NAMESPACE,
  namespaces: {},
  attributes,
  children,
});
const lomText = (name: string, value: string): XmlElement => lom(name, [{ kind: 'text', value }]);

/**
 * A minimal LOM record for a resource (spec brief §7, PKG-04): `general/identifier` with an entry
 * equal to the item identifier, `general/title` equal to its title, `general/language` when known,
 * and `technical/format`.
 */
export function minimalLom(init: {
  identifier: string;
  title: string;
  language?: string;
  format: string;
}): XmlElement {
  const general: XmlElement[] = [
    lom('identifier', [lomText('entry', init.identifier)]),
    lom('title', [
      lom(
        'string',
        [{ kind: 'text', value: init.title }],
        init.language ? { language: init.language } : {},
      ),
    ]),
  ];
  if (init.language) general.push(lomText('language', init.language));
  return lom('lom', [lom('general', general), lom('technical', [lomText('format', init.format)])]);
}
