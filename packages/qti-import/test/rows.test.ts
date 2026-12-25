/**
 * Rows of the import matrix (spec/mapping/qti2-to-qti3.json, ADR 0063) about the packing list, the
 * QTI metadata of a resource and namespaces that no item case exercises.
 */
import { describe, expect, it } from 'vitest';
import { parseXml, type XmlElement } from '@qti3-editor/qti-model';
import { convertManifest, convertQti2 } from '../src';
import { validateXsd } from './helpers';

const CP2 = 'http://www.imsglobal.org/xsd/imscp_v1p1';
const CP3 = 'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1';
const QTIM3 = 'http://www.imsglobal.org/xsd/imsqti_metadata_v3p0';

const manifest = (version: '2.1' | '2.2', metadata: string): string => {
  const v = version.replace('.', 'p');
  return `<?xml version="1.0" encoding="UTF-8"?>
<manifest xmlns="${CP2}" identifier="M1">
<metadata><schema>QTIv${version} Package</schema><schemaversion>1.0.0</schemaversion></metadata>
<organizations/>
<resources><resource identifier="r1" type="imsqti_item_xmlv${v}" href="r1.xml"><metadata><qtim:qtiMetadata xmlns:qtim="http://www.imsglobal.org/xsd/imsqti_metadata_v${v}">${metadata}</qtim:qtiMetadata></metadata><file href="r1.xml"/></resource></resources>
</manifest>`;
};

const find = (el: XmlElement, name: string): XmlElement | undefined => {
  if (el.name === name) return el;
  for (const c of el.children)
    if (c.kind === 'element') {
      const r = find(c, name);
      if (r) return r;
    }
  return undefined;
};
const textOf = (el: XmlElement | undefined): string =>
  el?.children.map((c) => (c.kind === 'text' ? c.value : '')).join('') ?? '';

/** The fields of the 2.x QTI metadata with a value of their type, and the versions that have them. */
const FIELDS: readonly (readonly [string, string, readonly ('2.1' | '2.2')[]])[] = [
  ['composite', 'false', ['2.1', '2.2']],
  ['feedbackType', 'nonadaptive', ['2.1', '2.2']],
  ['interactionType', 'choiceInteraction', ['2.1', '2.2']],
  ['itemTemplate', 'false', ['2.1', '2.2']],
  ['scoringMode', 'externalmachine', ['2.2']],
  ['solutionAvailable', 'true', ['2.1', '2.2']],
  ['timeDependent', 'false', ['2.1', '2.2']],
  ['toolName', 'Maker', ['2.1', '2.2']],
  ['toolVendor', 'Vendor', ['2.1', '2.2']],
  ['toolVersion', '1.0', ['2.1', '2.2']],
];
const CASES = FIELDS.flatMap(([name, value, versions]) =>
  versions.map((version) => [version, name, value] as const),
);

describe('the QTI metadata of a resource', () => {
  it.each(CASES)(
    '[cp-3.0.1:imscp:metadata[ResourceMetadataDType]] QTI %s: %s keeps its name and value in the 3.0 namespace',
    async (version, name, value) => {
      const r = convertManifest(manifest(version, `<qtim:${name}>${value}</qtim:${name}>`));
      const root = parseXml(r.output ?? '').root;
      expect(root.ns).toBe(CP3);
      const metadata = find(root, 'qtiMetadata');
      expect(metadata?.ns).toBe(QTIM3);
      const field = metadata && find(metadata, name);
      expect(field?.ns).toBe(QTIM3);
      expect(textOf(field)).toBe(value);
      const result = await validateXsd({ m: r.output ?? '' }, 'cp-3.0.1');
      expect(result['m']?.errors).toEqual([]);
    },
  );
});

describe('namespaces that stay', () => {
  it('[info§4.1.4] xml:lang is kept on the item and on its content', async () => {
    const r = convertQti2(
      `<?xml version="1.0" encoding="UTF-8"?><assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2" identifier="i" title="t" adaptive="false" timeDependent="false" xml:lang="nl"><itemBody><p xml:lang="en">Word</p></itemBody></assessmentItem>`,
    );
    const root = parseXml(r.output ?? '').root;
    expect(root.attributes['xml:lang']).toBe('nl');
    expect(find(root, 'p')?.attributes['xml:lang']).toBe('en');
    const result = await validateXsd({ i: r.output ?? '' }, 'asi-3.0.1');
    expect(result['i']?.errors).toEqual([]);
  });
});
