import { ASI } from '../fixtures';
import type { RpCase } from './types';

/** The part of a case that makes up an item: also used by the validation cases. */
export interface ItemParts {
  readonly id: string;
  readonly responseDeclarations?: readonly string[];
  readonly outcomeDeclarations?: readonly string[];
  readonly templateDeclarations?: readonly string[];
  /**
   * The `qti-item-body` element as an XML string; default `<qti-item-body><p>RP case</p></qti-item-body>`.
   * Cases that need an interaction (the image size of percent coordinates, ADR 0030) set it.
   */
  readonly itemBody?: string;
  /** `adaptive` attribute of the item; absent = not written. */
  readonly adaptive?: boolean;
  /** `time-dependent` attribute of the item (default false). */
  readonly timeDependent?: boolean;
  /** Default: no response processing element. */
  readonly responseProcessing?: RpCase['responseProcessing'];
  /** The `qti-template-processing` element as an XML string (template cases). */
  readonly templateProcessing?: string;
}

export const RPTEMPLATE_BASE = 'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/';

/** Builds the complete `qti-assessment-item` XML for a case. */
export function buildItemXml(c: ItemParts): string {
  const rp =
    c.responseProcessing === undefined
      ? []
      : [
          typeof c.responseProcessing === 'string'
            ? c.responseProcessing
            : `<qti-response-processing template='${RPTEMPLATE_BASE}${c.responseProcessing.template}'/>`,
        ];
  const parts = [
    ...(c.responseDeclarations ?? []),
    ...(c.outcomeDeclarations ?? []),
    ...(c.templateDeclarations ?? []),
    ...(c.templateProcessing === undefined ? [] : [c.templateProcessing]),
    c.itemBody ?? '<qti-item-body><p>RP case</p></qti-item-body>',
    ...rp,
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${ASI}" identifier="rp-${c.id}" title="${c.id}"${c.adaptive === undefined ? '' : ` adaptive="${String(c.adaptive)}"`} time-dependent="${String(c.timeDependent ?? false)}" xml:lang="en">
${parts.map((p) => `  ${p}`).join('\n')}
</qti-assessment-item>
`;
}
