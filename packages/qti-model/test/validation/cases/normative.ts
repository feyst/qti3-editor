/**
 * Cases for the rules that come from the normative-sentence audit (info§2.2, §4.1.1, §4.4.1, §5.46.2,
 * §5.93, §5.120, §5.157, §7.29.2, impl§3.5, §3.7.12.4, md§2.7): requirements the XSD does not enforce.
 */
import {
  body,
  item,
  itemRef,
  outc,
  part,
  resp,
  rp,
  setOut,
  section,
  test,
  v,
  type RuleCase,
} from '../builders';

const CP = 'xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"';
const LOM = 'xmlns:lom="http://ltsc.ieee.org/xsd/LOM"';
const manifest = (resources: string): string =>
  `<manifest ${CP} ${LOM} identifier="m"><organizations/><resources>${resources}</resources></manifest>`;
const res = (id: string, type: string, href: string, inner = ''): string =>
  `<resource identifier="${id}" type="${type}" href="${href}">${inner}<file href="${href}"/></resource>`;
const ITEM = 'imsqti_item_xmlv3p0';
const TEST = 'imsqti_test_xmlv3p0';
const itemDoc = (id = 'i1', inner = '<qti-item-body><p>x</p></qti-item-body>'): string =>
  item(inner).replace('identifier="i1"', `identifier="${id}"`);
const sec = (inner: string): string => section(inner);
const t1 = (inner: string): string => test(part(inner));

const DETAILS = '<details><summary>s</summary><p>t</p></details>';
const imageObject = (type: string): string =>
  `<qti-select-point-interaction response-identifier="RESPONSE" max-choices="1"><object data="a.png" type="${type}" width="10" height="10"/></qti-select-point-interaction>`;
const pciDoc = (module: string, modules: string): string =>
  item(
    body(
      `<qti-portable-custom-interaction response-identifier="RESPONSE" custom-interaction-type-identifier="urn:x" module="${module}">${modules}</qti-portable-custom-interaction>`,
    ),
  );
const modules = (...ids: string[]): string =>
  `<qti-interaction-modules>${ids.map((i) => `<qti-interaction-module id="${i}" primary-path="a.js"/>`).join('')}</qti-interaction-modules>`;
const recordItem = (field: string, base: string, extra = ''): string =>
  item(
    resp(
      'RESPONSE',
      'record',
      null,
      `<qti-correct-response><qti-value field-identifier="${field}" base-type="${base}">x</qti-value></qti-correct-response>`,
    ) +
      extra +
      body('<qti-text-entry-interaction response-identifier="RESPONSE"/>'),
  );

const XI = 'xmlns:xi="http://www.w3.org/2001/XInclude"';
const NS_ASI = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';
const fragment = (inner: string): string =>
  `<div xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0">${inner}</div>`;
const includingItem = (): string =>
  item(
    resp('RESPONSE', 'single', 'identifier') + body('<p>x</p><xi:include href="f.xml"/>'),
  ).replace('<qti-assessment-item ', `<qti-assessment-item ${XI} `);

