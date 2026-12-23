import { describe, expect, it } from 'vitest';
import { convertQti2 } from '../src';

const ITEM = (attrs: string): string => `<?xml version="1.0" encoding="UTF-8"?>
<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2" identifier="i" title="t" adaptive="false" timeDependent="false"${attrs}>
  <itemBody>
    <p label="intro">Hello</p>
  </itemBody>
</assessmentItem>`;

/**
 * A 2.x item that uses label (media_coords.xml) has no toolName, and QTI 3.0 asks the tool that
 * creates the item to name itself when labels are used (info§4.1.5, §4.1.6, §5.20.5; LABEL-01;
 * ADR 0067). The converter copies the toolName of the item when it has one, otherwise names the
 * app it is given, and sets nothing for an item without labels.
 */
describe('tool-name and tool-version in the conversion [info§4.1.5 info§4.1.6]', () => {
  const TOOL = { name: 'Some Editor', version: '9.8' };

  it('sets nothing when the app gives no tool', () => {
    const r = convertQti2(ITEM(''));
    expect(r.output).toContain('label="intro"');
    expect(r.output).not.toContain('tool-name');
  });

  it('names the app as the tool of an item with labels and no toolName', () => {
    const r = convertQti2(ITEM(''), { tool: TOOL });
    expect(r.output).toContain('tool-name="Some Editor"');
    expect(r.output).toContain('tool-version="9.8"');
  });

  it('sets nothing for an item without labels', () => {
    const r = convertQti2(ITEM('').replace(' label="intro"', ''), { tool: TOOL });
    expect(r.output).not.toContain('tool-name');
  });

  it('does not count label on a printedVariable or a track', () => {
    const xml = ITEM('').replace(
      '<p label="intro">Hello</p>',
      '<p>Hi <printedVariable identifier="X" label="tip"/></p>',
    );
    expect(convertQti2(xml, { tool: TOOL }).output).not.toContain('tool-name');
  });

  it('keeps the tool-name and tool-version the 2.x item had', () => {
    const r = convertQti2(ITEM(' toolName="Acme" toolVersion="2.1"'), { tool: TOOL });
    expect(r.output).toContain('tool-name="Acme"');
    expect(r.output).toContain('tool-version="2.1"');
    expect(r.output).not.toContain('Some Editor');
  });
});
