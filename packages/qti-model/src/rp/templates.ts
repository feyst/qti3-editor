/**
 * The standard response-processing templates (info§2.5.1). They are written here as rule trees in
 * the processing language (the specification says an engine may implement them as templates, and
 * the official files are not redistributable, see docs/bronnen.md). A test compares them with the
 * official files when `spec/` is fetched.
 *
 * ADR 0014: the canonical URL is `https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/<name>.xml`
 * (written by the editor); every known variant is recognised when reading: with or without `.xml`,
 * the QTI 2.x locations, a bare file name.
 */
import { QTI_ASI_NAMESPACE } from '../namespaces';
import { parseXml } from '../xml/parse';
import type { XmlElement } from '../xml/nodes';

export const RPTEMPLATE_BASE = 'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/';

const wrap = (body: string): string =>
  `<qti-response-processing xmlns="${QTI_ASI_NAMESPACE}">${body}</qti-response-processing>`;

const set = (id: string, expr: string): string =>
  `<qti-set-outcome-value identifier="${id}">${expr}</qti-set-outcome-value>`;
const value = (type: string, v: string): string =>
  `<qti-base-value base-type="${type}">${v}</qti-base-value>`;
const variable = (id: string): string => `<qti-variable identifier="${id}"/>`;
const ifElse = (cond: string, then: string, otherwise: string): string =>
  `<qti-response-condition><qti-response-if>${cond}${then}</qti-response-if><qti-response-else>${otherwise}</qti-response-else></qti-response-condition>`;
const matchCorrect = `<qti-match>${variable('RESPONSE')}<qti-correct identifier="RESPONSE"/></qti-match>`;
const responseIsNull = `<qti-is-null>${variable('RESPONSE')}</qti-is-null>`;

/** Template name -> rules, with the paragraph each follows. */
const BUILTIN: Readonly<Record<string, { specRef: string; xml: string }>> = {
  // MATCH CORRECT: SCORE is 1 if RESPONSE matches its correct value, else 0, also without a response.
  match_correct: {
    specRef: 'info§2.5.1',
    xml: wrap(
      ifElse(matchCorrect, set('SCORE', value('float', '1')), set('SCORE', value('float', '0'))),
    ),
  },
  // Common Cartridge variant of match correct (same rules in the official file).
  CC2_match: {
    specRef: 'info§2.5.1',
    xml: wrap(
      ifElse(matchCorrect, set('SCORE', value('float', '1')), set('SCORE', value('float', '0'))),
    ),
  },
  // Common Cartridge, no inline feedback: SCORE is MAXSCORE on a match, FEEDBACKBASIC says which.
  CC2_match_basic: {
    specRef: 'info§2.5.1',
    xml: wrap(
      ifElse(
        matchCorrect,
        set('SCORE', variable('MAXSCORE')) + set('FEEDBACKBASIC', value('identifier', 'correct')),
        set('FEEDBACKBASIC', value('identifier', 'incorrect')),
      ),
    ),
  },
  // MAP RESPONSE: SCORE is the mapped value of RESPONSE, 0.0 if RESPONSE is NULL.
  map_response: {
    specRef: 'info§2.5.1',
    xml: wrap(
      ifElse(
        responseIsNull,
        set('SCORE', value('float', '0.0')),
        set('SCORE', '<qti-map-response identifier="RESPONSE"/>'),
      ),
    ),
  },
  // Common Cartridge: map response, plus FEEDBACK correct when SCORE reached MAXSCORE.
  CC2_map_response: {
    specRef: 'info§2.5.1',
    xml: wrap(
      ifElse(
        responseIsNull,
        set('SCORE', value('float', '0.0')),
        set('SCORE', '<qti-map-response identifier="RESPONSE"/>'),
      ) +
        ifElse(
          `<qti-equal tolerance-mode="exact">${variable('MAXSCORE')}${variable('SCORE')}</qti-equal>`,
          set('FEEDBACK', value('identifier', 'correct')),
          set('FEEDBACK', value('identifier', 'incorrect')),
        ),
    ),
  },
  // MAP RESPONSE POINT: as map response, for responses of base type point; 0 if NULL.
  map_response_point: {
    specRef: 'info§2.5.1',
    xml: wrap(
      ifElse(
        responseIsNull,
        set('SCORE', value('float', '0')),
        set('SCORE', '<qti-map-response-point identifier="RESPONSE"/>'),
      ),
    ),
  },
};

const NAME =
  /(?:^|\/)(match_correct|map_response_point|map_response|CC2_match_basic|CC2_match|CC2_map_response)(?:\.xml)?$/;

/**
 * The standard template a URI refers to (any known spelling, ADR 0014), or `undefined` when the
 * URI names no standard template.
 */
export function rpTemplateName(uri: string): string | undefined {
  return NAME.exec(uri.trim())?.[1];
}

/** The canonical URL (ADR 0014) of a standard template. */
export const rpTemplateUri = (name: string): string => `${RPTEMPLATE_BASE}${name}.xml`;

/** Names of the standard templates. */
export const STANDARD_RP_TEMPLATES: readonly string[] = Object.keys(BUILTIN);

/** The rules of a standard template as a `qti-response-processing` element, if the URI names one. */
export function standardTemplate(uri: string): XmlElement | undefined {
  const name = rpTemplateName(uri);
  const t = name === undefined ? undefined : BUILTIN[name];
  return t ? parseXml(t.xml).root : undefined;
}
