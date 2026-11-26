import { item, type RuleCase } from '../builders';

const CP = 'xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"';
const manifest = (resources: string, extra = ''): string =>
  `<manifest ${CP} xmlns:lom="http://ltsc.ieee.org/xsd/LOM" identifier="m">${extra}<organizations/><resources>${resources}</resources></manifest>`;
const res = (
  id: string,
  type: string,
  href: string,
  files: string[] = [href],
  inner = '',
  deps: string[] = [],
): string =>
  `<resource identifier="${id}" type="${type}" href="${href}">${inner}${files.map((f) => `<file href="${f}"/>`).join('')}${deps.map((d) => `<dependency identifierref="${d}"/>`).join('')}</resource>`;
const itemDoc = (inner = '<qti-item-body><p>x</p></qti-item-body>'): string => item(inner);
const ITEM = 'imsqti_item_xmlv3p0';
const ok = (extra: Record<string, string> = {}): Record<string, string> => ({
  'imsmanifest.xml': manifest(res('a', ITEM, 'a.xml')),
  'a.xml': itemDoc(),
  ...extra,
});

export const packageCases: RuleCase[] = [
  // PKG-01
  { rule: 'PKG-01', polarity: 'positive', name: 'a minimal valid package', pkg: { files: ok() } },
  {
    rule: 'PKG-01',
    polarity: 'negative',
    name: 'no manifest in the root, a nested manifest, a file in no resource',
    pkg: { files: { 'a.xml': itemDoc(), 'sub/imsmanifest.xml': manifest(''), 'extra.png': 'x' } },
    target: 'sub/imsmanifest.xml',
    expect: [
      'no-manifest',
      'nested-manifest',
      'file-not-in-resource',
      'file-not-in-resource',
      'file-not-in-resource',
    ],
  },
  {
    rule: 'PKG-01',
    polarity: 'negative',
    name: 'organizations not empty, href not among the files, listed file missing',
    pkg: {
      files: {
        'imsmanifest.xml': `<manifest ${CP}><organizations><organization identifier="o"/></organizations><resources>${res('a', ITEM, 'a.xml', ['b.xml'])}</resources></manifest>`,
        'a.xml': itemDoc(),
      },
    },
    expect: [
      'file-not-in-resource',
      'organizations-not-empty',
      'href-not-in-files',
      'file-missing',
    ],
  },
  {
    rule: 'PKG-01',
    polarity: 'negative',
    name: 'resource href that is not an XML file',
    pkg: { files: { 'imsmanifest.xml': manifest(res('a', ITEM, 'a.txt')), 'a.txt': 'x' } },
    expect: ['href-not-xml'],
  },
  {
    rule: 'PKG-01',
    polarity: 'negative',
    name: 'document refers to a file that is not in the package (ADR 0025)',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(res('a', ITEM, 'a.xml')),
        'a.xml': itemDoc('<qti-item-body><img src="gone.png" alt="x"/></qti-item-body>'),
      },
    },
    expect: ['referenced-file-missing'],
    severities: ['error'],
  },
  {
    rule: 'PKG-01',
    polarity: 'deviation',
    name: 'primary-path may be unreachable when there is a fallback-path (info 7.17.3)',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(res('a', ITEM, 'a.xml', ['a.xml', 'm/fb.js'])),
        'a.xml': itemDoc(
          '<qti-item-body><p>x</p></qti-item-body><qti-interaction-modules><qti-interaction-module id="m" primary-path="m/gone.js" fallback-path="m/fb.js"/></qti-interaction-modules>',
        ),
        'm/fb.js': 'x',
      },
    },
  },
  // PKG-02
  {
    rule: 'PKG-02',
    polarity: 'positive',
    name: 'item resource with an item',
    pkg: { files: ok() },
  },
  {
    rule: 'PKG-02',
    polarity: 'negative',
    name: 'test resource that holds an item',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(res('a', 'imsqti_test_xmlv3p0', 'a.xml')),
        'a.xml': itemDoc(),
      },
    },
    expect: ['type-mismatch'],
  },
  {
    rule: 'PKG-02',
    polarity: 'deviation',
    name: 'both resprocessing and the guide name responseprocessing are recognised',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(
          res('r', 'imsqti_resprocessing_xmlv3p0', 'r.xml') +
            res('q', 'imsqti_responseprocessing_xmlv3p0', 'q.xml'),
        ),
        'r.xml': `<qti-response-processing xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"/>`,
        'q.xml': `<qti-response-processing xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"/>`,
      },
    },
    expect: [],
  },
  // PKG-03
  {
    rule: 'PKG-03',
    polarity: 'positive',
    name: 'image reached through a dependency',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(
          res('a', ITEM, 'a.xml', ['a.xml'], '', ['img']) + res('img', 'webcontent', 'x.png'),
        ),
        'a.xml': itemDoc('<qti-item-body><img src="x.png" alt="x"/></qti-item-body>'),
        'x.png': 'x',
      },
    },
  },
  {
    rule: 'PKG-03',
    polarity: 'negative',
    name: 'image without dependency, and a dependency on a missing resource',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(res('a', ITEM, 'a.xml', ['a.xml'], '', ['nope'])),
        'a.xml': itemDoc('<qti-item-body><img src="x.png" alt="x"/></qti-item-body>'),
        'x.png': 'x',
      },
    },
    expect: ['undeclared-dependency', 'unknown-dependency'],
  },
  {
    rule: 'PKG-03',
    polarity: 'deviation',
    name: 'file listed by another resource without dependency is only a warning (corpus: many packages)',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(res('a', ITEM, 'a.xml') + res('img', 'webcontent', 'x.png')),
        'a.xml': itemDoc('<qti-item-body><img src="x.png" alt="x"/></qti-item-body>'),
        'x.png': 'x',
      },
    },
    expect: ['undeclared-dependency'],
    severities: ['warning'],
  },
  {
    rule: 'PKG-03',
    polarity: 'deviation',
    name: 'file that is not in the package is PKG-01, not PKG-03 (ADR 0025)',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(res('a', ITEM, 'a.xml')),
        'a.xml': itemDoc('<qti-item-body><img src="gone.png" alt="x"/></qti-item-body>'),
      },
    },
    expect: [],
  },
  // PKG-04
  {
    rule: 'PKG-04',
    polarity: 'positive',
    name: 'metadata identifier and title equal those of the item',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(
          res(
            'a',
            ITEM,
            'a.xml',
            ['a.xml'],
            '<metadata><lom:lom><lom:general><lom:identifier><lom:entry>i1</lom:entry></lom:identifier><lom:title><lom:string>T</lom:string></lom:title></lom:general></lom:lom></metadata>',
          ),
        ),
        'a.xml': itemDoc(),
      },
    },
  },
  {
    rule: 'PKG-04',
    polarity: 'negative',
    name: 'metadata identifier and title differ',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(
          res(
            'a',
            ITEM,
            'a.xml',
            ['a.xml'],
            '<metadata><lom:lom><lom:general><lom:identifier><lom:entry>other</lom:entry></lom:identifier><lom:title><lom:string>Other</lom:string></lom:title></lom:general></lom:lom></metadata>',
          ),
        ),
        'a.xml': itemDoc(),
      },
    },
    expect: ['identifier-mismatch', 'title-mismatch'],
  },
  // PKG-05
  {
    rule: 'PKG-05',
    polarity: 'positive',
    name: 'document without DOCTYPE, safe paths',
    xml: itemDoc(),
  },
  {
    rule: 'PKG-05',
    polarity: 'negative',
    name: 'document with a DOCTYPE',
    xml: `<!DOCTYPE x [<!ELEMENT x ANY>]>${itemDoc()}`,
    expect: ['doctype'],
  },
  {
    rule: 'PKG-05',
    polarity: 'deviation',
    name: 'zip-slip: entries that climb out of the extraction folder (added to the XXE rule)',
    pkg: { files: ok({ '../evil.png': 'x', '/abs.png': 'x' }) },
    expect: ['unsafe-path', 'unsafe-path'],
  },
  // CAT-03
  {
    rule: 'CAT-03',
    polarity: 'positive',
    name: 'card file that is in the package',
    pkg: {
      files: ok({
        'c.html': 'x',
        'a.xml': itemDoc(
          '<qti-item-body><p>x</p></qti-item-body><qti-catalog-info><qti-catalog id="c"><qti-card support="a"><qti-card-entry><qti-file-href mime-type="text/html">c.html</qti-file-href></qti-card-entry></qti-card></qti-catalog></qti-catalog-info>',
        ),
      }),
    },
    target: 'a.xml',
  },
  {
    rule: 'CAT-03',
    polarity: 'negative',
    name: 'card file that is not in the package',
    pkg: {
      files: ok({
        'a.xml': itemDoc(
          '<qti-item-body><p>x</p></qti-item-body><qti-catalog-info><qti-catalog id="c"><qti-card support="a"><qti-card-entry><qti-file-href mime-type="text/html">gone.html</qti-file-href></qti-card-entry></qti-card></qti-catalog></qti-catalog-info>',
        ),
      }),
    },
    target: 'a.xml',
    expect: ['file-missing'],
  },
  {
    rule: 'CAT-03',
    polarity: 'negative',
    name: 'a loose item cannot be verified: warning',
    xml: itemDoc(
      '<qti-item-body><p>x</p></qti-item-body><qti-catalog-info><qti-catalog id="c"><qti-card support="a"><qti-card-entry><qti-file-href mime-type="text/html">c.html</qti-file-href></qti-card-entry></qti-card></qti-catalog></qti-catalog-info>',
    ),
    expect: ['not-verifiable'],
    severities: ['warning'],
  },
];
