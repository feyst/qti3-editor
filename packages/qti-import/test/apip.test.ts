/**
 * APIP accessibility information of a QTI 2.x item becomes QTI 3.0.1 catalogs
 * (1EdTech "APIP to QTI 3 Migration" §3 to §7; info§8.38 SupportEnum; info§5.28).
 */
import { describe, expect, it } from 'vitest';
import { parseXml, type XmlElement } from '@qti3-editor/qti-model';
import { convertQti2, plainText, type ImportMessage, type ImportReport } from '../src';
import { validateXsd } from './helpers';

const NS22 = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
const NS_APIP = 'http://www.imsglobal.org/xsd/apip/apipv1p0/imsapip_qtiv1p0';

const item = (body: string, apip: string) =>
  `<?xml version="1.0" encoding="UTF-8"?>
<assessmentItem xmlns="${NS22}" identifier="i" title="t" adaptive="false" timeDependent="false">
<responseDeclaration identifier="RESPONSE" cardinality="single" baseType="identifier"><correctResponse><value>A</value></correctResponse></responseDeclaration>
<itemBody>
${body}
</itemBody>
<apipAccessibility xmlns="${NS_APIP}">${apip}</apipAccessibility>
</assessmentItem>`;

const BODY = `<p id="p1">Indicate which statement is accurate.</p>
<choiceInteraction id="int1" responseIdentifier="RESPONSE" shuffle="false" maxChoices="1"><prompt id="q1">Pick</prompt><simpleChoice id="c1" identifier="A">True</simpleChoice><simpleChoice identifier="B">False</simpleChoice></choiceInteraction>`;

const full = `<contentLinkInfo qtiLinkIdentifierRef="p1"><textLink><fullString/></textLink></contentLinkInfo>`;
const object = (id: string) =>
  `<contentLinkInfo qtiLinkIdentifierRef="${id}"><objectLink/></contentLinkInfo>`;
const word = (id: string, n: number) =>
  `<contentLinkInfo qtiLinkIdentifierRef="${id}"><textLink><wordLink>${String(n)}</wordLink></textLink></contentLinkInfo>`;

const access = (id: string, link: string, info: string) =>
  `<accessElement identifier="${id}">${link}<relatedElementInfo>${info}</relatedElementInfo></accessElement>`;
const info = (...elements: string[]) =>
  `<accessibilityInfo>${elements.join('')}</accessibilityInfo>`;

const spoken = (text: string) =>
  `<spoken><textToSpeechPronunciation contentLinkIdentifier="t">${text}</textToSpeechPronunciation></spoken>`;

const all = (el: XmlElement, name: string): XmlElement[] => [
  ...(el.name === name ? [el] : []),
  ...el.children.flatMap((c) => (c.kind === 'element' ? all(c, name) : [])),
];
const first = (el: XmlElement, name: string): XmlElement => must(all(el, name)[0]);
function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('not found');
  return value;
}
const textOf = (el: XmlElement): string =>
  el.children
    .map((c) => (c.kind === 'element' ? textOf(c) : c.kind === 'text' ? c.value : ''))
    .join('');

function convert(body: string, apip: string) {
  const r = convertQti2(item(body, apip));
  const root = parseXml(r.output ?? '').root;
  const catalogs = all(root, 'qti-catalog');
  const catalogOf = (id: string): XmlElement | undefined => {
    const target = [...walk(root)].find((e) => e.attributes['id'] === id);
    return catalogs.find((c) => c.attributes['id'] === target?.attributes['data-catalog-idref']);
  };
  const cards = (id: string) => all(catalogOf(id) ?? root, 'qti-card');
  const card = (id: string, support: string) =>
    must(cards(id).find((c) => c.attributes['support'] === support));
  return { ...r, root, catalogs, cards, card };
}
function* walk(el: XmlElement): Generator<XmlElement> {
  yield el;
  for (const c of el.children) if (c.kind === 'element') yield* walk(c);
}
const parts = (report: ImportReport, code: string): string[] =>
  report.messages.flatMap((m) => (m.code === code && m.part ? [m.part] : []));
const valid = async (output: string | null) => {
  const r = await validateXsd({ item: output ?? '' }, 'asi-3.0.1');
  expect(r['item']).toEqual(expect.objectContaining({ errors: [] }));
};

