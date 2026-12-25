// @vitest-environment jsdom
/**
 * What the adapter does for the Citolab player that the player does not do itself
 * (`docs/team/citolab-10-overstap.md`, rows 8, 12 and 13; citolab-issues.md, issue 23), in the real
 * player: red when a workaround is gone or an upgrade of qti-components changes what it leans on.
 * What needs layout (empty table rows) is in apps/web/e2e/citolab-preview.spec.ts.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { mountPreviewItem, type PreviewItem } from './index';
import { fakeInternals } from './jsdom-internals';
import { loadPreviewRenderer } from './renderer';

fakeInternals();

/** A glossary entry: support content, shown only on request (impl§3.7.10), never as item text. */
const GLOSSARY = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="glossary1" title="Glossary" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-item-body>
    <p>The <span data-catalog-idref="speed">average speed</span> is not the top speed.</p>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>Is that true?</qti-prompt>
      <qti-simple-choice identifier="A">Yes</qti-simple-choice>
      <qti-simple-choice identifier="B">No</qti-simple-choice>
    </qti-choice-interaction>
    <qti-rubric-block use="instructions" view="candidate tutor"><qti-content-body><p>Take your time.</p></qti-content-body></qti-rubric-block>
    <qti-rubric-block use="scoring" view="scorer"><qti-content-body><p>Give 1 point for no.</p></qti-content-body></qti-rubric-block>
  </qti-item-body>
  <qti-catalog-info>
    <qti-catalog id="speed">
      <qti-card support="glossary-on-screen">
        <qti-html-content><p>How far you go in one hour.</p></qti-html-content>
      </qti-card>
    </qti-catalog>
  </qti-catalog-info>
</qti-assessment-item>`;

/** A text entry named by its author, a long answer and a slider named by their prompt. */
const INPUTS = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="inputs1" title="Inputs" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="T" cardinality="single" base-type="string"/>
  <qti-response-declaration identifier="E" cardinality="single" base-type="string"/>
  <qti-response-declaration identifier="S" cardinality="single" base-type="integer"/>
  <qti-item-body>
    <p>The capital of France is <qti-text-entry-interaction response-identifier="T" aria-label="Capital of France"/>.</p>
    <qti-extended-text-interaction response-identifier="E">
      <qti-prompt>Explain why.</qti-prompt>
    </qti-extended-text-interaction>
    <qti-slider-interaction response-identifier="S" lower-bound="0" upper-bound="10" step="1">
      <qti-prompt>How sure are you?</qti-prompt>
    </qti-slider-interaction>
  </qti-item-body>
</qti-assessment-item>`;

const HOTSPOT = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="airports" title="Airports" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <qti-hotspot-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>Where is Edinburgh?</qti-prompt>
      <object type="image/png" data="images/map.png" width="200" height="200">A map</object>
      <qti-hotspot-choice identifier="A" shape="circle" coords="50,50,10"/>
      <qti-hotspot-choice identifier="B" shape="circle" coords="150,150,10"/>
    </qti-hotspot-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>
`;

const OUTSIDE = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="outside1" title="Outside" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-context-declaration identifier="LEVEL" cardinality="single" base-type="identifier">
    <qti-default-value><qti-value>basic</qti-value></qti-default-value>
  </qti-context-declaration>
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>B</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
    <qti-default-value><qti-value>0</qti-value></qti-default-value>
  </qti-outcome-declaration>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>Which pigment makes a leaf green?</qti-prompt>
      <qti-simple-choice identifier="A">Xanthophyll</qti-simple-choice>
      <qti-simple-choice identifier="B">Chlorophyll</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing>
    <qti-response-condition>
      <qti-response-if>
        <qti-and>
          <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
          <qti-match><qti-variable identifier="LEVEL"/><qti-base-value base-type="identifier">basic</qti-base-value></qti-match>
          <qti-is-null><qti-variable identifier="GHOST"/></qti-is-null>
        </qti-and>
        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">2</qti-base-value></qti-set-outcome-value>
      </qti-response-if>
      <qti-response-else-if>
        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
      </qti-response-else-if>
    </qti-response-condition>
  </qti-response-processing>
</qti-assessment-item>
`;

/**
 * Template values in a formula and in an object parameter (ADR 0054 §1, info§2.3.3, §7.29.2): A has
 * math-variable and N has param-variable, both set to a fixed value so that the result is known.
 */