export const normativeCases: RuleCase[] = [
  // INC-02
  {
    rule: 'INC-02',
    polarity: 'positive',
    name: 'an included fragment with plain text, and an include that cannot be followed',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(res('a', ITEM, 'a.xml')),
        'a.xml': includingItem().replace(
          '<xi:include href="f.xml"/>',
          '<xi:include href="f.xml"/><xi:include href="gone.xml"/>',
        ),
        'f.xml': fragment('<p>t</p>'),
      },
    },
    target: 'a.xml',
  },
  {
    rule: 'INC-02',
    polarity: 'negative',
    name: 'an included interaction bound to a response that the item does not declare',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(res('a', ITEM, 'a.xml')),
        'a.xml': includingItem(),
        'f.xml': fragment('<qti-text-entry-interaction response-identifier="NOPE"/>'),
      },
    },
    target: 'a.xml',
    expect: ['IDREF-01.dangling', 'BIND-01.undeclared'],
  },
  // INC-03
  {
    rule: 'INC-03',
    polarity: 'positive',
    name: 'includes in a section of an item-ref, a section, a section-ref and an include, and one that cannot be followed',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(''),
        'a.xml': itemDoc(),
        't.xml': t1(
          sec(
            '<xi:include href="ref.xml"/><xi:include href="s.xml"/><xi:include href="sref.xml"/><xi:include href="inc.xml"/><xi:include href="gone.xml"><xi:fallback>no file</xi:fallback></xi:include>',
          ),
        ).replace('<qti-assessment-test ', `<qti-assessment-test ${XI} `),
        'ref.xml': itemRef('i1', 'a.xml').replace(' identifier=', ` ${NS_ASI} identifier=`),
        's.xml': section(itemRef('i2', 'a.xml'), 's2').replace(
          ' identifier=',
          ` ${NS_ASI} identifier=`,
        ),
        'sref.xml': `<qti-assessment-section-ref ${NS_ASI} identifier="s3" href="s.xml"/>`,
        'inc.xml': `<xi:include ${XI} href="ref.xml"/>`,
      },
    },
    target: 't.xml',
  },
  {
    rule: 'INC-03',
    polarity: 'negative',
    name: 'an include in a section of a paragraph and of a whole item (info§2.12: only a sectionPart fits there)',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(''),
        'a.xml': itemDoc(),
        't.xml': t1(
          sec(itemRef('i1', 'a.xml') + '<xi:include href="p.xml"/><xi:include href="a.xml"/>'),
        ).replace('<qti-assessment-test ', `<qti-assessment-test ${XI} `),
        'p.xml': fragment('<p>t</p>'),
      },
    },
    target: 't.xml',
    expect: ['wrong-root', 'wrong-root'],
  },
  // ARIA-03
  {
    rule: 'ARIA-03',
    polarity: 'positive',
    name: 'aria-valuemax at least aria-valuemin, equal, or only one of them',
    xml: item(
      body(
        '<p aria-valuemin="1" aria-valuemax="5">a</p><p aria-valuemin="3" aria-valuemax="3">b</p><p aria-valuemax="1">c</p>',
      ),
    ),
  },
  {
    rule: 'ARIA-03',
    polarity: 'negative',
    name: 'aria-valuemax below aria-valuemin (the XSD compares neither)',
    xml: item(body('<p aria-valuemin="5" aria-valuemax="1">a</p>')),
    expect: ['max-below-min'],
  },
  {
    rule: 'ARIA-03',
    polarity: 'deviation',
    name: 'decimals and negative numbers compare as numbers, not as text',
    xml: item(
      body(
        '<p aria-valuemin="-10" aria-valuemax="-2.5">a</p><p aria-valuemin="9" aria-valuemax="10">b</p>',
      ),
    ),
    expect: [],
  },
  // ARIA-04
  {
    rule: 'ARIA-04',
    polarity: 'positive',
    name: 'mixed on a checkbox, and true on a radio',
    xml: item(
      body(
        '<p role="checkbox" aria-checked="mixed">a</p><p role="radio" aria-checked="true">b</p>',
      ),
    ),
  },
  {
    rule: 'ARIA-04',
    polarity: 'negative',
    name: 'mixed on a radio, a menuitemradio and a switch',
    xml: item(
      body(
        '<p role="radio" aria-checked="mixed">a</p><p role="menuitemradio" aria-checked="mixed">b</p><p role="switch" aria-checked="mixed">c</p>',
      ),
    ),
    expect: ['mixed-unsupported', 'mixed-unsupported', 'mixed-unsupported'],
    severities: ['warning', 'warning', 'warning'],
  },
  {
    rule: 'ARIA-04',
    polarity: 'deviation',
    name: 'mixed without a role is not judged: the role decides',
    xml: item(body('<p aria-checked="mixed">a</p>')),
    expect: [],
  },
  // Q-01
  {
    rule: 'Q-01',
    polarity: 'positive',
    name: 'q without quotation marks around or inside it',
    xml: item(body('<p>He said <q>stop</q> twice.</p>')),
  },
  {
    rule: 'Q-01',
    polarity: 'negative',
    name: 'quotation marks before, after and inside q',
    xml: item(body('<p>He said "<q>stop</q>" and <q>\u201Cgo\u201D</q>.</p>')),
    expect: ['quote-outside', 'quote-outside', 'quote-inside', 'quote-inside'],
    severities: ['warning', 'warning', 'warning', 'warning'],
  },
  {
    rule: 'Q-01',
    polarity: 'deviation',
    name: 'a quotation mark further away, or after a space, does not count as immediate',
    xml: item(body('<p>"Well," he said, <q>stop</q> , no.</p>')),
    expect: [],
  },
  // DETAILS-01
  {
    rule: 'DETAILS-01',
    polarity: 'positive',
    name: 'details in a div, a list item, a blockquote and the content body of modal feedback',
    xml: item(
      outc('F', 'identifier') +
        body(
          `<div>${DETAILS}</div><ul><li>${DETAILS}</li></ul><blockquote>${DETAILS}</blockquote>`,
        ) +
        `<qti-modal-feedback outcome-identifier="F" identifier="a" show-hide="show"><qti-content-body>${DETAILS}</qti-content-body></qti-modal-feedback>`,
    ),
  },
  {
    rule: 'DETAILS-01',
    polarity: 'negative',
    name: 'details directly in the item body, and in the content body of a feedback block',
    xml: item(
      outc('F', 'identifier') +
        body(
          `${DETAILS}<qti-feedback-block outcome-identifier="F" identifier="a" show-hide="show"><qti-content-body>${DETAILS}</qti-content-body></qti-feedback-block>`,
        ),
    ),
    expect: ['not-allowed', 'not-allowed'],
  },
  {
    rule: 'DETAILS-01',
    polarity: 'negative',
    name: 'details in a paragraph and in an inline element: moved after the block',
    xml: item(body(`<p>x${DETAILS}</p><p>y<em>${DETAILS}</em></p>`)),
    expect: ['not-allowed', 'not-allowed'],
  },
  {
    rule: 'DETAILS-01',
    polarity: 'deviation',
    name: 'the content body of a feedback block takes details through a div',
    xml: item(
      outc('F', 'identifier') +
        body(
          `<qti-feedback-block outcome-identifier="F" identifier="a" show-hide="show"><qti-content-body><div>${DETAILS}</div></qti-content-body></qti-feedback-block>`,
        ),
    ),
    expect: [],
  },
  // CHILD-01
  {
    rule: 'CHILD-01',
    polarity: 'positive',
    name: 'a template after the other content of the interaction markup, and the item parts in order',
    xml: pciDoc(
      'm',
      `${modules('m')}<qti-interaction-markup><div>a</div><template><b>x</b></template></qti-interaction-markup>`,
    ),
  },
  {
    rule: 'CHILD-01',
    polarity: 'negative',
    name: 'a template before a div in the interaction markup',
    xml: pciDoc(
      'm',
      `${modules('m')}<qti-interaction-markup><template><b>x</b></template><div>a</div></qti-interaction-markup>`,
    ),
    expect: ['unexpected-position'],
  },
  {
    rule: 'CHILD-01',
    polarity: 'negative',
    name: 'the item body before a declaration',
    xml: item(body('<p>x</p>') + resp()),
    expect: ['unexpected-position'],
  },
  {
    rule: 'CHILD-01',
    polarity: 'deviation',
    name: 'a missing required child is not an order problem (the XSD reports that)',
    xml: item(resp() + '<qti-item-body/>'),
    expect: [],
  },
  // MEDIA-02
  {
    rule: 'MEDIA-02',
    polarity: 'positive',
    name: 'object of an image type in a select point interaction',
    xml: item(resp('RESPONSE', 'single', 'point') + body(imageObject('image/png'))),
  },
  {
    rule: 'MEDIA-02',
    polarity: 'negative',
    name: 'object of a non-image type in a select point interaction',
    xml: item(resp('RESPONSE', 'single', 'point') + body(imageObject('application/pdf'))),
    expect: ['not-an-image'],
  },
  // MEDIA-03
  {
    rule: 'MEDIA-03',
    polarity: 'positive',
    name: 'an img as the picture, and an object elsewhere in the body',
    xml: item(
      resp('RESPONSE', 'single', 'point') +
        body(
          '<p><object data="film.mp4" type="video/mp4">film</object><object data="a.png" type="image/png">a</object></p>' +
            '<qti-select-point-interaction response-identifier="RESPONSE" max-choices="1"><img src="a.png" alt="a"/></qti-select-point-interaction>',
        ),
    ),
  },
  {
    rule: 'MEDIA-03',
    polarity: 'negative',
    name: 'an object of an image type as the picture of a select point interaction',
    xml: item(resp('RESPONSE', 'single', 'point') + body(imageObject('image/png'))),
    expect: ['deprecated-object'],
    severities: ['warning'],
  },
  {
    rule: 'MEDIA-03',
    polarity: 'negative',
    name: 'an object with markup inside is reported too (and keeps its content)',
    xml: item(
      resp('RESPONSE', 'single', 'point') +
        body(
          '<qti-select-point-interaction response-identifier="RESPONSE" max-choices="1"><object data="a.png" type="image/png"><p>A map</p></object></qti-select-point-interaction>',
        ),
    ),
    expect: ['deprecated-object'],
  },
  // TEST-10
  {
    rule: 'TEST-10',
    polarity: 'positive',
    name: 'ref identifier equals the item identifier; a second ref of the same item may differ',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(''),
        'a.xml': itemDoc(),
        't.xml': t1(sec(itemRef('i1', 'a.xml') + itemRef('again', 'a.xml'))),
      },
    },
    target: 't.xml',
  },
  {
    rule: 'TEST-10',
    polarity: 'negative',
    name: 'ref identifier differs from the identifier of the referenced item (ADR 0015: warning)',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(''),
        'a.xml': itemDoc(),
        't.xml': t1(sec(itemRef('q1', 'a.xml'))),
      },
    },
    target: 't.xml',
    expect: ['ref-identifier-differs'],
    severities: ['warning'],
  },
  // PKG-08
  {
    rule: 'PKG-08',
    polarity: 'positive',
    name: 'two items with different identifiers',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(res('a', ITEM, 'a.xml') + res('b', ITEM, 'b.xml')),
        'a.xml': itemDoc('i1'),
        'b.xml': itemDoc('i2'),
      },
    },
  },
  {
    rule: 'PKG-08',
    polarity: 'negative',
    name: 'two item files with the same identifier',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(res('a', ITEM, 'a.xml') + res('b', ITEM, 'b.xml')),
        'a.xml': itemDoc('i1'),
        'b.xml': itemDoc('i1'),
      },
    },
    expect: ['duplicate-item-identifier'],
    severities: ['warning'],
  },
  // TPL-05
  {
    rule: 'TPL-05',
    polarity: 'positive',
    name: 'REF parameter on a uri template variable, and DATA on a string one',
    xml: item(
      '<qti-template-declaration identifier="P" cardinality="single" base-type="uri" param-variable="true"/>' +
        '<qti-template-declaration identifier="Q" cardinality="single" base-type="string" param-variable="true"/>' +
        body(
          '<object data="a.bin" type="application/x-x"><param name="u" value="P" valuetype="REF"/><param name="s" value="Q" valuetype="DATA"/></object>',
        ),
    ),
  },
  {
    rule: 'TPL-05',
    polarity: 'negative',
    name: 'REF parameter on a string variable, and a file variable in a parameter',
    xml: item(
      '<qti-template-declaration identifier="P" cardinality="single" base-type="string" param-variable="true"/>' +
        '<qti-template-declaration identifier="F" cardinality="single" base-type="file" param-variable="true"/>' +
        body(
          '<object data="a.bin" type="application/x-x"><param name="u" value="P" valuetype="REF"/><param name="f" value="F" valuetype="DATA"/></object>',
        ),
    ),
    expect: ['ref-not-uri', 'file-in-param'],
  },
  // BIND-05
  {
    rule: 'BIND-05',
    polarity: 'positive',
    name: 'record fields of a text entry from the list in info§2.4.2.2',
    xml: recordItem('integerValue', 'integer'),
  },
  {
    rule: 'BIND-05',
    polarity: 'negative',
    name: 'an unknown record field, and a field with the wrong base type',
    xml: item(
      resp(
        'RESPONSE',
        'record',
        null,
        '<qti-correct-response><qti-value field-identifier="foo" base-type="string">x</qti-value><qti-value field-identifier="floatValue" base-type="string">1</qti-value></qti-correct-response>',
      ) + body('<qti-text-entry-interaction response-identifier="RESPONSE"/>'),
    ),
    expect: ['unknown-field', 'field-type'],
    severities: ['warning', 'warning'],
  },
  {
    rule: 'BIND-05',
    polarity: 'negative',
    name: 'an unknown field read in response processing',
    xml: recordItem(
      'stringValue',
      'string',
      outc() +
        rp(
          setOut(
            'SCORE',
            `<qti-field-value field-identifier="nope">${v('RESPONSE')}</qti-field-value>`,
          ),
        ),
    ).replace('<qti-item-body>', '<qti-item-body>'),
    expect: ['unknown-field'],
  },
  // PCI-05
  {
    rule: 'PCI-05',
    polarity: 'positive',
    name: 'module is one of the configured modules, or the configuration is a file we cannot read',
    xml: pciDoc('tap', modules('tap', 'other')),
  },
  {
    rule: 'PCI-05',
    polarity: 'negative',
    name: 'module is not among the configured modules',
    xml: pciDoc('shading', modules('tap')),
    expect: ['module-not-configured'],
    severities: ['warning'],
  },
  {
    rule: 'PCI-05',
    polarity: 'positive',
    name: 'module named only in the resolution file of the package, in the default place or the one the PCI names',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(res('a', ITEM, 'a.xml')),
        'a.xml': pciDoc('tap', ''),
        'modules/module_resolution.js': '{ "waitSeconds": 60, "paths": { "tap": "modules/tap" } }',
      },
    },
    target: 'a.xml',
  },
  {
    rule: 'PCI-05',
    polarity: 'positive',
    name: 'near miss: a resolution file we cannot read is not judged',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(res('a', ITEM, 'a.xml')),
        'a.xml': pciDoc('shading', modules('tap')),
        'modules/module_resolution.js': 'define(function () { return window.config; });',
      },
    },
    target: 'a.xml',
  },
  {
    rule: 'PCI-05',
    polarity: 'negative',
    name: 'the resolution file of the package does not name the module either',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(res('a', ITEM, 'a.xml')),
        'a.xml': pciDoc('shading', modules('tap')),
        'modules/module_resolution.js': '{ "paths": { "other": "modules/other" } }',
      },
    },
    target: 'a.xml',
    expect: ['module-not-configured'],
  },
  {
    rule: 'PCI-05',
    polarity: 'negative',
    name: 'no qti-interaction-modules: the default resolution file decides',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(res('a', ITEM, 'a.xml')),
        'a.xml': pciDoc('shading', ''),
        'modules/module_resolution.js': '{ "paths": { "tap": "modules/tap" } }',
      },
    },
    target: 'a.xml',
    expect: ['module-not-configured'],
  },
  // PKG-04 for tests
  {
    rule: 'PKG-04',
    polarity: 'negative',
    name: 'metadata identifier of a test differs from the test identifier (info§4.4.1)',
    pkg: {
      files: {
        'imsmanifest.xml': manifest(
          res(
            't',
            TEST,
            't.xml',
            '<metadata><lom:lom><lom:general><lom:identifier><lom:entry>other</lom:entry></lom:identifier></lom:general></lom:lom></metadata>',
          ),
        ),
        't.xml': t1(sec(itemRef('a'))),
      },
    },
    target: 't.xml',
    expect: ['identifier-mismatch'],
  },
];
