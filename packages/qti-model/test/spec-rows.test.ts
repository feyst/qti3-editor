import { describe, expect, it } from 'vitest';
import { parseItem, QTI_ASI_NAMESPACE, rp } from '../src';

/**
 * Behaviour the coverage matrix asks for that the other engine tests do not name: each test says
 * which spec paragraph it pins down in its title (`[ref]`, scanned by the coverage test).
 */
const NS = QTI_ASI_NAMESPACE;
const item = (body: string): string =>
  `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false">${body}</qti-assessment-item>`;
const OUT_F = `<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>`;
const flt = (n: number): rp.Value => rp.float(n);
const customRp = (score: number): string =>
  `<qti-response-processing xmlns="${NS}"><qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">${String(score)}</qti-base-value></qti-set-outcome-value></qti-response-processing>`;

describe('response processing template and template-location (info§4.6)', () => {
  const xml = (attrs: string): string => item(`${OUT_F}<qti-response-processing ${attrs}/>`);

  it('[info§4.6.2#RootCharacteristic_ResponseProcessing.Attr_template-location] a template that cannot be found by its URI is fetched from template-location', () => {
    const asked: string[] = [];
    const resolveTemplate = (uri: string): string => {
      asked.push(uri);
      if (uri === 'templates/custom.xml') return customRp(4);
      throw new Error('offline');
    };
    const r = rp.runResponseProcessing(
      parseItem(
        xml('template="https://example.org/custom" template-location="templates/custom.xml"'),
      ).root,
      { resolveTemplate },
    );
    expect(r.outcomes['SCORE']).toEqual(flt(4));
    expect(r.messages).toEqual([]);
    expect(asked).toEqual(['https://example.org/custom', 'templates/custom.xml']);
  });

  it('[info§4.6.2#RootCharacteristic_ResponseProcessing.Attr_template-location] a standard template is known by its identifier: template-location is ignored', () => {
    const asked: string[] = [];
    const r = rp.runResponseProcessing(
      parseItem(
        `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false"><qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>${OUT_F}<qti-response-processing template="${rp.rpTemplateUri('match_correct')}" template-location="templates/match_correct.xml"/></qti-assessment-item>`,
      ).root,
      {
        responses: { RESPONSE: rp.single('identifier', 'A') },
        resolveTemplate: (uri) => {
          asked.push(uri);
          return customRp(9);
        },
      },
    );
    expect(asked).toEqual([]);
    expect(r.outcomes['SCORE']).not.toEqual(flt(9));
  });

  it('[info§4.6.1#RootCharacteristic_ResponseProcessing.Attr_template | info§4.6.2#RootCharacteristic_ResponseProcessing.Attr_template-location] neither the URI nor the location can be read: reported, nothing runs', () => {
    const r = rp.runResponseProcessing(
      parseItem(xml('template="https://example.org/custom" template-location="nowhere.xml"')).root,
      {
        resolveTemplate: () => {
          throw new Error('offline');
        },
      },
    );
    expect(r.messages.map((m) => m.code)).toEqual(['rp.template-unavailable']);
    expect(r.outcomes['SCORE']).not.toEqual(flt(9));
  });

  it('[info§4.6.1#RootCharacteristic_ResponseProcessing.Attr_template] rules inside the item win over the template', () => {
    const r = rp.runResponseProcessing(
      parseItem(
        item(
          `${OUT_F}<qti-response-processing template="https://example.org/custom" template-location="x.xml"><qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value></qti-response-processing>`,
        ),
      ).root,
      { resolveTemplate: () => customRp(9) },
    );
    expect(r.outcomes['SCORE']).toEqual(flt(1));
  });
});

describe('qti-custom-operator (info§5.37)', () => {
  const run = (attrs: string): ReturnType<typeof rp.runResponseProcessing> =>
    rp.runResponseProcessing(
      parseItem(
        item(
          `${OUT_F}<qti-response-processing><qti-set-outcome-value identifier="SCORE"><qti-custom-operator ${attrs}/></qti-set-outcome-value></qti-response-processing>`,
        ),
      ).root,
    );

  it('[info§5.37.1#DataCharacteristic_CustomOperator.Attr_class | info§5.37.2#DataCharacteristic_CustomOperator.Attr_definition] an operator this engine does not know gives NULL and names its class and definition', () => {
    const r = run('class="marker" definition="urn:example:marker"');
    expect(r.outcomes['SCORE']).toBeNull();
    expect(r.messages).toEqual([
      expect.objectContaining({
        code: 'rp.custom-operator-unsupported',
        params: { class: 'marker', definition: 'urn:example:marker', name: 'urn:example:marker' },
      }),
    ]);
  });

  it('[info§5.37.1#DataCharacteristic_CustomOperator.Attr_class | info§5.37.2#DataCharacteristic_CustomOperator.Attr_definition] the message names the operator by its definition, else by its class, else it has no name', () => {
    const byClass = run('class="marker"');
    expect(byClass.messages).toEqual([
      expect.objectContaining({
        code: 'rp.custom-operator-unsupported',
        params: { class: 'marker', definition: '', name: 'marker' },
      }),
    ]);
    const bare = run('');
    expect(bare.outcomes['SCORE']).toBeNull();
    expect(bare.messages).toEqual([
      expect.objectContaining({ code: 'rp.custom-operator-unnamed' }),
    ]);
    expect(rp.processingMessagesEn['rp.custom-operator-unnamed']).not.toContain('{');
    expect(rp.processingMessagesEn['rp.custom-operator-unsupported']).toContain('{name}');
  });

  it('[info§10.1#Extensions] attributes of another namespace on the operator are carried along and do not change the outcome', () => {
    const r = run('class="c" definition="urn:d" xmlns:x="urn:ext" x:mode="strict"');
    expect(r.outcomes['SCORE']).toBeNull();
    expect(r.messages.map((m) => m.code)).toEqual(['rp.custom-operator-unsupported']);
  });
});
