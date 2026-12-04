import { describe, expect, it } from 'vitest';
import { validatePackage } from '../../src/validation';
import { buildPackage, item, itemRef, section, stimulus, test } from './builders';

const MANIFEST_NS = 'xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"';
const REF_RULES = new Set(['STIM-01', 'TEST-07', 'PKG-01', 'PKG-03', 'CAT-03']);

const res = (id: string, type: string, href: string, deps = ''): string =>
  `<resource identifier="${id}" type="${type}" href="${href}"><file href="${href}"/>${deps}</resource>`;
const manifest = (...resources: string[]): string =>
  `<manifest ${MANIFEST_NS}><resources>${resources.join('')}</resources></manifest>`;
const ITEM = 'imsqti_item_xmlv3p0';
const STIM = 'imsqti_stimulus_xmlv3p0';
const TEST = 'imsqti_test_xmlv3p0';

/** Reports of the reference rules over the whole package, as `rule/variant`. */
function reports(files: Record<string, string>): string[] {
  const out: string[] = [];
  for (const problems of validatePackage(buildPackage({ files })).values())
    for (const p of problems)
      if (REF_RULES.has(p.ruleId)) out.push(p.messageKey.replace('validation.', ''));
  return out;
}

// One cause in the package must reach the teacher as one report with one fix, not one per rule that
// happens to look at the same reference (design step 9, variant C, finding 2).
describe('one cause, one report across STIM-01, TEST-07, PKG-01, PKG-03 and CAT-03', () => {
  it('[info§7.6#Derived_AssessmentStimulusRef] stimulus ref to a file that is not in the package', () => {
    expect(
      reports({
        'imsmanifest.xml': manifest(res('i', ITEM, 'i.xml')),
        'i.xml': item('<qti-assessment-stimulus-ref identifier="r1" href="gone.xml"/>'),
      }),
    ).toEqual(['STIM-01.file-missing']);
  });

  it('[info§7.6#Derived_AssessmentStimulusRef] stimulus ref to an existing stimulus without its own resource', () => {
    expect(
      reports({
        'imsmanifest.xml': manifest(res('i', ITEM, 'i.xml')),
        'i.xml': item('<qti-assessment-stimulus-ref identifier="r1" href="s.xml"/>'),
        's.xml': stimulus('<p>x</p>'),
      }),
    ).toEqual(['STIM-01.not-a-resource']);
  });

  it('[info§7.6#Derived_AssessmentStimulusRef] stimulus ref to an item', () => {
    expect(
      reports({
        'imsmanifest.xml': manifest(res('i', ITEM, 'i.xml'), res('o', ITEM, 'o.xml')),
        'i.xml': item('<qti-assessment-stimulus-ref identifier="r1" href="o.xml"/>'),
        'o.xml': item(''),
      }),
    ).toEqual(['STIM-01.wrong-root']);
  });

  it('[info§5.6.5#DataCharacteristic_AssessmentItemRef.Attr_href] item ref to a file that is not in the package', () => {
    expect(
      reports({
        'imsmanifest.xml': manifest(res('t', TEST, 't.xml')),
        't.xml': test(section(itemRef('q', 'gone.xml'), 's1')),
      }),
    ).toEqual(['TEST-07.file-missing']);
  });

  it('[info§5.26#Data_Card] qti-file-href to a file that is not in the package', () => {
    expect(
      reports({
        'imsmanifest.xml': manifest(res('s', STIM, 's.xml')),
        's.xml': stimulus(
          '<qti-companion-materials-info><qti-file-info><qti-file-href>gone.pdf</qti-file-href></qti-file-info></qti-companion-materials-info>',
        ),
      }).filter((r) => r.startsWith('CAT-03') || r.startsWith('PKG')),
    ).toEqual(['CAT-03.file-missing']);
  });

  it('[impl§6#h.5esb962k7g83] image src to a file that is not in the package', () => {
    expect(
      reports({
        'imsmanifest.xml': manifest(res('s', STIM, 's.xml')),
        's.xml': stimulus('<img src="gone.png" alt="x"/>'),
      }),
    ).toEqual(['PKG-01.referenced-file-missing']);
  });
});
