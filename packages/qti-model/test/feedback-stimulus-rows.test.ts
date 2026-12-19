import { describe, expect, it } from 'vitest';
import { parseDocument, parseItem, QTI_ASI_NAMESPACE, rp, serializeXml } from '../src';
import { validateXsd } from './helpers/validate';

/**
 * Feedback visibility per element and the attributes of stimuli and feedback that the model must
 * keep as they are. The spec paragraph of every attribute is in the title (`[ref]`).
 */
const NS = QTI_ASI_NAMESPACE;
const id = (s: string): rp.Value => rp.single('identifier', s);
const ids = (...v: string[]): rp.Value => rp.container('multiple', 'identifier', v);

const itemXml = (body: string, modal = ''): string =>
  `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false">
    <qti-outcome-declaration identifier="FB" cardinality="multiple" base-type="identifier"/>
    <qti-item-body>${body}</qti-item-body>${modal}
  </qti-assessment-item>`;
const state = (outcomes: Record<string, rp.Value>): rp.ItemFeedbackState => ({
  outcomes,
  startOutcomes: {},
  attempts: 1,
  maxAttempts: 2,
});
const visible = (xml: string, outcomes: Record<string, rp.Value>): boolean[] =>
  rp.itemFeedbackVisibility(parseItem(xml).root, state(outcomes)).map((e) => e.visible);

describe('feedback elements follow outcome-identifier, identifier and show-hide', () => {
  const xml = itemXml(
    `<qti-feedback-block outcome-identifier="FB" identifier="a"><qti-content-body><p>A</p></qti-content-body></qti-feedback-block>
     <qti-feedback-block outcome-identifier="FB" identifier="a" show-hide="hide"><qti-content-body><p>not A</p></qti-content-body></qti-feedback-block>
     <p><qti-feedback-inline outcome-identifier="FB" identifier="b">B</qti-feedback-inline></p>`,
    `<qti-modal-feedback outcome-identifier="FB" identifier="a" show-hide="show" title="Well done"><qti-content-body><p>m</p></qti-content-body></qti-modal-feedback>
     <qti-modal-feedback outcome-identifier="FB" identifier="b" show-hide="hide" title="Hint"><qti-content-body><p>n</p></qti-content-body></qti-modal-feedback>`,
  );

  it('[info§5.52.1#DataCharacteristic_FeedbackInline.Attr_outcome-identifier | info§5.52.2#DataCharacteristic_FeedbackInline.Attr_identifier | info§5.52.3#DataCharacteristic_FeedbackInline.Attr_show-hide] inline feedback shows when the outcome holds its identifier', () => {
    const inline = (o: Record<string, rp.Value>): boolean | undefined =>
      rp
        .itemFeedbackVisibility(parseItem(xml).root, state(o))
        .find((e) => e.element === 'qti-feedback-inline')?.visible;
    expect(inline({ FB: ids('b') })).toBe(true);
    expect(inline({ FB: ids('a') })).toBe(false);
    expect(inline({ FB: null })).toBe(false);
  });

  it('[info§5.93.1#DataCharacteristic_ModalFeedback.Attr_outcome-identifier | info§5.93.2#DataCharacteristic_ModalFeedback.Attr_show-hide | info§5.93.3#DataCharacteristic_ModalFeedback.Attr_identifier] modal feedback: show when the outcome holds the identifier, hide when it does not', () => {
    const modal = (o: Record<string, rp.Value>): boolean[] =>
      rp
        .itemFeedbackVisibility(parseItem(xml).root, state(o))
        .filter((e) => e.element === 'qti-modal-feedback')
        .map((e) => e.visible);
    expect(modal({ FB: ids('a') })).toEqual([true, true]);
    expect(modal({ FB: ids('b') })).toEqual([false, false]);
    expect(modal({ FB: null })).toEqual([false, true]);
  });

  it('[info§5.148#Data_TemplateBlockFeedbackBlock | info§5.148.1#DataCharacteristic_TemplateBlockFeedbackBlock.Attr_outcome-identifier | info§5.148.2#DataCharacteristic_TemplateBlockFeedbackBlock.Attr_show-hide | info§5.148.3#DataCharacteristic_TemplateBlockFeedbackBlock.Attr_identifier] feedback inside a template block is decided by its own outcome, as outside one', () => {
    const nested = itemXml(
      `<qti-template-block template-identifier="T" identifier="x"><qti-content-body>
        <qti-feedback-block outcome-identifier="FB" identifier="a"><qti-content-body><p>A</p></qti-content-body></qti-feedback-block>
        <qti-feedback-block outcome-identifier="FB" identifier="a" show-hide="hide"><qti-content-body><p>no A</p></qti-content-body></qti-feedback-block>
      </qti-content-body></qti-template-block>`,
    );
    expect(visible(nested, { FB: id('a') })).toEqual([true, false]);
    expect(visible(nested, { FB: id('z') })).toEqual([false, true]);
  });
});

