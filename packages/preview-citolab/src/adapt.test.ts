import { describe, expect, it } from 'vitest';
import { adaptForPlayer, dropRulesOfNonlinearParts, moduleId } from './adapt';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const item = (declarations: string, condition: string): string =>
  `<qti-assessment-item xmlns="${NS}" identifier="q" title="q" adaptive="false" time-dependent="false">
  ${declarations}
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body><p>Type: <qti-text-entry-interaction response-identifier="RESPONSE"/></p></qti-item-body>
  <qti-response-processing><qti-response-condition><qti-response-if>${condition}
    <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
  </qti-response-if></qti-response-condition></qti-response-processing>
</qti-assessment-item>`;

const LEVEL = `<qti-context-declaration identifier="LEVEL" cardinality="single" base-type="identifier">
    <qti-default-value><qti-value>basic</qti-value></qti-default-value>
  </qti-context-declaration>`;
const MATCH_LEVEL = `<qti-match><qti-variable identifier="LEVEL"/><qti-base-value base-type="identifier">advanced</qti-base-value></qti-match>`;

const parse = (xml: string): XMLDocument => new DOMParser().parseFromString(xml, 'application/xml');
const named = (doc: XMLDocument, name: string): Element[] =>
  Array.from(doc.getElementsByTagName('*')).filter((el) => el.localName === name);
const declaration = (doc: XMLDocument, identifier: string): Element | undefined =>
  named(doc, 'qti-outcome-declaration').find((d) => d.getAttribute('identifier') === identifier);
const defaults = (el: Element | undefined): string[] =>
  el
    ? Array.from(el.getElementsByTagName('*'))
        .filter((v) => v.localName === 'qti-value')
        .map((v) => v.textContent)
    : [];

