/**
 * APIP accessibility information of a QTI 2.x item or stimulus as QTI 3.0.1 catalogs, following the
 * 1EdTech "APIP to QTI 3 Migration" guide (migr §2 to §6; card `support`: info§8.38).
 *
 * An `accessElement` points to content; in 3.0 the content points to a `qti-catalog` with
 * `data-catalog-idref`, and each kind of information is a card of that catalog (one card per
 * support). What has no place in QTI 3.0 is reported per part; APIP text without a 3.0 support is
 * kept in an `ext:apip-…` card where the guide allows that (migr §3).
 */
import {
  allowsChild,
  attributesOf,
  QTI_ASI_NAMESPACE,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import type { ApipPart } from './report';

const SSML_NAMESPACE = 'http://www.w3.org/2001/10/synthesis';

/** Called for what was converted (`info`) and for what was left out (`warning`). */
export type ApipNote = (converted: boolean, part: ApipPart, el: XmlElement, path: string) => void;

// ---- reading the APIP block ------------------------------------------------------------------

const elements = (el: XmlElement): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element');
const child = (el: XmlElement | undefined, name: string): XmlElement | undefined =>
  el && elements(el).find((c) => c.name === name);
const children = (el: XmlElement | undefined, name: string): XmlElement[] =>
  el ? elements(el).filter((c) => c.name === name) : [];
const textOf = (el: XmlElement): string =>
  el.children
    .map((c) => (c.kind === 'element' ? textOf(c) : c.kind === 'text' ? c.value : ''))
    .join('');
const textOfChild = (el: XmlElement | undefined, name: string): string | undefined => {
  const c = child(el, name);
  const value = c && textOf(c).trim();
  return value === '' ? undefined : value;
};

// ---- writing 3.0 -----------------------------------------------------------------------------

const element = (
  name: string,
  attributes: Record<string, string> = {},
  content: XmlNode[] = [],
): XmlElement => ({
  kind: 'element',
  name,
  prefix: null,
  ns: QTI_ASI_NAMESPACE,
  namespaces: {},
  attributes,
  children: content,
});
const text = (value: string): XmlNode => ({ kind: 'text', value });
const html = (content: XmlNode[]): XmlElement => element('qti-html-content', {}, content);
const paragraph = (value: string): XmlElement => element('p', {}, [text(value)]);
const textCard = (support: string, value: string): XmlElement =>
  element('qti-card', { support }, [html([paragraph(value)])]);

/** SSML of the APIP block, in the namespace of QTI 3.0 and with one prefix. */
function ssml(el: XmlElement, top = true): XmlElement {
  return {
    ...el,
    prefix: 'ssml',
    ns: SSML_NAMESPACE,
    namespaces: top ? { ssml: SSML_NAMESPACE } : {},
    children: el.children.map((c) => (c.kind === 'element' ? ssml(c, false) : c)),
  };
}

// ---- times -----------------------------------------------------------------------------------

const seconds = (time: string): number => time.split(':').reduce((s, n) => s * 60 + Number(n), 0);
const clock = (total: number): string => {
  const two = (n: number): string => (n < 10 ? `0${String(n)}` : String(n));
  const rest = Math.round((total % 60) * 1000) / 1000;
  return `${two(Math.floor(total / 3600))}:${two(Math.floor(total / 60) % 60)}:${two(rest)}`;
};
/** A media fragment `#t=start,end` (migr §5.3). */
const fragment = (start: string | undefined, end: string | undefined): string =>
  start === undefined && end === undefined ? '' : `#t=${start ?? ''}${end ? `,${end}` : ''}`;

// ---- cards -----------------------------------------------------------------------------------

interface Card {
  readonly part: ApipPart;
  readonly card: XmlElement;
}

/** The recordings of a `spoken` or tactile part, grouped by the kind of voice. */
function recordings(
  files: readonly XmlElement[],
  dropped: (part: ApipPart) => void,
): { voice: string | undefined; hrefs: XmlElement[] }[] {
  const byVoice = new Map<string | undefined, XmlElement[]>();
  for (const file of files) {
    const href = textOfChild(file, 'fileHref');
    if (href === undefined) continue;
    const start = textOfChild(file, 'startTime');
    const duration = textOfChild(file, 'duration');
    const end =
      duration === undefined ? undefined : clock(seconds(start ?? '0') + seconds(duration));
    const voice = textOfChild(file, 'voiceType')?.toLowerCase();
    if (textOfChild(file, 'voiceSpeed') !== undefined) dropped('voice-speed');
    const list = byVoice.get(voice) ?? [];
    list.push(
      element('qti-file-href', { 'mime-type': file.attributes['mimeType'] ?? '' }, [
        text(href + fragment(start, end)),
      ]),
    );
    byVoice.set(voice, list);
  }
  return [...byVoice].map(([voice, hrefs]) => ({ voice, hrefs }));
}

/** `spoken` (migr §5.1.2): the pronunciation is what is read aloud; recordings are entries. */
function spokenCards(spoken: XmlElement, dropped: (part: ApipPart) => void): XmlElement[] {
  const marked = child(spoken, 'textToSpeechPronunciationSSML');
  const pronounced = textOfChild(spoken, 'textToSpeechPronunciation');
  const script = textOfChild(spoken, 'spokenText');
  const plain = pronounced ?? script;
  const content = (): XmlNode[] | undefined =>
    marked ? [...elements(marked).map((e) => ssml(e))] : plain ? [paragraph(plain)] : undefined;
  const audio = recordings(children(spoken, 'audioFileInfo'), dropped);
  const out: XmlElement[] = [];
  const read = content();
  if (audio.length > 0)
    out.push(
      element(
        'qti-card',
        { support: 'spoken' },
        audio.map(({ voice, hrefs }) => {
          const spokenContent = content();
          return element(
            'qti-card-entry',
            {
              'data-reading-type': 'computer-read-aloud',
              ...(voice ? { 'data-recording-source': voice } : {}),
            },
            [...(spokenContent ? [html(spokenContent)] : []), ...hrefs],
          );
        }),
      ),
    );
  else if (read) out.push(element('qti-card', { support: 'spoken' }, [html(read)]));
  // The script of the recording, where it says something else than the pronunciation.
  if (script !== undefined && (marked !== undefined || script !== plain))
    out.push(textCard('ext:apip-spoken-text', script));
  return out;
}

/** `signing` (migr §5.3): one video entry per sign language, ASL (`ase`) the default. */
function signingCard(signing: XmlElement, dropped: (part: ApipPart) => void): XmlElement[] {
  const entries: XmlElement[] = [];
  const seen = new Set<string>();
  for (const file of elements(signing)) {
    const lang =
      file.name === 'signFileASL'
        ? 'ase'
        : file.name === 'signFileSignedEnglish'
          ? 'eng-US'
          : undefined;
    if (lang === undefined) continue;
    if (child(file, 'boneAnimationVideoFile')) dropped('signing-animation');
    const video = child(file, 'videoFileInfo');
    const href = textOfChild(video, 'fileHref');
    if (video === undefined || href === undefined) continue;
    if (seen.has(lang)) {
      dropped('duplicate');
      continue;
    }
    seen.add(lang);
    const src = href + fragment(textOfChild(video, 'startCue'), textOfChild(video, 'endCue'));
    const source = element('source', { src, type: video.attributes['mimeType'] ?? '' });
    entries.push(
      element(
        'qti-card-entry',
        { 'xml:lang': lang, ...(entries.length === 0 ? { default: 'true' } : {}) },
        [html([element('video', { controls: 'controls' }, [source])])],
      ),
    );
  }
  return entries.length > 0 ? [element('qti-card', { support: 'sign-language' }, entries)] : [];
}

/** The cards for the `relatedElementInfo` of one access element, and whether it emphasises. */
function cardsOf(
  related: XmlElement,
  dropped: (part: ApipPart, el: XmlElement) => void,
): { cards: Card[]; emphasis: XmlElement | undefined } {
  const cards: Card[] = [];
  let emphasis: XmlElement | undefined;
  for (const el of elements(related)) {
    const add = (part: ApipPart, made: readonly XmlElement[]): void => {
      for (const card of made) cards.push({ part, card });
    };
    const drop = (part: ApipPart): void => {
      dropped(part, el);
    };
    switch (el.name) {
      case 'spoken':
        add('spoken', spokenCards(el, drop));
        break;
      case 'brailleText': {
        const value = textOfChild(el, 'brailleTextString');
        if (value !== undefined) add('braille', [textCard('braille', value)]);
        break;
      }
      case 'tactileFile': {
        const value = textOfChild(el, 'tactileAudioText');
        const audio = recordings(children(el, 'tactileAudioFile'), drop);
        const content = [
          ...(value !== undefined ? [html([paragraph(value)])] : []),
          ...audio.flatMap((a) => a.hrefs),
        ];
        if (content.length > 0)
          add('tactile', [element('qti-card', { support: 'tactile' }, content)]);
        const dots = textOfChild(el, 'tactileBrailleText');
        if (dots !== undefined) add('tactile', [textCard('ext:apip-tactile-braille', dots)]);
        break;
      }
      case 'signing':
        add('signing', signingCard(el, drop));
        break;
      case 'keyWordTranslation': {
        const seen = new Set<string>();
        const entries = children(el, 'definitionId').flatMap((d): XmlElement[] => {
          const lang = d.attributes['xml:lang'] ?? '';
          const value = textOfChild(d, 'textString');
          if (value === undefined) return [];
          if (seen.has(lang)) {
            drop('duplicate');
            return [];
          }
          seen.add(lang);
          return [element('qti-card-entry', { 'xml:lang': lang }, [html([text(value)])])];
        });
        if (entries.length > 0)
          add('translation', [element('qti-card', { support: 'keyword-translation' }, entries)]);
        break;
      }
      case 'guidance': {
        const learner = textOfChild(child(el, 'languageLearnerSupport'), 'textString');
        if (learner !== undefined) add('guidance', [textCard('linguistic-guidance', learner)]);
        const cognitive = textOfChild(child(el, 'cognitiveGuidanceSupport'), 'textString');
        if (cognitive !== undefined) {
          add('cognitive-guidance', [textCard('ext:apip-cognitive-guidance', cognitive)]);
          drop('cognitive-guidance');
        }
        break;
      }
      case 'keyWordEmphasis':
        emphasis = el;
        break;
      case 'revealAlternativeRepresentation':
        drop('reveal');
        break;
      case 'structuredMask':
        drop('masking');
        break;
      case 'scaffold':
        drop('scaffold');
        break;
      case 'chunk':
        drop('chunk');
        break;
      case 'answerReduction':
        drop('answer-reduction');
        break;
      default:
        drop('other');
    }
  }
  return { cards, emphasis };
}

// ---- finding the content ---------------------------------------------------------------------

interface Target {
  readonly element: XmlElement;
  /** Names from the root down to and including the element (what `allowsChild` takes). */
  readonly trail: readonly string[];
}

function index(root: XmlElement): Map<string, Target> {
  const byId = new Map<string, Target>();
  const walk = (el: XmlElement, above: readonly string[]): void => {
    const trail = [...above, el.name];
    const id = el.attributes['id'];
    if (id !== undefined && !byId.has(id)) byId.set(id, { element: el, trail });
    for (const c of elements(el)) walk(c, trail);
  };
  walk(root, []);
  return byId;
}

const carriesCatalog = (el: XmlElement): boolean => {
  if (el.ns !== QTI_ASI_NAMESPACE) return false;
  const info = attributesOf(el.name);
  return (
    (info?.dataAttributes ?? false) || !!info?.all.some((a) => a.name === 'data-catalog-idref')
  );
};

const BLOCKS = new Set([
  'p',
  'div',
  'li',
  'td',
  'th',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'br',
  'qti-prompt',
  'qti-simple-choice',
]);

/**
 * The `n`-th word (1-based) of an element, wrapped in a span of its own. Only when the word stands
 * in one piece of text and a span may stand there; otherwise `undefined`.
 */
function wrapWord(
  target: Target,
  n: number,
  made: Map<string, XmlElement>,
  key: string,
): Target | undefined {
  const known = made.get(key);
  if (known) return { element: known, trail: [...target.trail, 'span'] };
  let all = '';
  const pieces: { parent: Target; node: XmlNode & { kind: 'text' }; start: number }[] = [];
  const walk = (at: Target): void => {
    for (const c of at.element.children) {
      if (c.kind === 'text') {
        pieces.push({ parent: at, node: c, start: all.length });
        all += c.value;
      } else if (c.kind === 'element') {
        if (BLOCKS.has(c.name)) all += ' ';
        walk({ element: c, trail: [...at.trail, c.name] });
        if (BLOCKS.has(c.name)) all += ' ';
      }
    }
  };
  walk(target);
  const match = [...all.matchAll(/\S+/g)][n - 1];
  if (!match) return undefined;
  const word = match[0].replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || match[0];
  const start = match.index + match[0].indexOf(word);
  const piece = pieces.find(
    (p) => start >= p.start && start + word.length <= p.start + p.node.value.length,
  );
  if (!piece || !allowsChild(piece.parent.trail, 'span')) return undefined;
  const { element: parent } = piece.parent;
  const at = parent.children.indexOf(piece.node);
  const offset = start - piece.start;
  const span = element('span', {}, [text(word)]);
  const before = piece.node.value.slice(0, offset);
  const after = piece.node.value.slice(offset + word.length);
  parent.children.splice(
    at,
    1,
    ...(before ? [text(before)] : []),
    span,
    ...(after ? [text(after)] : []),
  );
  made.set(key, span);
  return { element: span, trail: [...piece.parent.trail, 'span'] };
}

// ---- companion materials ---------------------------------------------------------------------

const MATERIAL_NAMES: Readonly<Record<string, string>> = {
  calculator: 'qti-calculator',
  calculatorType: 'qti-calculator-type',
  calculatorInfo: 'qti-calculator-info',
  description: 'qti-description',
  rule: 'qti-rule',
  ruleSystemSI: 'qti-rule-system-si',
  ruleSystemUS: 'qti-rule-system-us',
  minimumLength: 'qti-minimum-length',
  minorIncrement: 'qti-minor-increment',
  majorIncrement: 'qti-major-increment',
  protractor: 'qti-protractor',
  incrementSI: 'qti-increment-si',
  incrementUS: 'qti-increment-us',
  digitalMaterial: 'qti-digital-material',
  physicalMaterial: 'qti-physical-material',
  fileHref: 'qti-file-href',
};
/** The order of CompanionMaterialsInfoDType. */
const MATERIAL_ORDER = [
  'qti-calculator',
  'qti-rule',
  'qti-protractor',
  'qti-digital-material',
  'qti-physical-material',
];

function material(el: XmlElement): XmlElement {
  const attributes: Record<string, string> = {};
  for (const [name, value] of Object.entries(el.attributes)) {
    if (value === undefined) continue;
    attributes[name === 'mimeType' ? 'mime-type' : name] = value;
  }
  return element(
    MATERIAL_NAMES[el.name] ?? el.name,
    attributes,
    el.name === 'calculatorType'
      ? [text(textOf(el).trim().toLowerCase())]
      : el.children.map((c) => (c.kind === 'element' ? material(c) : c)),
  );
}

// ---- the whole block -------------------------------------------------------------------------

/** Puts `node` among the children of the root before the first of `before`, else at the end. */
function place(root: XmlElement, node: XmlElement, before: readonly string[]): void {
  const at = root.children.findIndex((c) => c.kind === 'element' && before.includes(c.name));
  if (at < 0) root.children.push(node);
  else root.children.splice(at, 0, node);
}

/**
 * Writes the APIP blocks of a source item or stimulus into its converted root: catalogs, the
 * `data-catalog-idref` on the content, emphasis classes and companion materials.
 */
export function applyApip(
  blocks: readonly { el: XmlElement; path: string }[],
  root: XmlElement,
  note: ApipNote,
): void {
  const byId = index(root);
  const ids = new Set(byId.keys());
  const words = new Map<string, XmlElement>();
  const catalogs: XmlElement[] = [];
  const materials: XmlElement[] = [];

  const freeId = (wanted: string): string => {
    let id = wanted;
    for (let n = 1; ids.has(id); n++) id = `${wanted}-catalog${n > 1 ? String(n) : ''}`;
    ids.add(id);
    return id;
  };

  for (const { el: block, path } of blocks) {
    for (const part of elements(block)) {
      const at = `${path}/${part.name}`;
      if (part.name === 'inclusionOrder') note(true, 'order', part, at);
      else if (part.name === 'externalSupplementalAccessibility') note(false, 'lexicon', part, at);
      else if (part.name === 'companionMaterialsInfo') {
        for (const m of elements(part)) {
          if (m.name === 'readingPassage') note(false, 'reading-passage', m, at);
          else if (MATERIAL_NAMES[m.name]) {
            materials.push(material(m));
            note(true, 'materials', m, at);
          } else note(false, 'other', m, at);
        }
      } else if (part.name !== 'accessibilityInfo') note(false, 'other', part, at);
    }

    for (const access of children(child(block, 'accessibilityInfo'), 'accessElement')) {
      const at = `${path}/accessibilityInfo/accessElement`;
      const related = child(access, 'relatedElementInfo');
      if (!related) continue;
      const { cards, emphasis } = cardsOf(related, (p, el) => {
        note(false, p, el, at);
      });
      if (cards.length === 0 && !emphasis) continue;

      // The content it is about. A link that cannot be followed exactly is not guessed at.
      const targets: Target[] = [];
      for (const link of children(access, 'contentLinkInfo')) {
        const ref = link.attributes['qtiLinkIdentifierRef']?.trim();
        let target = ref === undefined ? undefined : byId.get(ref);
        const textLink = child(link, 'textLink');
        if (target && textLink && !child(textLink, 'fullString')) {
          const n = Number(textOfChild(textLink, 'wordLink'));
          target =
            Number.isInteger(n) && n > 0
              ? wrapWord(target, n, words, `${ref ?? ''} ${String(n)}`)
              : undefined;
        }
        if (target && (cards.length === 0 || carriesCatalog(target.element))) targets.push(target);
        else note(false, 'link', link, at);
      }
      if (targets.length === 0) continue;

      if (emphasis) {
        for (const { element: el } of targets) {
          const classes = new Set((el.attributes['class'] ?? '').split(/\s+/).filter(Boolean));
          classes.add('qti-keyword-emphasis');
          el.attributes['class'] = [...classes].join(' ');
        }
        note(true, 'emphasis', emphasis, at);
      }
      if (cards.length === 0) continue;

      // Content that already has a catalog gets the cards there; other targets share one.
      const own = new Set<XmlElement>();
      let shared: XmlElement | undefined;
      for (const { element: el } of targets) {
        const id = el.attributes['data-catalog-idref'];
        const existing = catalogs.find((c) => c.attributes['id'] === id);
        if (existing) own.add(existing);
        else {
          if (!shared) {
            shared = element('qti-catalog', {
              id: freeId(access.attributes['identifier'] ?? 'apip'),
            });
            catalogs.push(shared);
          }
          el.attributes['data-catalog-idref'] = shared.attributes['id'] ?? '';
          own.add(shared);
        }
      }
      for (const catalog of own) {
        const taken = new Set(elements(catalog).map((c) => c.attributes['support']));
        for (const { part, card } of cards) {
          if (taken.has(card.attributes['support'])) note(false, 'duplicate', access, at);
          else {
            catalog.children.push(card);
            // Cognitive guidance is only kept, not converted: it is already reported.
            if (part !== 'cognitive-guidance') note(true, part, access, at);
          }
        }
      }
    }
  }

  if (materials.length > 0) {
    let info = elements(root).find((c) => c.name === 'qti-companion-materials-info');
    if (!info) {
      info = element('qti-companion-materials-info');
      place(root, info, ['qti-stylesheet', 'qti-item-body', 'qti-stimulus-body']);
    }
    const all = [...elements(info), ...materials];
    const rank = (e: XmlElement): number => MATERIAL_ORDER.indexOf(e.name);
    info.children = all.sort((a, b) => rank(a) - rank(b));
  }
  const filled = catalogs.filter((c) => c.children.length > 0);
  if (filled.length > 0)
    place(root, element('qti-catalog-info', {}, filled), [
      'qti-response-processing',
      'qti-modal-feedback',
    ]);
}
