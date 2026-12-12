import { describe, expect, it } from 'vitest';
import { parseDocument, parseItem } from '../../src';
import { checkQtiMetadata, deriveQtiMetadata } from '../../src/cp';
import {
  checkPackageSerializable,
  checkSerializable,
  isQtiDocument,
  mergeProblems,
  validate,
  validatePackage,
} from '../../src/validation';
import { body, buildPackage, item, itemRef, section, stimulus, test } from './builders';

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

  it('[info§5.26#Data_Card] data-catalog-idref to a catalog that does not exist: CAT-01 only, IDREF-01 stays silent', () => {
    const doc = parseDocument(
      item('<qti-item-body><p data-catalog-idref="c1">t</p></qti-item-body>'),
    );
    const ids = validate(doc, { only: ['CAT-01', 'IDREF-01'] }).map((p) => p.messageKey);
    expect(ids).toEqual(['validation.CAT-01.no-catalog']);
  });

  it('[impl§6#h.5esb962k7g83] PKG-03 lands at the element of the item, in plain words, not at the manifest', () => {
    const files = {
      'imsmanifest.xml': manifest(res('RES-q6', ITEM, 'i.xml')),
      'i.xml': item('<qti-item-body><img src="x.png" alt="x"/></qti-item-body>'),
      'x.png': 'x',
    };
    const byFile = validatePackage(buildPackage({ files }));
    const hits = (path: string): string[] =>
      (byFile.get(path) ?? []).filter((p) => p.ruleId === 'PKG-03').map((p) => p.path);
    expect(hits('imsmanifest.xml')).toEqual([]);
    expect(hits('i.xml')).toEqual(['/qti-assessment-item[1]/qti-item-body[1]/img[1]@src']);
    const msg = (byFile.get('i.xml') ?? []).find((p) => p.ruleId === 'PKG-03');
    expect(msg?.params).toEqual({ href: 'x.png', path: 'x.png' });
    expect(JSON.stringify(msg)).not.toContain('RES-q6');
  });

  it('[md§2.7#LOM] XML in a package that is not QTI is not an XSD error', () => {
    const files = {
      'imsmanifest.xml': manifest(res('i', ITEM, 'i.xml')),
      'i.xml': item('<qti-item-body><p>x</p></qti-item-body>', 'xml:lang="en"'),
      'meta.xml': '<lom xmlns="http://ltsc.ieee.org/xsd/LOM"><general/></lom>',
      'usage.xml': '<usageData xmlns="urn:example:usage"><a/></usageData>',
    };
    const pkg = buildPackage({ files });
    const xsd = checkPackageSerializable(pkg);
    expect([...xsd.keys()]).toEqual(['i.xml']);
    expect([...xsd.values()].flat().map((p) => p.messageKey)).not.toContain(
      'validation.XSD.unknown-root',
    );
    expect(isQtiDocument(pkg.documents?.get('meta.xml') as never)).toBe(false);
  });

  it('[md§2.3#RootClasses] a toolName that is only in the metadata is not reported as a difference', () => {
    const derived = deriveQtiMetadata(
      parseItem(item('<qti-item-body><p>x</p></qti-item-body>')).root,
    );
    const found = { ...derived, toolName: 'Other tool', toolVersion: '2' };
    expect(checkQtiMetadata(found, derived, 'R1')).toEqual([]);
    const both = { ...derived, toolName: 'Mine' };
    expect(
      checkQtiMetadata({ ...both, toolName: 'Other' }, both, 'R1').map(
        (m) => (m.params as { field: string }).field,
      ),
    ).toEqual(['toolName']);
  });

  it('[impl§6#h.5esb962k7g83] PKG-01 for a stylesheet of a stimulus that is not in the package lands at the stimulus', () => {
    const files = {
      'imsmanifest.xml': manifest(res('s', STIM, 's.xml')),
      's.xml': stimulus('<p>x</p>').replace(
        '<qti-stimulus-body>',
        '<qti-stylesheet href="gone.css" type="text/css"/><qti-stimulus-body>',
      ),
    };
    const byFile = validatePackage(buildPackage({ files }));
    const hits = (path: string): string[] =>
      (byFile.get(path) ?? []).filter((p) => p.ruleId === 'PKG-01').map((p) => p.path);
    expect(hits('imsmanifest.xml')).toEqual([]);
    expect(hits('s.xml')).toEqual(['/qti-assessment-stimulus[1]/qti-stylesheet[1]@href']);
  });
});