const written: Record<string, string> = {};
function keeps(xml: string, name: string): void {
  const out = serializeXml(parseDocument(xml));
  expect(serializeXml(parseDocument(out))).toBe(out);
  for (const m of xml.matchAll(/\s([\w:-]+)="([^"]*)"/g)) {
    const a = m[1] ?? '';
    if (a === 'xmlns' || a.startsWith('xmlns:')) continue;
    expect(out, `${a} kept`).toContain(`${a}="${m[2] ?? ''}"`);
  }
  written[name] = out;
}

describe('attributes of feedback and stimuli are kept as they are', () => {
  it('[info§5.93.4#DataCharacteristic_ModalFeedback.Attr_title | info§5.93.5#DataCharacteristic_ModalFeedback.Attr_dataExtension | info§5.157.6#DataCharacteristic_TestFeedback.Attr_dataExtension] the title and data-* of modal feedback and test feedback', () => {
    keeps(
      itemXml(
        '<p>x</p>',
        `<qti-modal-feedback outcome-identifier="FB" identifier="a" show-hide="show" title="Well done" data-tone="warm"><qti-content-body><p>m</p></qti-content-body></qti-modal-feedback>`,
      ),
      'modal.xml',
    );
    keeps(
      `<qti-assessment-test xmlns="${NS}" identifier="t" title="t">
        <qti-outcome-declaration identifier="FB" cardinality="single" base-type="identifier"/>
        <qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual">
          <qti-assessment-section identifier="S" title="S" visible="true"><qti-assessment-item-ref identifier="q" href="q.xml"/></qti-assessment-section>
        </qti-test-part>
        <qti-test-feedback access="atEnd" outcome-identifier="FB" identifier="done" show-hide="show" title="End" data-x="1"><qti-content-body><p>end</p></qti-content-body></qti-test-feedback>
      </qti-assessment-test>`,
      'testfb.xml',
    );
  });

  it('[info§4.3.1#RootCharacteristic_AssessmentStimulus.Attr_identifier | info§4.3.2#RootCharacteristic_AssessmentStimulus.Attr_title | info§4.3.3#RootCharacteristic_AssessmentStimulus.Attr_label | info§4.3.5#RootCharacteristic_AssessmentStimulus.Attr_tool-name | info§4.3.6#RootCharacteristic_AssessmentStimulus.Attr_tool-version | info§4.3.7#RootCharacteristic_AssessmentStimulus.Attr_dataExtension | info§5.16.4#DataCharacteristic_BaseSequence.Attr_language] a stimulus keeps its identifier, title, label, tool name and version, data-* and the language of its body', () => {
    keeps(
      `<qti-assessment-stimulus xmlns="${NS}" identifier="Stim1" title="A passage" label="passage" tool-name="editor" tool-version="1.0" data-source="x" xml:lang="en">
        <qti-stimulus-body xml:lang="nl"><p>Tekst</p></qti-stimulus-body>
      </qti-assessment-stimulus>`,
      'stimulus.xml',
    );
  });

  it('[info§7.6.1#DerivedCharacteristic_AssessmentStimulusRef.Attr_identifier | info§7.6.2#DerivedCharacteristic_AssessmentStimulusRef.Attr_href | info§7.6.3#DerivedCharacteristic_AssessmentStimulusRef.Attr_title | info§7.6.4#DerivedCharacteristic_AssessmentStimulusRef.Attr_dataExtension] a stimulus reference in an item keeps its identifier, href, title and data-*', () => {
    keeps(
      `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false">
        <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
        <qti-assessment-stimulus-ref identifier="Stim1" href="../passages/p.xml" title="A passage" data-role="main"/>
        <qti-item-body><p>Read the passage.</p></qti-item-body>
      </qti-assessment-item>`,
      'stimref.xml',
    );
  });

  it('[asi-3.0.1] what was written is valid against the XSD (one run for all of the above)', async () => {
    const r = await validateXsd(written);
    expect(Object.keys(r).sort()).toEqual(Object.keys(written).sort());
    for (const [name, result] of Object.entries(r)) expect(result.errors, name).toEqual([]);
  });
});