describe('adaptForPlayer', () => {
  it('turns a context declaration into an outcome with its own default when nothing is given', () => {
    const doc = parse(item(LEVEL, MATCH_LEVEL));
    const changes = adaptForPlayer(doc);
    expect(named(doc, 'qti-context-declaration')).toHaveLength(0);
    const decl = declaration(doc, 'LEVEL');
    expect(decl?.getAttribute('base-type')).toBe('identifier');
    expect(decl?.getAttribute('cardinality')).toBe('single');
    expect(decl?.namespaceURI).toBe(NS);
    expect(defaults(decl)).toEqual(['basic']);
    expect(changes).toEqual([
      {
        kind: 'context-variable',
        identifier: 'LEVEL',
        value: ['basic'],
        playerIdentifier: 'LEVEL',
      },
    ]);
  });

  it('uses the value from outside instead of the default', () => {
    const doc = parse(item(LEVEL, MATCH_LEVEL));
    const changes = adaptForPlayer(doc, { LEVEL: 'advanced' });
    expect(defaults(declaration(doc, 'LEVEL'))).toEqual(['advanced']);
    expect(changes[0]?.value).toEqual(['advanced']);
  });

  it('a value from outside that is empty leaves the variable without a value', () => {
    const doc = parse(item(LEVEL, MATCH_LEVEL));
    const changes = adaptForPlayer(doc, { LEVEL: null });
    expect(defaults(declaration(doc, 'LEVEL'))).toEqual([]);
    expect(changes[0]?.value).toEqual([]);
  });

  it('keeps every value of a container', () => {
    const tags = `<qti-context-declaration identifier="TAGS" cardinality="multiple" base-type="identifier"/>`;
    const doc = parse(item(tags, MATCH_LEVEL.replace('LEVEL', 'TAGS')));
    adaptForPlayer(doc, { TAGS: ['a', 'b'] });
    expect(declaration(doc, 'TAGS')?.getAttribute('cardinality')).toBe('multiple');
    expect(defaults(declaration(doc, 'TAGS'))).toEqual(['a', 'b']);
  });

  it('gives a field of QTI_CONTEXT a variable of its own, once', () => {
    const field = `<qti-field-value field-identifier="candidateIdentifier"><qti-variable identifier="QTI_CONTEXT"/></qti-field-value>`;
    const doc = parse(
      item(
        '',
        `<qti-and><qti-is-null>${field}</qti-is-null><qti-is-null>${field}</qti-is-null></qti-and>`,
      ),
    );
    const changes = adaptForPlayer(doc, { 'QTI_CONTEXT.candidateIdentifier': 'c-17' });
    expect(named(doc, 'qti-field-value')).toHaveLength(0);
    expect(changes).toEqual([
      {
        kind: 'context-field',
        identifier: 'QTI_CONTEXT.candidateIdentifier',
        value: ['c-17'],
        playerIdentifier: 'QTI_CONTEXT_candidateIdentifier',
      },
    ]);
    expect(defaults(declaration(doc, 'QTI_CONTEXT_candidateIdentifier'))).toEqual(['c-17']);
    const refs = named(doc, 'qti-variable').map((v) => v.getAttribute('identifier'));
    expect(refs).toEqual(['QTI_CONTEXT_candidateIdentifier', 'QTI_CONTEXT_candidateIdentifier']);
  });

  it('declares a variable that names nothing, without a value', () => {
    const doc = parse(item('', MATCH_LEVEL.replace('LEVEL', 'NOPE')));
    const changes = adaptForPlayer(doc);
    expect(changes).toEqual([
      { kind: 'undeclared-variable', identifier: 'NOPE', value: [], playerIdentifier: 'NOPE' },
    ]);
    expect(defaults(declaration(doc, 'NOPE'))).toEqual([]);
    // The new declaration stands with the others, before the body.
    const order = Array.from(doc.documentElement.children).map((c) => c.localName);
    expect(order.indexOf('qti-outcome-declaration')).toBeLessThan(order.indexOf('qti-item-body'));
    expect(order.lastIndexOf('qti-outcome-declaration')).toBeLessThan(
      order.indexOf('qti-item-body'),
    );
  });

  it('leaves an item without such references alone', () => {
    const xml = item('', `<qti-is-null><qti-variable identifier="RESPONSE"/></qti-is-null>`);
    const doc = parse(xml);
    expect(adaptForPlayer(doc)).toEqual([]);
    expect(new XMLSerializer().serializeToString(doc)).toBe(
      new XMLSerializer().serializeToString(parse(xml)),
    );
  });

  it('built-in variables are not taken for undeclared ones', () => {
    const doc = parse(
      item(
        '',
        `<qti-gt><qti-variable identifier="numAttempts"/><qti-base-value base-type="integer">1</qti-base-value></qti-gt>`,
      ),
    );
    expect(adaptForPlayer(doc)).toEqual([]);
  });

  it('gives the player the picture of a graphic interaction as img (citolab-issues.md, issue 23)', () => {
    const doc =
      parse(`<qti-assessment-item xmlns="${NS}" identifier="g" title="g" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-item-body>
    <qti-hotspot-interaction response-identifier="RESPONSE" max-choices="1">
      <object type="image/png" data="images/ukair.png" width="206" height="280">UK airports</object>
      <qti-hotspot-choice identifier="A" shape="circle" coords="77,115,8"/>
    </qti-hotspot-interaction>
    <qti-position-object-stage>
      <object type="image/png" data="images/uk.png" width="206" height="280">UK</object>
      <qti-position-object-interaction response-identifier="RESPONSE" max-choices="1">
        <object type="image/png" data="images/airport.png" width="16" height="16">Airport</object>
      </qti-position-object-interaction>
    </qti-position-object-stage>
    <p><object type="image/png" data="images/other.png">Not in a graphic interaction</object></p>
    <qti-graphic-order-interaction response-identifier="RESPONSE"><object type="video/mp4" data="clip.mp4"/></qti-graphic-order-interaction>
  </qti-item-body>
</qti-assessment-item>`);
    const changes = adaptForPlayer(doc);
    expect(changes.map((c) => [c.kind, c.identifier])).toEqual([
      ['picture', 'images/ukair.png'],
      ['picture', 'images/uk.png'],
      ['picture', 'images/airport.png'],
    ]);
    const img = named(doc, 'img');
    expect(img.map((i) => i.getAttribute('src'))).toEqual([
      'images/ukair.png',
      'images/uk.png',
      'images/airport.png',
    ]);
    expect(img[0]?.getAttribute('alt')).toBe('UK airports');
    expect(img[0]?.getAttribute('width')).toBe('206');
    expect(img[0]?.getAttribute('height')).toBe('280');
    expect(img[0]?.namespaceURI).toBe(NS);
    // Only the picture of a graphic interaction, and only a picture.
    expect(named(doc, 'object').map((o) => o.getAttribute('data'))).toEqual([
      'images/other.png',
      'clip.mp4',
    ]);
  });
});

const PCI = (attributes: string, children: string): string =>
  `<qti-assessment-item xmlns="${NS}" identifier="p" title="p" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/>
  <qti-item-body>
    <qti-portable-custom-interaction response-identifier="RESPONSE" custom-interaction-type-identifier="urn:x:y" ${attributes}>
      <qti-prompt>How well?</qti-prompt>${children}
      <qti-interaction-markup><div><img src="x" onerror="alert(1)"/></div></qti-interaction-markup>
    </qti-portable-custom-interaction>
  </qti-item-body>
</qti-assessment-item>`;
const MODULES = (paths: string): string =>
  `<qti-interaction-modules><qti-interaction-module id="likert" ${paths}/></qti-interaction-modules>`;
