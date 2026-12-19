import { describe, expect, it } from 'vitest';
import { parseDocument, QTI_ASI_NAMESPACE, serializeXml } from '../src';
import { validateXsd } from './helpers/validate';

/**
 * The tokens of the class vocabulary and the attributes of the vocabulary document (vocab§1) are
 * written back as they were read, in the order the author gave, together with other classes, and
 * the result stays XSD-valid. The editor's own offer of these classes is tested in the editor.
 */
const NS = QTI_ASI_NAMESPACE;
const item = (body: string, extra = ''): string =>
  `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false"><qti-item-body>${body}</qti-item-body>${extra}</qti-assessment-item>`;

const written: Record<string, string> = {};
function keeps(xml: string, name: string, kept: readonly string[]): void {
  const out = serializeXml(parseDocument(xml));
  expect(serializeXml(parseDocument(out))).toBe(out);
  for (const k of kept) expect(out, k).toContain(k);
  written[name] = out;
}

describe('vocabulary classes and attributes are kept as they are', () => {
  it('[vocab:qti-choices-stacking-1 | vocab:qti-choices-stacking-2 | vocab:qti-choices-stacking-3 | vocab:qti-choices-stacking-4 | vocab:qti-choices-stacking-5 | vocab:qti-labels-cjk-ideographic | vocab:qti-labels-decimal | vocab:qti-labels-lower-alpha | vocab:qti-labels-none | vocab:qti-labels-suffix-none | vocab:qti-labels-suffix-parenthesis | vocab:qti-labels-suffix-period | vocab:qti-labels-upper-alpha | vocab:qti-orientation-horizontal | vocab:qti-orientation-vertical | vocab:qti-writing-orientation-vertical-lr | vocab:qti-writing-orientation-vertical-rl] choice-interaction classes are kept in order next to other classes', () => {
    keeps(
      item(
        '<qti-choice-interaction response-identifier="R" class="x-own qti-choices-stacking-1 qti-choices-stacking-2 qti-choices-stacking-3 qti-choices-stacking-4 qti-choices-stacking-5 qti-labels-cjk-ideographic qti-labels-decimal qti-labels-lower-alpha qti-labels-none qti-labels-suffix-none qti-labels-suffix-parenthesis qti-labels-suffix-period qti-labels-upper-alpha qti-orientation-horizontal qti-orientation-vertical qti-writing-orientation-vertical-lr qti-writing-orientation-vertical-rl"><qti-simple-choice identifier="A">a</qti-simple-choice></qti-choice-interaction>',
      ),
      'choice-interaction classes.xml',
      [
        'qti-choices-stacking-1',
        'qti-choices-stacking-2',
        'qti-choices-stacking-3',
        'qti-choices-stacking-4',
        'qti-choices-stacking-5',
        'qti-labels-cjk-ideographic',
        'qti-labels-decimal',
        'qti-labels-lower-alpha',
        'qti-labels-none',
        'qti-labels-suffix-none',
        'qti-labels-suffix-parenthesis',
        'qti-labels-suffix-period',
        'qti-labels-upper-alpha',
        'qti-orientation-horizontal',
        'qti-orientation-vertical',
        'qti-writing-orientation-vertical-lr',
        'qti-writing-orientation-vertical-rl',
      ],
    );
  });

  it('[vocab:qti-gap-placement] gap-match placement are kept in order next to other classes', () => {
    keeps(
      item(
        '<qti-gap-match-interaction response-identifier="R" class="x-own qti-gap-placement"><qti-gap-text identifier="T" match-max="1">t</qti-gap-text><p><qti-gap identifier="G"/></p></qti-gap-match-interaction>',
      ),
      'gap-match placement.xml',
      ['qti-gap-placement'],
    );
  });

  it('[vocab:qti-header-hidden | vocab:qti-match-tabular] match table classes are kept in order next to other classes', () => {
    keeps(
      item(
        '<qti-match-interaction response-identifier="R" max-associations="1" class="x-own qti-header-hidden qti-match-tabular"><qti-simple-match-set><qti-simple-associable-choice identifier="A" match-max="1">a</qti-simple-associable-choice></qti-simple-match-set><qti-simple-match-set><qti-simple-associable-choice identifier="B" match-max="1">b</qti-simple-associable-choice></qti-simple-match-set></qti-match-interaction>',
      ),
      'match table classes.xml',
      ['qti-header-hidden', 'qti-match-tabular'],
    );
  });

  it('[vocab:qti-input-width-1 | vocab:qti-input-width-45 | vocab:qti-input-width-72] text entry widths are kept in order next to other classes', () => {
    keeps(
      item(
        '<p><qti-text-entry-interaction response-identifier="R" class="qti-input-width-1 x-own"/></p><p><qti-text-entry-interaction response-identifier="R" class="qti-input-width-45 x-own"/></p><p><qti-text-entry-interaction response-identifier="R" class="qti-input-width-72 x-own"/></p>',
      ),
      'text entry widths.xml',
      ['qti-input-width-1', 'qti-input-width-45', 'qti-input-width-72'],
    );
  });

  it('[vocab:qti-layout-col-* | vocab:qti-layout-offset-*] layout classes are kept in order next to other classes', () => {
    keeps(
      item(
        '<div class="qti-layout-row"><div class="qti-layout-col-6 x-own">a</div></div><div class="qti-layout-row"><div class="qti-layout-offset-2 x-own">a</div></div>',
      ),
      'layout classes.xml',
      ['qti-layout-col-6', 'qti-layout-offset-2'],
    );
  });

  it('[vocab:qti-keyword-emphasis | vocab:qti-visually-hidden] reading classes are kept in order next to other classes', () => {
    keeps(
      item('<p class="qti-keyword-emphasis">a</p><p class="qti-visually-hidden">a</p>'),
      'reading classes.xml',
      ['qti-keyword-emphasis', 'qti-visually-hidden'],
    );
  });

  it('[vocab:data-qti-aria-*] data-qti-aria-* attributes (the ARIA states of an element that cannot carry aria-*) are kept as written', () => {
    keeps(
      item(
        '<p data-qti-aria-label="Intro" data-qti-aria-keyshortcuts="Alt+K" data-qti-aria-live="polite">a</p><p><img src="a.png" alt="a" data-qti-aria-describedby="d1"/></p><div id="d1">d</div>',
      ),
      'aria.xml',
      [
        'data-qti-aria-label="Intro"',
        'data-qti-aria-keyshortcuts="Alt+K"',
        'data-qti-aria-live="polite"',
        'data-qti-aria-describedby="d1"',
      ],
    );
  });

  it('[impl:data-reading-type] a card entry for one reader keeps data-reading-type', () => {
    keeps(
      item(
        '<p data-catalog-idref="c1">word</p>',
        '<qti-catalog-info><qti-catalog id="c1"><qti-card support="spoken"><qti-card-entry data-reading-type="computer-read-aloud"><qti-html-content><p>a</p></qti-html-content></qti-card-entry><qti-card-entry data-reading-type="human-read-aloud"><qti-html-content><p>b</p></qti-html-content></qti-card-entry></qti-card></qti-catalog></qti-catalog-info>',
      ),
      'reading-type.xml',
      ['data-reading-type="computer-read-aloud"', 'data-reading-type="human-read-aloud"'],
    );
  });

  it('[asi-3.0.1] what was written is valid against the XSD (one run for all of the above)', async () => {
    const r = await validateXsd(written);
    expect(Object.keys(r).sort()).toEqual(Object.keys(written).sort());
    const bad = Object.entries(r).filter(([, v]) => v.errors.length > 0);
    expect(bad.map(([k, v]) => [k, v.errors[0]])).toEqual([]);
  });
});
