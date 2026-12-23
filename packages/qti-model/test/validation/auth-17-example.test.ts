import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseDocument } from '../../src';
import { validate } from '../../src/validation';
import { repoRoot } from '../helpers/examples';

const XML = readFileSync(
  join(repoRoot, 'docs/besluiten/voorbeelden/0029-float-sleutel-afgerond.xml'),
  'utf8',
);
const keys = (xml: string): string[] =>
  validate(parseDocument(xml), { only: ['AUTH-17'] }).map((p) => p.messageKey);

describe('AUTH-17 on the ADR 0029 example', () => {
  it('[info§6.50.5#AbstractAttribute_TemplateRuleGroup_qti-set-correct-response | asi-3.0.1:qti-set-correct-response] the example sets the key per clone: no report', () => {
    expect(keys(XML)).toEqual([]);
  });
  it('[info§5.35#Data_CorrectResponse] the same item with a fixed qti-correct-response instead reports fixed-key', () => {
    const fixed = XML.replace(
      /<qti-set-correct-response[\s\S]*?<\/qti-set-correct-response>/,
      '',
    ).replace(
      '<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="float"/>',
      '<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="float"><qti-correct-response><qti-value>3.15</qti-value></qti-correct-response></qti-response-declaration>',
    );
    expect(keys(fixed)).toEqual(['validation.AUTH-17.fixed-key']);
  });
});
