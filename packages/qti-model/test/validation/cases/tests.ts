import { itemRef, part, section, test, item, type RuleCase } from '../builders';

const linear = 'navigation-mode="linear" submission-mode="individual"';
const sec = (inner: string, id = 's1', attrs = ''): string => section(inner, id, attrs);
const t1 = (inner: string, partAttrs = linear): string => test(part(inner, partAttrs));
const branch = (target: string): string =>
  `<qti-branch-rule target="${target}"><qti-base-value base-type="boolean">true</qti-base-value></qti-branch-rule>`;
const pre =
  '<qti-pre-condition><qti-base-value base-type="boolean">true</qti-base-value></qti-pre-condition>';
const itemDoc = (inner = '<qti-item-body><p>x</p></qti-item-body>', attrs = ''): string =>
  item(inner, attrs);

const simultaneous = 'navigation-mode="linear" submission-mode="simultaneous"';
const tf = (access: string): string =>
  `<qti-test-feedback outcome-identifier="FB" show-hide="show" identifier="x" access="${access}"><qti-content-body><p>f</p></qti-content-body></qti-test-feedback>`;
const branchOnScore = (target: string): string =>
  `<qti-branch-rule target="${target}"><qti-lt><qti-variable identifier="SCORE_A"/><qti-base-value base-type="integer">3</qti-base-value></qti-lt></qti-branch-rule>`;

