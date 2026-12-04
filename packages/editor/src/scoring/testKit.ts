import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  childElements,
  parseItem,
  parseXml,
  type ItemDocument,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { repoRoot } from '../../../qti-model/test/helpers/examples';
import { readRules } from './rules';
import type { Rule } from './ruleTypes';

/** Test helpers of the scoring model tests (not part of the public API). */
export const SAMPLES = ['half', 'planets', 'map', 'two-questions', 'every-expression'] as const;

export const sampleXml = (name: string): string =>
  readFileSync(
    join(repoRoot, 'docs/ontwerpen/04-scoring/definitief/bron/samples', `${name}.xml`),
    'utf8',
  );

export const sampleItem = (name: string): ItemDocument => parseItem(sampleXml(name));

export const QTI = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

/** Rules from the inner XML of a `qti-response-processing`. */
export function rulesFrom(inner: string): Rule[] {
  return readRules(rpFrom(inner));
}

export function rpFrom(inner: string): XmlElement {
  return parseXml(
    `<qti-response-processing xmlns="${QTI}" xmlns:xi="http://www.w3.org/2001/XInclude">${inner}</qti-response-processing>`,
  ).root;
}

export const rpOfItem = (item: ItemDocument): XmlElement | undefined =>
  childElements(item.root, 'qti-response-processing')[0];

export const num = (id: string, v: string) =>
  `<qti-set-outcome-value identifier="${id}"><qti-base-value base-type="float">${v}</qti-base-value></qti-set-outcome-value>`;
export const match = (r: string) =>
  `<qti-match><qti-variable identifier="${r}"/><qti-correct identifier="${r}"/></qti-match>`;
