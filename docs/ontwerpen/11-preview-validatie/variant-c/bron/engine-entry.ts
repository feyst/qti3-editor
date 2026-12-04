// What the prototype uses from packages/qti-model, bundled by build.mjs as the global `QtiRp`.
// The prototype has no scoring and no validation of its own: the item session, the trace, the preview signals,
// the rule catalog and the XSD check all come from here.
import type { XmlElement } from '../../../../../packages/qti-model/src/xml/nodes';
import type { Value } from '../../../../../packages/qti-model/src/rp/value';
import { scalars } from '../../../../../packages/qti-model/src/rp/value';

export { parseXml } from '../../../../../packages/qti-model/src/xml/parse';
export { serializeXml } from '../../../../../packages/qti-model/src/xml/serialize';
export { parseItem, serializeItem, asiVersionOf, isInteraction } from '../../../../../packages/qti-model/src/item';
export {
  validate,
  checkSerializable,
  formatMessage,
  RULE_META,
  CATALOG_VERSION,
  buildPaths,
  parsePath,
  pathToString,
  resolvePath,
} from '../../../../../packages/qti-model/src/validation/index';
export {
  createItemSession,
  previewSignals,
  PREVIEW_SIGNALS,
  runTemplateProcessing,
  readDeclarations,
  seededRandom,
  encodeValue,
  decodeValue,
  formatScalar,
  DEFAULT_POLICY,
} from '../../../../../packages/qti-model/src/rp/index';

// ---------------------------------------------------------------------------------------------
// PROPOSAL for packages/qti-model (not there yet): is this answer valid (info§7.19.7
// validate-responses)? The model has rules about the attributes (MINMAX-*, INLINE-01) but nothing
// that checks a candidate's answer against them. The preview needs it to show when an attempt is
// refused and which message the candidate gets. Returns one entry per constraint that is broken.
// ---------------------------------------------------------------------------------------------
export interface InvalidResponse {
  readonly response: string;
  /** Local name of the interaction. */
  readonly interaction: string;
  readonly constraint: 'min-choices' | 'max-choices' | 'min-associations' | 'min-strings' | 'required' | 'pattern-mask';
  readonly limit: string;
  readonly got: number;
  /** The `data-*-message` attribute that holds the author's message, and its value when present. */
  readonly messageAttribute: string;
  readonly message?: string;
}

const COUNTED: ReadonlyArray<[string, InvalidResponse['constraint'], 'min' | 'max', string]> = [
  ['min-choices', 'min-choices', 'min', 'data-min-selections-message'],
  ['max-choices', 'max-choices', 'max', 'data-max-selections-message'],
  ['min-associations', 'min-associations', 'min', 'data-min-selections-message'],
  ['min-strings', 'min-strings', 'min', 'data-min-selections-message'],
];

export function responseValidity(
  item: XmlElement,
  responses: Readonly<Record<string, Value>>,
): InvalidResponse[] {
  const out: InvalidResponse[] = [];
  const walk = (el: XmlElement): void => {
    const rid = el.attributes['response-identifier'];
    if (rid !== undefined && el.name.endsWith('-interaction')) {
      const v = responses[rid] ?? null;
      const given = scalars(v).filter((s) => s !== '' && s !== null);
      const push = (constraint: InvalidResponse['constraint'], limit: string, messageAttribute: string): void => {
        const message = el.attributes[messageAttribute];
        out.push({
          response: rid,
          interaction: el.name,
          constraint,
          limit,
          got: given.length,
          messageAttribute,
          ...(message === undefined ? {} : { message }),
        });
      };
      for (const [attribute, constraint, side, messageAttribute] of COUNTED) {
        const raw = el.attributes[attribute];
        if (raw === undefined) continue;
        const n = Number(raw);
        if (!Number.isFinite(n)) continue;
        if (side === 'min' && n > 0 && given.length < n) push(constraint, raw, messageAttribute);
        if (side === 'max' && n > 0 && given.length > n) push(constraint, raw, messageAttribute);
      }
      if (el.attributes['required'] === 'true' && given.length === 0) push('required', 'true', 'data-min-selections-message');
      const mask = el.attributes['pattern-mask'];
      if (mask !== undefined && given.length > 0) {
        let re: RegExp | undefined;
        try {
          re = new RegExp(`^(?:${mask})$`, 'u');
        } catch {
          re = undefined;
        }
        if (re && given.some((s) => !re.test(String(s)))) push('pattern-mask', mask, 'data-patternmask-message');
      }
    }
    for (const c of el.children) if (c.kind === 'element') walk(c);
  };
  walk(item);
  return out;
}
