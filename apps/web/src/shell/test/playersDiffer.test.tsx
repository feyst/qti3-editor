// Citolab checklist 28 (docs/team/citolab-10-overstap.md): the warning that the player keeps no time
// limits is said only where there is a limit.
import { parseXml, QTI_ASI_NAMESPACE } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { fixedDiffers } from './TestPreview';
import { pt } from '../preview/texts';
import { tt } from './texts';

const xml = (body: string) => parseXml(body).root;
const test = (limits: string) =>
  xml(`<qti-assessment-test xmlns="${QTI_ASI_NAMESPACE}" identifier="t" title="T">
  <qti-test-part identifier="p" navigation-mode="linear" submission-mode="individual">${limits}
    <qti-assessment-section identifier="S" title="S" visible="true"/>
  </qti-test-part>
</qti-assessment-test>`);
const differs = (limits: string, sections = {}) =>
  fixedDiffers(test(limits), { items: {}, sections } as unknown as Parameters<
    typeof fixedDiffers
  >[1]);

describe('Players can differ: time limits (info§5.152 qti-time-limits, max-time)', () => {
  it('says nothing for time limits without max-time: they limit nothing', () => {
    expect(differs('')).toEqual([]);
    expect(differs('<qti-time-limits/>')).toEqual([]);
    expect(differs('<qti-time-limits min-time="10" allow-late-submission="true"/>')).toEqual([]);
  });

  it('says that the player keeps no time once there is a max-time', () => {
    expect(differs('<qti-time-limits max-time="60"/>')).toEqual([tt('preview.differTimeLimits')]);
  });

  it('counts a max-time in a section file of the test too', () => {
    const section =
      xml(`<qti-assessment-section xmlns="${QTI_ASI_NAMESPACE}" identifier="F" title="F" visible="true">
  <qti-time-limits max-time="60"/>
</qti-assessment-section>`);
    expect(differs('', { 'f.xml': section })).toEqual([tt('preview.differTimeLimits')]);
  });
});

describe('Players can differ: drawing (info§5.44 qti-drawing-interaction)', () => {
  it('says that the preview player cannot draw once a question asks for a drawing (info§5.44)', () => {
    const item = xml(`<qti-assessment-item xmlns="${QTI_ASI_NAMESPACE}" identifier="i" title="T">
  <qti-item-body><div><qti-drawing-interaction response-identifier="R"/></div></qti-item-body>
</qti-assessment-item>`);
    const files = { items: { 'i.xml': item }, sections: {} } as unknown as Parameters<
      typeof fixedDiffers
    >[1];
    expect(fixedDiffers(test(''), files)).toEqual([pt('drawing')]);
  });
});