const inPackage = (href: string): string | undefined =>
  href === 'modules/likert.js' ? 'blob:app/1' : undefined;

describe('adaptForPlayer: custom question (PCI)', () => {
  it('runs nothing from the package unless asked: the player gets the prompt and a notice', () => {
    const doc = parse(PCI('module="likert"', MODULES('primary-path="modules/likert.js"')));
    adaptForPlayer(doc, {}, { notice: 'Not run.' });
    expect(named(doc, 'qti-portable-custom-interaction')).toHaveLength(0);
    expect(named(doc, 'img')).toHaveLength(0);
    expect(named(doc, 'qti-item-body')[0]?.textContent).toContain('How well?');
    expect(named(doc, 'qti-item-body')[0]?.textContent).toContain('Not run.');
  });

  it('[info§5.77] points the module at the file of the package', () => {
    const doc = parse(
      PCI(
        'module="likert" data-require-js-url="https://example.com/r.js" data-base-url="https://example.com/" data-label="x"',
        MODULES('primary-path="modules/likert.js" fallback-path="https://example.com/f.js"'),
      ),
    );
    adaptForPlayer(doc, {}, { notice: 'Not run.', file: inPackage });
    const module = named(doc, 'qti-interaction-module')[0];
    expect(module?.getAttribute('primary-path')).toBe('blob:app/1');
    expect(module?.hasAttribute('fallback-path')).toBe(false);
    const pci = named(doc, 'qti-portable-custom-interaction')[0];
    expect(pci?.hasAttribute('data-require-js-url')).toBe(false);
    expect(pci?.hasAttribute('data-base-url')).toBe(false);
    expect(pci?.getAttribute('data-label')).toBe('x');
  });

  it('never loads a module from outside the package', () => {
    for (const paths of [
      'primary-path="https://example.com/likert.js"',
      'primary-path="data:text/javascript,alert(1)"',
      'primary-path="modules/gone.js"',
      '',
    ]) {
      const doc = parse(PCI('module="likert"', paths === '' ? '' : MODULES(paths)));
      adaptForPlayer(doc, {}, { notice: 'Not run.', file: inPackage });
      expect(named(doc, 'qti-portable-custom-interaction'), paths).toHaveLength(0);
    }
  });
});

describe('adaptForPlayer: module configuration files (info§5.77, impl§3.7.12.2)', () => {
  const files: Record<string, string> = {
    'modules/likert': 'blob:app/likert',
    'modules/jquery': 'blob:app/jquery',
    'modules/spare': 'blob:app/spare',
    'modules/own': 'blob:app/own',
  };
  const json = (paths: Record<string, unknown>) => JSON.stringify({ waitSeconds: 5, paths });
  const configs: Record<string, string> = {
    'modules/module_resolution.js': json({ likert: 'modules/likert', jquery: 'modules/jquery' }),
    'modules/fallback_module_resolution.js': json({ likert: 'modules/spare' }),
    'cfg/own.js': json({ likert: ['https://example.com/x', 'modules/own'] }),
    'cfg/broken.js': 'define({',
  };
  const run = (xml: string): XMLDocument => {
    const doc = parse(xml);
    adaptForPlayer(
      doc,
      {},
      { notice: 'Not run.', file: (href) => files[href], text: (href) => configs[href] },
    );
    return doc;
  };
  const paths = (doc: XMLDocument) =>
    named(doc, 'qti-interaction-module').map((m) => [
      m.getAttribute('id'),
      m.getAttribute('primary-path'),
      m.getAttribute('fallback-path'),
    ]);

  it('[info§5.77.1 | info§5.77.2] reads the default configuration files', () => {
    expect(paths(run(PCI('module="likert"', '')))).toEqual([
      ['likert', 'blob:app/likert', 'blob:app/spare'],
      ['jquery', 'blob:app/jquery', null],
    ]);
  });

  it('reads the configuration the item names, never a file from elsewhere', () => {
    const doc = run(
      PCI(
        'module="likert"',
        '<qti-interaction-modules primary-configuration="cfg/own.js" secondary-configuration="cfg/broken.js"><qti-interaction-module id="likert"/></qti-interaction-modules>',
      ),
    );
    expect(paths(doc)).toEqual([['likert', 'blob:app/own', null]]);
  });

  it('[info§7.17.2] a path on the module overrides the configuration', () => {
    const doc = run(PCI('module="likert"', MODULES('primary-path="modules/own"')));
    expect(paths(doc)[0]).toEqual(['likert', 'blob:app/own', 'blob:app/spare']);
  });

  it('[info§5.106.2] without @module the first module of the list is loaded', () => {
    const doc = run(PCI('', MODULES('primary-path="modules/likert"')));
    expect(named(doc, 'qti-portable-custom-interaction')[0]?.getAttribute('module')).toBe('likert');
  });
});