export const testCases: RuleCase[] = [
  {
    rule: 'TEST-02',
    polarity: 'positive',
    name: 'EXIT_SECTION on a nested section and on an item ref',
    xml: t1(
      sec(
        sec(branch('EXIT_SECTION') + itemRef('a', 'a.xml'), 's2') +
          itemRef('b', 'b.xml', branch('EXIT_SECTION')),
      ),
    ),
  },
  {
    rule: 'TEST-02',
    polarity: 'negative',
    name: 'EXIT_SECTION on a section directly in a test part is a warning (ADR 0037)',
    xml: t1(sec(branch('EXIT_SECTION') + itemRef('a', 'a.xml'))),
    expect: ['exit-section-at-top'],
    severities: ['warning'],
  },
  {
    rule: 'TEST-09',
    polarity: 'positive',
    name: 'individual part: a branch rule on a section may read an outcome',
    xml: t1(sec(branchOnScore('EXIT_TEST') + itemRef('a', 'a.xml'))),
  },
  {
    rule: 'TEST-09',
    polarity: 'positive',
    name: 'simultaneous: a rule on the test part itself may read an outcome',
    xml: test(part(branchOnScore('EXIT_TEST') + sec(itemRef('a', 'a.xml')), simultaneous)),
  },
  {
    rule: 'TEST-09',
    polarity: 'positive',
    name: 'simultaneous: a pre-condition without outcome expressions',
    xml: t1(sec(itemRef('a', 'a.xml', pre)), simultaneous),
  },
  {
    rule: 'TEST-09',
    polarity: 'positive',
    name: 'simultaneous and nonlinear: TEST-01 reports it, not TEST-09',
    xml: t1(
      sec(branchOnScore('EXIT_TEST') + itemRef('a', 'a.xml')),
      'navigation-mode="nonlinear" submission-mode="simultaneous"',
    ),
  },
  {
    rule: 'TEST-09',
    polarity: 'negative',
    name: 'simultaneous linear part: a branch rule on a section reads an outcome',
    xml: t1(sec(branchOnScore('EXIT_TEST') + itemRef('a', 'a.xml')), simultaneous),
    expect: ['reads-outcome-before-submission'],
    severities: ['warning'],
  },
  {
    rule: 'TEST-09',
    polarity: 'positive',
    name: 'individual part: feedback during the test is fine',
    xml: test(part(sec(itemRef('a', 'a.xml')) + tf('during'))),
  },
  {
    rule: 'TEST-09',
    polarity: 'positive',
    name: 'simultaneous part: feedback at the end is fine',
    xml: test(part(sec(itemRef('a', 'a.xml')) + tf('atEnd'), simultaneous)),
  },
  {
    rule: 'TEST-09',
    polarity: 'negative',
    name: 'simultaneous part: feedback during the test works as at the end',
    xml: test(part(sec(itemRef('a', 'a.xml')) + tf('during'), simultaneous)),
    expect: ['during-feedback'],
    severities: ['warning'],
  },
  {
    rule: 'TEST-01',
    polarity: 'positive',
    name: 'pre-condition in a linear test part',
    xml: t1(sec(itemRef('a', 'a.xml', pre))),
  },
  {
    rule: 'TEST-01',
    polarity: 'negative',
    name: 'pre-condition on an item ref in a non-linear test part',
    xml: t1(
      sec(itemRef('a', 'a.xml', pre)),
      'navigation-mode="nonlinear" submission-mode="individual"',
    ),
    expect: ['nonlinear-ignored'],
    severities: ['warning'],
  },
  {
    rule: 'TEST-02',
    polarity: 'positive',
    name: 'branch to a later item and to EXIT_TEST',
    xml: t1(sec(itemRef('a', 'a.xml', branch('b')) + itemRef('b', 'b.xml', branch('EXIT_TEST')))),
  },
  {
    rule: 'TEST-02',
    polarity: 'negative',
    name: 'branch to an unknown target and backwards',
    xml: t1(
      sec(
        itemRef('a', 'a.xml') +
          itemRef('b', 'b.xml', branch('nope')) +
          itemRef('c', 'c.xml', branch('a')),
      ),
    ),
    expect: ['unknown-target', 'not-forward'],
  },
  {
    rule: 'TEST-02',
    polarity: 'negative',
    name: 'a jump from an item to a test part',
    xml: test(
      part(sec(itemRef('a', 'a.xml', branch('p2')))) +
        part(sec(itemRef('b'), 's2'), undefined, 'p2'),
    ),
    expect: ['part-target'],
  },
  {
    rule: 'TEST-02',
    polarity: 'negative',
    name: 'a jump from an item to an item of another test part',
    xml: test(
      part(sec(itemRef('a', 'a.xml', branch('b')))) +
        part(sec(itemRef('b'), 's2'), undefined, 'p2'),
    ),
    expect: ['other-part'],
  },
  {
    rule: 'TEST-02',
    polarity: 'negative',
    name: 'a jump from a test part to an item',
    xml: test(part(branch('a') + sec(itemRef('a', 'a.xml')))),
    expect: ['needs-part'],
  },
  {
    rule: 'TEST-03',
    polarity: 'positive',
    name: 'select 1 of 2 children',
    xml: t1(sec('<qti-selection select="1"/>' + itemRef('a') + itemRef('b'))),
  },
  {
    rule: 'TEST-03',
    polarity: 'negative',
    name: 'select 3 of 2 children; two required with select 1',
    xml: t1(
      sec('<qti-selection select="3"/>' + itemRef('a') + itemRef('b')) +
        sec(
          '<qti-selection select="1"/><qti-assessment-item-ref identifier="c" href="c.xml" required="true"/><qti-assessment-item-ref identifier="d" href="d.xml" required="true"/>',
          's2',
        ),
    ),
    expect: ['select-exceeds-children', 'required-exceeds-select'],
  },
  {
    rule: 'TEST-03',
    polarity: 'positive',
    name: 'with-replacement allows select above the number of children',
    xml: t1(sec('<qti-selection select="3" with-replacement="true"/>' + itemRef('a'))),
  },
  {
    rule: 'TEST-04',
    polarity: 'positive',
    name: 'unique identifiers',
    xml: t1(sec(itemRef('a') + itemRef('b'))),
  },
  {
    rule: 'TEST-04',
    polarity: 'negative',
    name: 'duplicate identifier and a dot',
    xml: t1(sec(itemRef('a') + itemRef('a') + itemRef('b.c'))),
    expect: ['duplicate', 'dot-in-identifier'],
  },
  {
    rule: 'TEST-05',
    polarity: 'positive',
    name: 'non-adaptive item in a simultaneous test part',
    pkg: {
      files: {
        'imsmanifest.xml':
          '<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"/>',
        'a.xml': itemDoc(),
        't.xml': t1(
          sec(itemRef('a', 'a.xml')),
          'navigation-mode="linear" submission-mode="simultaneous"',
        ),
      },
    },
    target: 't.xml',
  },
  {
    rule: 'TEST-05',
    polarity: 'negative',
    name: 'adaptive item in a simultaneous test part',
    pkg: {
      files: {
        'imsmanifest.xml':
          '<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"/>',
        'a.xml': itemDoc('<qti-item-body><p>x</p></qti-item-body>', 'adaptive="true"'),
        't.xml': t1(
          sec(itemRef('a', 'a.xml')),
          'navigation-mode="linear" submission-mode="simultaneous"',
        ),
      },
    },
    target: 't.xml',
    expect: ['adaptive-in-simultaneous'],
  },
  {
    rule: 'TEST-06',
    polarity: 'positive',
    name: 'allow-skipping in an individual test part',
    xml: t1('<qti-item-session-control allow-skipping="true"/>' + sec(itemRef('a'))),
  },
  {
    rule: 'TEST-06',
    polarity: 'negative',
    name: 'allow-skipping in a simultaneous part; min-time in a non-linear part',
    xml: test(
      part(
        '<qti-item-session-control allow-skipping="true"/>' + sec(itemRef('a')),
        'navigation-mode="linear" submission-mode="simultaneous"',
      ) +
        part(
          sec(itemRef('b') + '<qti-time-limits min-time="5"/>', 's2'),
          'navigation-mode="nonlinear" submission-mode="individual"',
          'p2',
        ),
    ),
    expect: ['individual-only', 'linear-only'],
    severities: ['warning', 'warning'],
  },
  {
    rule: 'TEST-07',
    polarity: 'positive',
    name: 'item ref to an item in the package',
    pkg: {
      files: {
        'imsmanifest.xml':
          '<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"/>',
        'a.xml': itemDoc(),
        't.xml': t1(sec(itemRef('a', 'a.xml'))),
      },
    },
    target: 't.xml',
  },
  {
    rule: 'TEST-07',
    polarity: 'negative',
    name: 'item ref to a missing file, and to a file that is not an item',
    pkg: {
      files: {
        'imsmanifest.xml':
          '<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"/>',
        'b.xml': t1(sec(itemRef('x'))),
        't.xml': t1(sec(itemRef('a', 'missing.xml') + itemRef('b', 'b.xml'))),
      },
    },
    target: 't.xml',
    expect: ['file-missing', 'wrong-root'],
  },
  {
    rule: 'TEST-07',
    polarity: 'negative',
    name: 'weight that the item ref does not have',
    xml: test(
      part(sec(itemRef('a', 'a.xml', '<qti-weight identifier="W" value="1"/>'))) +
        '<qti-outcome-processing>' +
        `<qti-set-outcome-value identifier="X"><qti-sum><qti-variable identifier="a.SCORE" weight-identifier="Z"/></qti-sum></qti-set-outcome-value></qti-outcome-processing>`,
      '',
    ),
    expect: ['unknown-weight'],
  },
  {
    rule: 'TEST-07',
    polarity: 'negative',
    name: 'variable mapping from an outcome the item does not have',
    pkg: {
      files: {
        'imsmanifest.xml':
          '<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"/>',
        'a.xml': itemDoc(),
        't.xml': t1(
          sec(
            itemRef(
              'a',
              'a.xml',
              '<qti-variable-mapping source-identifier="NOPE" target-identifier="X"/>',
            ),
          ),
        ),
      },
    },
    target: 't.xml',
    expect: ['unknown-source-variable'],
  },
  {
    rule: 'STIM-01',
    polarity: 'positive',
    name: 'unique stimulus refs to a stimulus',
    pkg: {
      files: {
        'imsmanifest.xml':
          '<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"><resources><resource identifier="r" type="imsqti_stimulus_xmlv3p0" href="s.xml"><file href="s.xml"/></resource></resources></manifest>',
        's.xml':
          '<qti-assessment-stimulus xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="s" title="S"><qti-stimulus-body><p>x</p></qti-stimulus-body></qti-assessment-stimulus>',
        'i.xml': item('<qti-assessment-stimulus-ref identifier="r1" href="s.xml"/>'),
      },
    },
    target: 'i.xml',
  },
  {
    rule: 'STIM-01',
    polarity: 'negative',
    name: 'duplicate stimulus ref identifier',
    xml: item(
      '<qti-assessment-stimulus-ref identifier="r1" href="s.xml"/><qti-assessment-stimulus-ref identifier="r1" href="t.xml"/>',
    ),
    expect: ['duplicate'],
  },
  {
    rule: 'STIM-01',
    polarity: 'negative',
    name: 'stimulus ref to a file that is not in the package: one report, owned by STIM-01',
    pkg: {
      files: {
        'imsmanifest.xml':
          '<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"/>',
        'i.xml': item('<qti-assessment-stimulus-ref identifier="r1" href="gone.xml"/>'),
      },
    },
    target: 'i.xml',
    expect: ['file-missing'],
  },
  {
    rule: 'STIM-01',
    polarity: 'negative',
    name: 'stimulus ref to an item: one report (wrong root), not also not-a-resource',
    pkg: {
      files: {
        'imsmanifest.xml':
          '<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"/>',
        's.xml': itemDoc(),
        'i.xml': item('<qti-assessment-stimulus-ref identifier="r1" href="s.xml"/>'),
      },
    },
    target: 'i.xml',
    expect: ['wrong-root'],
  },
  {
    rule: 'STIM-01',
    polarity: 'negative',
    name: 'stimulus ref to a stimulus that is not a resource of its own',
    pkg: {
      files: {
        'imsmanifest.xml':
          '<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"/>',
        's.xml':
          '<qti-assessment-stimulus xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="s" title="S"><qti-stimulus-body><p>x</p></qti-stimulus-body></qti-assessment-stimulus>',
        'i.xml': item('<qti-assessment-stimulus-ref identifier="r1" href="s.xml"/>'),
      },
    },
    target: 'i.xml',
    expect: ['not-a-resource'],
  },
  {
    rule: 'STIM-01',
    polarity: 'negative',
    name: 'stimulus ref to a resource of the wrong type',
    pkg: {
      files: {
        'imsmanifest.xml':
          '<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"><resources><resource identifier="r" type="imsqti_test_xmlv3p0" href="s.xml"><file href="s.xml"/></resource></resources></manifest>',
        's.xml':
          '<qti-assessment-stimulus xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="s" title="S"><qti-stimulus-body><p>x</p></qti-stimulus-body></qti-assessment-stimulus>',
        'i.xml': item('<qti-assessment-stimulus-ref identifier="r1" href="s.xml"/>'),
      },
    },
    target: 'i.xml',
    expect: ['wrong-resource-type'],
  },
  {
    rule: 'TIME-01',
    polarity: 'positive',
    name: 'test: ITEM.duration on a time-dependent item',
    pkg: {
      files: {
        'imsmanifest.xml':
          '<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"/>',
        'a.xml': itemDoc('<qti-item-body><p>x</p></qti-item-body>', 'time-dependent="true"'),
        't.xml': test(
          part(sec(itemRef('a', 'a.xml'))) +
            '<qti-outcome-processing><qti-set-outcome-value identifier="X"><qti-variable identifier="a.duration"/></qti-set-outcome-value></qti-outcome-processing>',
        ),
      },
    },
    target: 't.xml',
  },
  {
    rule: 'TIME-01',
    polarity: 'negative',
    name: 'test: ITEM.duration on an item that is not time-dependent',
    pkg: {
      files: {
        'imsmanifest.xml':
          '<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"/>',
        'a.xml': itemDoc(),
        't.xml': test(
          part(sec(itemRef('a', 'a.xml'))) +
            '<qti-outcome-processing><qti-set-outcome-value identifier="X"><qti-variable identifier="a.duration"/></qti-set-outcome-value></qti-outcome-processing>',
        ),
      },
    },
    target: 't.xml',
    expect: ['duration-needs-time-dependent'],
  },
  {
    rule: 'TEST-08',
    polarity: 'positive',
    name: 'section with an item ref',
    xml: t1(sec(itemRef('a'))),
  },
  {
    rule: 'TEST-08',
    polarity: 'negative',
    name: 'section with only a rubric block',
    xml: t1(
      sec(
        '<qti-rubric-block view="candidate" use="x"><qti-content-body><p>r</p></qti-content-body></qti-rubric-block>',
      ),
    ),
    expect: ['empty-section'],
  },
  {
    rule: 'TEST-08',
    polarity: 'negative',
    name: 'section without anything in it',
    xml: t1(sec('')),
    expect: ['empty-section'],
  },
  {
    rule: 'TEST-08',
    polarity: 'negative',
    name: 'an empty section next to a section with an item',
    xml: t1(sec(itemRef('a'), 's1') + sec('', 's2')),
    expect: ['empty-section'],
  },
  {
    rule: 'TPL-01',
    polarity: 'negative',
    name: 'test: template-default for a variable the item does not have',
    pkg: {
      files: {
        'imsmanifest.xml':
          '<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"/>',
        'a.xml': itemDoc(),
        't.xml': t1(
          sec(
            itemRef(
              'a',
              'a.xml',
              '<qti-template-default template-identifier="N"><qti-base-value base-type="integer">1</qti-base-value></qti-template-default>',
            ),
          ),
        ),
      },
    },
    target: 't.xml',
    expect: ['template-default-unknown'],
  },
];