describe('one cause, one report between the rules and the XSD check', () => {
  const merged = (xml: string): string[] => {
    const doc = parseDocument(xml);
    return mergeProblems(validate(doc), checkSerializable(doc)).map((p) =>
      p.messageKey.replace('validation.', ''),
    );
  };

  it('[info§5.20.8] a dangling ARIA reference is IDREF-01 once, not also XSD.dangling-idref', () => {
    const xml = item('<qti-item-body><p aria-details="gone">x</p></qti-item-body>');
    expect(merged(xml).filter((k) => k.includes('dangling'))).toEqual(['IDREF-01.dangling']);
    expect(checkSerializable(parseDocument(xml)).map((p) => p.messageKey)).toContain(
      'validation.XSD.dangling-idref',
    );
  });

  it('[info§5.20.8] a doubled id is IDREF-01 once, not also XSD.duplicate-id', () => {
    const xml = item('<qti-item-body><p id="a">x</p><p id="a">y</p></qti-item-body>');
    expect(merged(xml).filter((k) => k.includes('duplicate'))).toEqual(['IDREF-01.duplicate-id']);
  });

  it('[info§5.20.8] a catalog reference with no catalog is CAT-01 once', () => {
    const xml = item('<qti-item-body><p data-catalog-idref="c1">x</p></qti-item-body>');
    expect(merged(xml).filter((k) => k.includes('dangling') || k.startsWith('CAT-01'))).toEqual([
      'CAT-01.no-catalog',
    ]);
  });
});

// A specific rule goes before the generic schema message at the same place and with the same cause.
describe('one cause, one report: a specific rule replaces the generic schema message', () => {
  const DETAILS = '<details><summary>s</summary><p>t</p></details>';
  const reportsOf = (xml: string): string[] => {
    const doc = parseDocument(xml);
    return mergeProblems(validate(doc), checkSerializable(doc)).map((p) =>
      p.messageKey.replace('validation.', ''),
    );
  };

  it('[info§5.42#Data_Details] details in a paragraph is reported once, by DETAILS-01', () => {
    expect(
      reportsOf(item(body(`<p>x${DETAILS}</p>`))).filter(
        (k) => k.startsWith('DETAILS') || k.startsWith('XSD'),
      ),
    ).toEqual(['DETAILS-01.not-allowed']);
  });

  it('[info§5.42#Data_Details] details directly in the item body is reported once', () => {
    expect(
      reportsOf(item(body(DETAILS))).filter((k) => k.startsWith('DETAILS') || k.startsWith('XSD')),
    ).toEqual(['DETAILS-01.not-allowed']);
  });

  it('[asi-3.0.1:template] a template before a div in the interaction markup is reported once, by CHILD-01', () => {
    const xml = item(
      body(
        '<qti-portable-custom-interaction response-identifier="RESPONSE" custom-interaction-type-identifier="urn:x" module="m"><qti-interaction-modules><qti-interaction-module id="m" primary-path="a.js"/></qti-interaction-modules><qti-interaction-markup><template><b>x</b></template><div>a</div></qti-interaction-markup></qti-portable-custom-interaction>',
      ),
    );
    expect(reportsOf(xml).filter((k) => k.startsWith('CHILD') || k.startsWith('XSD'))).toEqual([
      'CHILD-01.unexpected-position',
    ]);
  });

  it('[info§5.42#Data_Details] an unrelated unexpected child is still reported by the schema check', () => {
    const keys = reportsOf(
      item(body('<p>x<qti-simple-choice identifier="A">a</qti-simple-choice></p>')),
    );
    expect(keys).toContain('XSD.unexpected-child');
  });

  it('[info§5.42#Data_Details] only the schema message at the same place goes: another one stays', () => {
    const keys = reportsOf(
      item(body(`<p>x${DETAILS}</p><qti-simple-choice identifier="A">a</qti-simple-choice>`)),
    );
    expect(keys.filter((k) => k === 'DETAILS-01.not-allowed')).toHaveLength(1);
    expect(keys.filter((k) => k === 'XSD.unexpected-child')).toHaveLength(1);
  });
});