describe('adaptForPlayer: files next to a module (ADR 0071)', () => {
  it('names a neighbour as RequireJS asks for it from the module', () => {
    expect(moduleId('main', 'helper')).toBe('helper');
    expect(moduleId('main', 'lib/words')).toBe('lib/words');
    expect(moduleId('pci/main', 'lib/words')).toBe('pci/lib/words');
    expect(moduleId('pci/main', '../shared/util')).toBe('shared/util');
    expect(moduleId('main', '../shared/util')).toBe('../shared/util');
    expect(moduleId('lib/words', '../shout')).toBe('shout');
  });

  it('[info§5.77] gives every other script of the package its own module, next to the one that starts', () => {
    const doc = parse(PCI('module="likert"', MODULES('primary-path="modules/likert.js"')));
    adaptForPlayer(
      doc,
      {},
      {
        notice: 'Not run.',
        file: inPackage,
        scripts: (href) =>
          href === 'modules/likert.js'
            ? [
                { path: 'lib/scale', url: 'blob:app/scale' },
                { path: 'likert', url: 'blob:app/again' },
              ]
            : [],
      },
    );
    expect(
      named(doc, 'qti-interaction-module').map((m) => [
        m.getAttribute('id'),
        m.getAttribute('primary-path'),
      ]),
    ).toEqual([
      ['likert', 'blob:app/1'],
      ['lib/scale', 'blob:app/scale'],
    ]);
    expect(named(doc, 'qti-portable-custom-interaction')[0]?.getAttribute('module')).toBe('likert');
  });
});

describe('dropRulesOfNonlinearParts (info§2.8.3; citolab-issues.md, issue 24)', () => {
  const T = `<qti-assessment-test xmlns="${NS}" identifier="t" title="t">
  <qti-test-part identifier="lin" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="A" visible="true">
      <qti-pre-condition><qti-base-value base-type="boolean">false</qti-base-value></qti-pre-condition>
      <qti-assessment-item-ref identifier="a" href="a.xml"><qti-branch-rule target="EXIT_TEST"><qti-base-value base-type="boolean">true</qti-base-value></qti-branch-rule></qti-assessment-item-ref>
    </qti-assessment-section>
  </qti-test-part>
  <qti-test-part identifier="free" navigation-mode="nonlinear" submission-mode="individual">
    <qti-pre-condition><qti-base-value base-type="boolean">true</qti-base-value></qti-pre-condition>
    <qti-assessment-section identifier="B" title="B" visible="true">
      <qti-pre-condition><qti-base-value base-type="boolean">false</qti-base-value></qti-pre-condition>
      <qti-assessment-item-ref identifier="b" href="b.xml"><qti-pre-condition><qti-base-value base-type="boolean">false</qti-base-value></qti-pre-condition></qti-assessment-item-ref>
      <qti-assessment-item-ref identifier="c" href="c.xml"><qti-branch-rule target="EXIT_TEST"><qti-base-value base-type="boolean">true</qti-base-value></qti-branch-rule></qti-assessment-item-ref>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;
  const parse = () => new DOMParser().parseFromString(T, 'application/xml').documentElement;
  const count = (el: Element, part: string, name: string) =>
    Array.from(el.getElementsByTagName('*'))
      .filter((p) => p.localName === 'qti-test-part' && p.getAttribute('identifier') === part)
      .flatMap((p) => Array.from(p.getElementsByTagName('*')))
      .filter((x) => x.localName === name).length;

  it('removes the rules inside a nonlinear part and keeps those of a linear part', () => {
    const root = parse();
    expect(dropRulesOfNonlinearParts(root)).toBe(3);
    expect(count(root, 'free', 'qti-branch-rule')).toBe(0);
    expect(count(root, 'lin', 'qti-pre-condition')).toBe(1);
    expect(count(root, 'lin', 'qti-branch-rule')).toBe(1);
  });
  it('keeps the pre-condition of the nonlinear part itself (info§5.159.7)', () => {
    const root = parse();
    dropRulesOfNonlinearParts(root);
    expect(count(root, 'free', 'qti-pre-condition')).toBe(1);
  });
});