const EXPANDS = OUTSIDE.replace(
  /<qti-context-declaration[\s\S]*?<\/qti-context-declaration>\s*/,
  '',
)
  .replace(
    '<qti-item-body>',
    '<qti-template-declaration identifier="A" cardinality="single" base-type="integer" math-variable="true"/>\n  <qti-template-declaration identifier="N" cardinality="single" base-type="integer" param-variable="true"/>\n  <qti-template-processing><qti-set-template-value identifier="A"><qti-base-value base-type="integer">7</qti-base-value></qti-set-template-value><qti-set-template-value identifier="N"><qti-base-value base-type="integer">12</qti-base-value></qti-set-template-value></qti-template-processing>\n  <qti-item-body>\n    <p>Formula: <math xmlns="http://www.w3.org/1998/Math/MathML"><mi>A</mi><mo>+</mo><mi>B</mi></math></p>\n    <math xmlns="http://www.w3.org/1998/Math/MathML"><apply><plus/><ci>A</ci><cn>1</cn></apply></math>\n    <div><object data="data:text/plain,x" type="text/plain" width="10" height="10"><param name="size" value="N" valuetype="DATA"/><param name="other" value="N2" valuetype="DATA"/></object></div>',
  )
  .replace(
    /<qti-response-processing>[\s\S]*<\/qti-response-processing>/,
    '<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>',
  );

beforeAll(async () => {
  await loadPreviewRenderer();
}, 60_000);

async function mounted(
  xml: string,
  check: (host: HTMLElement, player: PreviewItem) => void | Promise<void>,
): Promise<void> {
  const host = document.createElement('div');
  document.body.append(host);
  const player = await mountPreviewItem(host, xml);
  try {
    await check(host, player);
  } finally {
    player.dispose();
    host.remove();
  }
}

describe('the adapter around the player', () => {
  it('[info§5.29 | impl§3.7.10] a glossary entry is not text of the question', () =>
    mounted(GLOSSARY, (host) => {
      expect(host.textContent).toContain('is not the top speed');
      expect(host.textContent).not.toContain('How far you go in one hour.');
      expect(host.querySelector('qti-catalog-info')).toBeNull();
    }));

  it('[info§5.120.2] the preview is a student: a block for scorers is left out and reported', () =>
    mounted(GLOSSARY, (host, player) => {
      const shown = [...host.querySelectorAll('qti-rubric-block')].map((el) =>
        el.classList.contains('show'),
      );
      expect(shown).toEqual([true, false]);
      expect(player.notShown.map((n) => n.views)).toEqual([['scorer']]);
    }));

  it('[info§7.1.5 | impl§5.1.1] every field and the slider have a name: the label or the prompt', () =>
    mounted(INPUTS, async (host) => {
      // The field itself, in the shadow root: the element already has the author's aria-label.
      const names = (selector: string) =>
        [...host.querySelectorAll(selector)].flatMap((el) =>
          [...(el.shadowRoot?.querySelectorAll('input, textarea') ?? [])].map((e) =>
            e.getAttribute('aria-label'),
          ),
        );
      await vi.waitFor(() => {
        expect(names('qti-text-entry-interaction')).toContain('Capital of France');
        expect(names('qti-extended-text-interaction')).toContain('Explain why.');
      });
      const slider = host.querySelector('qti-slider-interaction');
      expect(slider?.getAttribute('aria-label')).toBe('How sure are you?');
      expect(slider?.getAttribute('aria-valuenow')).toBe('0');
      expect(slider?.getAttribute('aria-valuetext')).toBe('No value');
    }));

  it('a hotspot picture written as object reaches the player as img, and the preview says so', () =>
    mounted(HOTSPOT, (host, player) => {
      expect(host.querySelectorAll('qti-hotspot-interaction img')).toHaveLength(1);
      expect(host.querySelector('qti-hotspot-interaction object')).toBeNull();
      expect(player.adjustments).not.toHaveLength(0);
    }));

  it('[info§5.151.4#DataCharacteristic_TemplateDeclaration.Attr_param-variable | info§5.151.5#DataCharacteristic_TemplateDeclaration.Attr_math-variable] template values stand in the formula and the object parameter (ADR 0054 §1)', () =>
    mounted(EXPANDS, (host) => {
      // mi to mn (the player does this itself), ci to cn (it does not), the other letter stays.
      const texts = (selector: string) =>
        [...host.querySelectorAll(selector)].map((el) => el.textContent);
      expect(texts('mn')).toEqual(['7']);
      expect(texts('cn')[0]).toBe('7');
      expect(texts('mi')).toEqual(['B']);
      expect(host.querySelector('param[name="size"]')?.getAttribute('value')).toBe('12');
      expect(host.querySelector('param[name="other"]')?.getAttribute('value')).toBe('N2');
    }));
});