describe('APIP content becomes a catalog (migr§3, info§5.28)', () => {
  it('[migr§5.1.2] the reading script is a spoken card on the element it points to', async () => {
    const r = convert(
      BODY,
      info(
        access(
          'ae1',
          full,
          `<spoken><spokenText contentLinkIdentifier="s">Script</spokenText><textToSpeechPronunciation contentLinkIdentifier="t">Pronounced</textToSpeechPronunciation></spoken>`,
        ),
      ),
    );
    expect(textOf(r.card('p1', 'spoken'))).toBe('Pronounced');
    expect(textOf(r.card('p1', 'ext:apip-spoken-text'))).toBe('Script');
    expect(parts(r.report, 'import.apip-converted')).toEqual(['spoken']);
    expect(parts(r.report, 'import.apip-dropped')).toEqual([]);
    expect(r.report.draft).toBe(false);
    await valid(r.output);
  });

  it('[migr§5.1.2] a recording is a qti-file-href of a card entry for computer read aloud', async () => {
    const r = convert(
      BODY,
      info(
        access(
          'ae1',
          full,
          `<spoken><audioFileInfo contentLinkIdentifier="a1" mimeType="audio/mpeg"><fileHref>sound/1.mp3</fileHref><voiceType>Human</voiceType><voiceSpeed>Fast</voiceSpeed><startTime>00:00:01</startTime><duration>00:00:04</duration></audioFileInfo><spokenText contentLinkIdentifier="s">Script</spokenText></spoken>`,
        ),
      ),
    );
    const entry = first(r.card('p1', 'spoken'), 'qti-card-entry');
    expect(entry.attributes['data-reading-type']).toBe('computer-read-aloud');
    expect(entry.attributes['data-recording-source']).toBe('human');
    const file = first(entry, 'qti-file-href');
    expect(file.attributes['mime-type']).toBe('audio/mpeg');
    expect(textOf(file)).toBe('sound/1.mp3#t=00:00:01,00:00:05');
    expect(textOf(first(entry, 'qti-html-content'))).toBe('Script');
    expect(parts(r.report, 'import.apip-dropped')).toEqual(['voice-speed']);
    await valid(r.output);
  });

  it('[migr§5.1.2] SSML stays SSML, in the namespace of QTI 3.0', async () => {
    const r = convert(
      BODY,
      info(
        access(
          'ae1',
          full,
          `<spoken><textToSpeechPronunciationSSML><s:sub xmlns:s="http://www.w3.org/2010/10/synthesis" alias="Froyd">Freud</s:sub></textToSpeechPronunciationSSML></spoken>`,
        ),
      ),
    );
    const sub = first(r.card('p1', 'spoken'), 'sub');
    expect(sub.attributes['alias']).toBe('Froyd');
    expect(r.output).toContain('http://www.w3.org/2001/10/synthesis');
    await valid(r.output);
  });

  it('[info§8.38] braille and tactile text become braille and tactile cards', async () => {
    const r = convert(
      BODY,
      info(
        access(
          'ae1',
          full,
          `<brailleText><brailleTextString contentLinkIdentifier="b">braille words</brailleTextString></brailleText><tactileFile><tactileAudioText contentLinkIdentifier="ta">feel this</tactileAudioText><tactileBrailleText contentLinkIdentifier="tb">dots</tactileBrailleText></tactileFile>`,
        ),
      ),
    );
    expect(textOf(r.card('p1', 'braille'))).toBe('braille words');
    expect(textOf(r.card('p1', 'tactile'))).toBe('feel this');
    expect(textOf(r.card('p1', 'ext:apip-tactile-braille'))).toBe('dots');
    await valid(r.output);
  });

  it('[migr§5.3] sign language videos become entries per language, ASL the default', async () => {
    const video = (file: string, cues: string) =>
      `<videoFileInfo contentLinkIdentifier="v${file}" mimeType="video/mp4"><fileHref>${file}.mp4</fileHref>${cues}</videoFileInfo>`;
    const r = convert(
      BODY,
      info(
        access(
          'ae1',
          object('int1'),
          `<signing><signFileASL>${video('asl', '<startCue>00:00:00</startCue><endCue>00:00:20</endCue>')}</signFileASL><signFileSignedEnglish>${video('se', '')}<boneAnimationVideoFile contentLinkIdentifier="bone"><fileHref>bone.xyz</fileHref></boneAnimationVideoFile></signFileSignedEnglish></signing>`,
        ),
      ),
    );
    const entries = all(r.card('int1', 'sign-language'), 'qti-card-entry');
    expect(entries.map((e) => e.attributes['xml:lang'])).toEqual(['ase', 'eng-US']);
    expect(entries.map((e) => e.attributes['default'])).toEqual(['true', undefined]);
    expect(entries.map((e) => all(e, 'source')[0]?.attributes['src'])).toEqual([
      'asl.mp4#t=00:00:00,00:00:20',
      'se.mp4',
    ]);
    expect(parts(r.report, 'import.apip-dropped')).toEqual(['signing-animation']);
    await valid(r.output);
  });

  it('[migr§4.4, §4.5] translation, guidance and emphasis on one word share one catalog', async () => {
    const r = convert(
      BODY,
      info(
        access(
          'ae1',
          word('p1', 5),
          `<keyWordEmphasis/><guidance><languageLearnerSupport><supportOrder>1</supportOrder><textString contentLinkIdentifier="n">Accurate means correct.</textString></languageLearnerSupport></guidance><keyWordTranslation><definitionId xml:lang="es"><textString contentLinkIdentifier="k1">preciso</textString></definitionId><definitionId xml:lang="de"><textString contentLinkIdentifier="k2">genau</textString></definitionId></keyWordTranslation>`,
        ),
      ),
    );
    const span = first(r.root, 'span');
    expect(textOf(span)).toBe('accurate');
    expect(span.attributes['class']).toBe('qti-keyword-emphasis');
    expect(textOf(first(r.root, 'p'))).toBe('Indicate which statement is accurate.');
    const catalog = must(
      r.catalogs.find((c) => c.attributes['id'] === span.attributes['data-catalog-idref']),
    );
    const cards = all(catalog, 'qti-card');
    expect(cards.map((c) => c.attributes['support']).sort()).toEqual([
      'keyword-translation',
      'linguistic-guidance',
    ]);
    const translation = must(cards.find((c) => c.attributes['support'] === 'keyword-translation'));
    expect(
      all(translation, 'qti-card-entry').map((e) => [e.attributes['xml:lang'], textOf(e).trim()]),
    ).toEqual([
      ['es', 'preciso'],
      ['de', 'genau'],
    ]);
    await valid(r.output);
  });

  it('two access elements on one element fill one catalog; a second card of a kind is reported', async () => {
    const braille = `<brailleText><brailleTextString contentLinkIdentifier="b">dots</brailleTextString></brailleText>`;
    const r = convert(
      BODY,
      info(
        access('ae1', full, spoken('one')),
        access('ae2', object('p1'), braille),
        access('ae3', object('p1'), spoken('two')),
      ),
    );
    expect(r.catalogs).toHaveLength(1);
    expect(r.cards('p1').map((c) => c.attributes['support'])).toEqual(['spoken', 'braille']);
    expect(parts(r.report, 'import.apip-dropped')).toEqual(['duplicate']);
    await valid(r.output);
  });

  it('a link that cannot be followed is reported and nothing is written for it', async () => {
    const chars = `<contentLinkInfo qtiLinkIdentifierRef="p1"><textLink><characterStringLink><startCharacter>0</startCharacter><stopCharacter>4</stopCharacter></characterStringLink></textLink></contentLinkInfo>`;
    for (const link of [
      chars,
      object('nowhere'),
      word('p1', 99),
      `<contentLinkInfo apipLinkIdentifierRef="s"><objectLink/></contentLinkInfo>`,
    ]) {
      const r = convert(BODY, info(access('ae1', link, spoken('x'))));
      expect(r.catalogs).toEqual([]);
      expect(parts(r.report, 'import.apip-dropped')).toEqual(['link']);
      await valid(r.output);
    }
  });

  it('[migr§2.4] what QTI 3.0 has no place for is reported per part', async () => {
    const r = convert(
      BODY,
      `<externalSupplementalAccessibility><textToSpeechLexicon source="l.pls"/></externalSupplementalAccessibility>` +
        info(
          access(
            'ae1',
            full,
            `<scaffold><revealOrder>1</revealOrder></scaffold><chunk/><structuredMask><answerOption>true</answerOption></structuredMask><answerReduction><removeTagGroup><removeTagGroupOrder>1</removeTagGroupOrder><removeTagIdRef>c1</removeTagIdRef></removeTagGroup></answerReduction><revealAlternativeRepresentation><textString contentLinkIdentifier="r">easier</textString></revealAlternativeRepresentation>`,
          ),
        ),
    );
    expect(parts(r.report, 'import.apip-dropped').sort()).toEqual([
      'answer-reduction',
      'chunk',
      'lexicon',
      'masking',
      'reveal',
      'scaffold',
    ]);
    expect(r.output).not.toContain('apip');
    await valid(r.output);
  });

  it('[migr§2.4] cognitive guidance is kept as an extension card and reported', async () => {
    const r = convert(
      BODY,
      info(
        access(
          'ae1',
          full,
          `<guidance><cognitiveGuidanceSupport><supportOrder>1</supportOrder><textString contentLinkIdentifier="c">Think of a map.</textString></cognitiveGuidanceSupport></guidance>`,
        ),
      ),
    );
    expect(textOf(r.card('p1', 'ext:apip-cognitive-guidance'))).toBe('Think of a map.');
    expect(parts(r.report, 'import.apip-dropped')).toEqual(['cognitive-guidance']);
    await valid(r.output);
  });

  it('[migr§6] companion materials move to qti-companion-materials-info; a reading passage is reported', async () => {
    const r = convert(
      BODY,
      `<companionMaterialsInfo><calculator><calculatorType>Basic</calculatorType><description>Four functions</description></calculator><protractor><description>Protractor</description><incrementSI><majorIncrement unit="Radian">1</majorIncrement></incrementSI></protractor><physicalMaterial>String</physicalMaterial><readingPassage mimeType="text/html"><fileHref>passage.html</fileHref></readingPassage></companionMaterialsInfo>`,
    );
    const materials = first(r.root, 'qti-companion-materials-info');
    expect(textOf(first(materials, 'qti-calculator-type'))).toBe('basic');
    expect(all(materials, 'qti-increment-si')).toHaveLength(1);
    expect(textOf(first(materials, 'qti-physical-material'))).toBe('String');
    expect(parts(r.report, 'import.apip-converted')).toEqual(['materials']);
    expect(parts(r.report, 'import.apip-dropped')).toEqual(['reading-passage']);
    await valid(r.output);
  });

  it('[migr§1.1.6] a reading order is only noted: QTI 3.0 reads in document order', () => {
    const r = convert(
      BODY,
      `<inclusionOrder><textOnlyDefaultOrder><elementOrder identifierRef="ae1"><order>1</order></elementOrder></textOnlyDefaultOrder></inclusionOrder>` +
        info(access('ae1', full, spoken('x'))),
    );
    const order = r.report.messages.find((m) => m.part === 'order');
    expect(order?.level).toBe('info');
    expect(order?.code).toBe('import.apip-converted');
  });

  it('an empty APIP block gives no message', () => {
    expect(convert(BODY, '').report.messages).toEqual([]);
  });

  it('every part has a sentence for a teacher, without QTI names', () => {
    const PARTS = [
      'spoken',
      'braille',
      'tactile',
      'signing',
      'translation',
      'guidance',
      'emphasis',
      'materials',
      'order',
      'voice-speed',
      'signing-animation',
      'cognitive-guidance',
      'duplicate',
      'link',
      'reading-passage',
      'lexicon',
      'reveal',
      'masking',
      'scaffold',
      'chunk',
      'answer-reduction',
      'other',
    ] as const;
    for (const code of ['import.apip-converted', 'import.apip-dropped'] as const)
      for (const part of PARTS) {
        const message: ImportMessage = { level: 'info', code, part, text: 'x', path: '/' };
        const sentence = plainText(message);
        expect(sentence).not.toMatch(/<|qti-|\bAPIP\b|\bSSML\b|\b[a-z]+[A-Z][A-Za-z]*\b/);
        expect(sentence.length).toBeGreaterThan(20);
      }
  });

  it('[migr§3] a shared stimulus gets its catalog too', async () => {
    const r = convertQti2(
      `<?xml version="1.0" encoding="UTF-8"?>
<assessmentStimulus xmlns="${NS22}" identifier="s" title="t"><stimulusBody><p id="p1">Read this.</p></stimulusBody><apipAccessibility xmlns="${NS_APIP}">${info(access('ae1', full, spoken('Read this')))}</apipAccessibility></assessmentStimulus>`,
      {},
      ['assessmentStimulus'],
    );
    const stimulus = parseXml(r.output ?? '').root;
    expect(all(stimulus, 'qti-catalog')).toHaveLength(1);
    expect(all(stimulus, 'p')[0]?.attributes['data-catalog-idref']).toBe('ae1');
    await valid(r.output);
  });
});
