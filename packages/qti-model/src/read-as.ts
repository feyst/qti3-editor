import type { ModelMessage } from './messages';
import { MATHML_NAMESPACE, QTI_ASI_NAMESPACE } from './namespaces';
import { buildPaths, pathToString } from './validation/path';
import type { XmlElement, XmlNode } from './xml/nodes';
import { resolveItemIncludes, type IncludeOptions } from './xinclude';
import { parseXsBoolean } from './model';

/**
 * `readAs`: what one student gets from an item, given the supports that student uses, and what
 * a read-aloud voice says (ADR 0043). One function for the editor, "Simulate PNP" and the
 * preview. It reads the parsed XML tree; it does not look at the editor's own state.
 *
 * Spec sources:
 * - info§5.20.8 `data-catalog-idref`, info§5.28 (`qti-catalog`, `qti-card`, `qti-card-entry`):
 *   the catalog of an element gives its alternatives, per support.
 * - info§5.20.9 `data-qti-suppress-tts` (SuppressTTSEnum, info§8.34): `computer-read-aloud`,
 *   `screen-reader`, `all`. "Sub-elements should NOT contradict higher-level elements": a
 *   suppression is inherited, a child cannot switch it off (see {@link suppressConflicts}).
 *   The content stays visible; only the voice skips it.
 * - info§5.20.10 and `data-ssml` 1.0: `data-ssml` is JSON in an attribute. All four ways of
 *   writing it (single quotes, `&quot;`, hex and decimal character references) give the same
 *   attribute value after XML parsing, so one `JSON.parse` reads them all. Keys: `sub`, `say-as`,
 *   `phoneme`, `prosody`, `break`.
 * - ARIA: for a screen reader `aria-label` replaces the content (the accessible name, e.g. the
 *   spans `aria-label="A, "` of the official example qti3-choice-aria-mathml-catalog) and
 *   `aria-hidden="true"` is skipped; the computer read-aloud voice reads the text as written.
 * - ADR 0039/0043 nr. 4: the pronunciation of a formula comes from a `spoken` card, or else from
 *   the MathML `alttext`, never from `data-ssml` on the formula; without both, its token text.
 * - info§5.28 card `support` `spoken`: other words for the read-aloud voice (not a screen reader).
 * - info§7.x `qti-keyword-emphasis`: class of emphasised keywords.
 */

export type ReadAsReader = 'computer-read-aloud' | 'screen-reader';

export interface ReadAsOptions extends IncludeOptions {
  /** Which kind of reader the student uses; none means "reads the page", no voice. */
  readonly reader?: ReadAsReader;
  /** Card `support` names the student uses (`glossary-on-screen`, `sign-language`, `ext:…`). */
  readonly supports?: readonly string[];
  /** Preferred language of card entries (`xml:lang`); then the `default` entry, then the first. */
  readonly lang?: string;
  /** Keyword emphasis switched on (class `qti-keyword-emphasis`). */
  readonly keywordEmphasis?: boolean;
  /** Report the tools of `qti-companion-materials-info` (calculator, ruler, ...). */
  readonly tools?: boolean;
}

export interface ReadAsCard {
  readonly support: string;
  readonly text: string;
  readonly file: string;
  /** `xml:lang` of the entry that was picked, `''` if none. */
  readonly lang: string;
  /** The language of the text: its own `xml:lang`, else that of the entry or the card (info§5.63.1). */
  readonly textLang: string;
  /** The words the card belongs to; `''` when it belongs to the whole block. */
  readonly word: string;
}

export type ReadAsSegment =
  | {
      readonly kind: 'text';
      readonly text: string;
      /** `prosody` rate of data-ssml (`slow`, `fast`, `80%`, ...), when set around this text. */
      readonly rate?: string;
      /** `phoneme` of data-ssml around this text. */
      readonly phoneme?: { readonly ph: string; readonly alphabet?: string };
      /** The language of these words when they come from a `spoken` card (info§5.63.1). */
      readonly lang?: string;
    }
  | {
      readonly kind: 'pause';
      /** `break` of data-ssml: a strength (`weak`..`x-strong`) and/or a CSS time (`500ms`). */
      readonly strength?: string;
      readonly time?: string;
    };

export interface ReadAsBlock {
  readonly index: number;
  readonly element: XmlElement;
  /** Stable path of the block element, as in {@link ReadAsChange.path}. */
  readonly path: string;
  /** What the voice says, whitespace normalised. `''` without a reader or when all is quiet. */
  readonly spoken: string;
  /**
   * The same speech in pieces, for a voice that takes rate and pauses: text with the `prosody`
   * rate and `phoneme` of the data-ssml around it, and the pauses of `break`. `spoken` is the
   * flat text of these, `' … '` for a pause.
   */
  readonly segments: readonly ReadAsSegment[];
  readonly cards: readonly ReadAsCard[];
  /** The block itself is not read by this reader. */
  readonly quietBlock: boolean;
  /** Parts (their text) inside the block that this reader skips. */
  readonly quiet: readonly string[];
}

/** A thing that differs for this student; `code` + `params` are translated by the UI (ADR 0002). */
export interface ReadAsChange extends ModelMessage {
  readonly block: number;
  /**
   * Stable path of the element the change belongs to, in the text form of the validation paths
   * (`/qti-assessment-item[1]/qti-item-body[1]/p[2]/span[1]`, 1-based, relative to the root given
   * to `readAs`; `resolvePath` finds it again). It survives edits elsewhere in the body, unlike
   * `block`, the index in the body. For a word inside a block it is the element of that word.
   */
  readonly path: string;
  /** Path of the top-level block of the body, `''` for a change that is not in a block (tools). */
  readonly blockPath: string;
}

export interface ReadAsTool {
  readonly kind: 'calculator' | 'ruler' | 'protractor' | 'digital-material' | 'physical-material';
  readonly detail: string;
}

export interface ReadAsResult {
  readonly blocks: readonly ReadAsBlock[];
  readonly changes: readonly ReadAsChange[];
  readonly tools: readonly ReadAsTool[];
}

const elementsOf = (e: XmlElement): XmlElement[] =>
  e.children.filter((c): c is XmlElement => c.kind === 'element');

const textOf = (n: XmlNode): string =>
  n.kind === 'text' ? n.value : n.kind === 'element' ? n.children.map(textOf).join('') : '';

const clean = (s: string): string => s.replace(/\s+/g, ' ').trim();

interface Card {
  support: string;
  text: string;
  file: string;
  lang: string;
  textLang: string;
}

function readCatalogs(
  root: XmlElement,
  lang: string,
  reader: ReadAsReader | undefined,
): Map<string, Card[]> {
  const out = new Map<string, Card[]>();
  // A `qti-catalog-info` sits in the item and in rubric blocks and the like (info§5.28: the
  // catalog is in the same item as the content that points to it).
  const infos: XmlElement[] = [];
  const find = (e: XmlElement): void => {
    for (const c of elementsOf(e)) {
      if (c.name === 'qti-catalog-info') infos.push(c);
      else find(c);
    }
  };
  find(root);
  for (const info of infos) {
    for (const cat of elementsOf(info).filter((e) => e.name === 'qti-catalog')) {
      const id = cat.attributes['id'];
      if (id === undefined) continue;
      const cards = elementsOf(cat)
        .filter((c) => c.name === 'qti-card')
        .flatMap((card): Card[] => {
          // An entry with `data-reading-type` is for that reader only (impl§5.1.1, the "spoken"
          // support with reading-type computer-read-aloud); one without applies to every reader.
          const all = elementsOf(card).filter((e) => e.name === 'qti-card-entry');
          const own = all.filter((e) => e.attributes['data-reading-type'] === reader);
          const entries =
            own.length > 0
              ? own
              : all.filter((e) => e.attributes['data-reading-type'] === undefined);
          const pick =
            entries.find((e) => lang !== '' && e.attributes['xml:lang'] === lang) ??
            entries.find((e) => parseXsBoolean(e.attributes['default']) === true) ??
            entries[0];
          // Entries that are all for another reader: this card gives this reader nothing.
          if (all.length > 0 && !pick) return [];
          const src = pick ?? card;
          const file = elementsOf(src).find((e) => e.name === 'qti-file-href');
          const html = elementsOf(src).find((e) => e.name === 'qti-html-content');
          return [
            {
              support: card.attributes['support'] ?? '',
              text: html ? clean(textOf(html)) : '',
              file: file ? clean(textOf(file)) : '',
              lang: pick?.attributes['xml:lang'] ?? '',
              textLang:
                html?.attributes['xml:lang'] ??
                pick?.attributes['xml:lang'] ??
                card.attributes['xml:lang'] ??
                '',
            },
          ];
        });
      out.set(id, [...(out.get(id) ?? []), ...cards]);
    }
  }
  return out;
}

interface Ssml {
  sub?: { alias?: string };
  'say-as'?: { 'interpret-as'?: string };
  phoneme?: { ph?: string; alphabet?: string };
  prosody?: { rate?: string };
  break?: { strength?: string; time?: string };
}

/** `data-ssml` in any of its four notations; invalid JSON is treated as absent (SSML-01 reports it). */
export function parseDataSsml(value: string | undefined): Ssml {
  if (value === undefined) return {};
  try {
    const v: unknown = JSON.parse(value);
    return v !== null && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

/** The suppressed readers of a `data-qti-suppress-tts` value. */
const suppressed = (value: string | undefined): readonly ReadAsReader[] =>
  value === 'all'
    ? ['computer-read-aloud', 'screen-reader']
    : value === 'computer-read-aloud' || value === 'screen-reader'
      ? [value]
      : [];

/** Normalises the white space of the text pieces, merges equal neighbours, drops empty ones. */
function tidy(segs: readonly ReadAsSegment[]): ReadAsSegment[] {
  const out: ReadAsSegment[] = [];
  for (const g of segs) {
    if (g.kind === 'pause') {
      out.push(g);
      continue;
    }
    const text = g.text.replace(/\s+/g, ' ');
    const last = out.at(-1);
    if (
      last?.kind === 'text' &&
      last.rate === g.rate &&
      last.lang === g.lang &&
      last.phoneme?.ph === g.phoneme?.ph &&
      last.phoneme?.alphabet === g.phoneme?.alphabet
    ) {
      out[out.length - 1] = { ...last, text: last.text + text };
    } else out.push({ ...g, text });
  }
  const first = out[0];
  if (first?.kind === 'text') out[0] = { ...first, text: first.text.trimStart() };
  const end = out.at(-1);
  if (end?.kind === 'text') out[out.length - 1] = { ...end, text: end.text.trimEnd() };
  return out.filter((g) => g.kind === 'pause' || g.text !== '');
}

export function readAs(document: XmlElement, options: ReadAsOptions = {}): ReadAsResult {
  const root = resolveItemIncludes(document, options);
  const reader = options.reader;
  const supports = new Set(options.supports ?? []);
  const catalogs = readCatalogs(root, options.lang ?? '', reader);
  const body = elementsOf(root).find((e) => e.name === 'qti-item-body');
  const changes: ReadAsChange[] = [];
  const blocks: ReadAsBlock[] = [];
  const paths = buildPaths(root);
  const pathOf = (el: XmlElement): string => {
    const steps = paths.get(el);
    return steps ? pathToString({ steps }) : '';
  };

  (body ? elementsOf(body) : []).forEach((top, index) => {
    const cards: ReadAsCard[] = [];
    const quiet: string[] = [];
    const segs: ReadAsSegment[] = [];
    let quietBlock = false;
    const noteAt = (
      el: XmlElement,
      code: string,
      params: Record<string, string | number> = {},
    ): void => {
      changes.push({ code, params, block: index, path: pathOf(el), blockPath: pathOf(top) });
    };

    interface Style {
      rate?: string;
      phoneme?: { ph: string; alphabet?: string };
      lang?: string;
    }
    const say = (text: string, style: Style): void => {
      segs.push({
        kind: 'text',
        text,
        ...(style.rate !== undefined ? { rate: style.rate } : {}),
        ...(style.phoneme ? { phoneme: style.phoneme } : {}),
        ...(style.lang ? { lang: style.lang } : {}),
      });
    };
    const walk = (e: XmlElement, quietAbove: boolean, style: Style): void => {
      if (e.name === 'qti-catalog-info') return; // the alternatives are not part of the page
      const note = (code: string, params: Record<string, string | number> = {}): void => {
        noteAt(e, code, params);
      };
      const a = e.attributes;
      const off =
        quietAbove ||
        (reader !== undefined && suppressed(a['data-qti-suppress-tts']).includes(reader)) ||
        // A screen reader skips what is aria-hidden (the computer voice reads the text anyway).
        (reader === 'screen-reader' && a['aria-hidden'] === 'true');
      const word = clean(textOf(e));
      const ariaLabel = (attrs: XmlElement['attributes']): string | undefined => {
        const l = attrs['aria-label'];
        return reader === 'screen-reader' && l !== undefined && l.trim() !== '' ? l : undefined;
      };
      const own = (catalogs.get(a['data-catalog-idref'] ?? '') ?? []).filter((k) =>
        supports.has(k.support),
      );
      for (const k of own) {
        cards.push({ ...k, word: e === top ? '' : word });
        note(e === top ? 'readas.card' : 'readas.card-word', {
          support: k.support,
          word: e === top ? '' : word,
          file: k.file,
          text: k.text,
        });
      }
      if (
        options.keywordEmphasis === true &&
        /(^|\s)qti-keyword-emphasis(\s|$)/.test(a['class'] ?? '')
      ) {
        note('readas.emphasis', { word });
      }
      if (reader === undefined) {
        for (const c of elementsOf(e)) walk(c, off, style);
        return;
      }
      if (off && !quietAbove) {
        if (e === top) quietBlock = true;
        else quiet.push(word);
        note('readas.not-read', { word: e === top ? '' : word });
      }
      if (off) return;
      if (e.ns === MATHML_NAMESPACE && e.name === 'math') {
        // A spoken card is for every reader unless its entry names one (ADR 0039, readCatalogs).
        const card = own.find((k) => k.support === 'spoken');
        const label = ariaLabel(a);
        const said = card?.text ?? label ?? a['alttext'] ?? word;
        say(` ${said} `, card ? { ...style, lang: card.textLang } : style);
        note('readas.formula', {
          source: card
            ? 'spoken-card'
            : label !== undefined
              ? 'aria-label'
              : a['alttext'] !== undefined
                ? 'alttext'
                : 'tokens',
          text: said,
        });
        return;
      }
      if (e.name === 'img' && e.ns === QTI_ASI_NAMESPACE) {
        const alt = a['alt'];
        if (alt === undefined || alt === '') note('readas.image-skipped');
        else say(` ${alt} `, style);
        return;
      }
      const spokenCard = own.find((k) => k.support === 'spoken');
      if (spokenCard) {
        say(` ${spokenCard.text} `, { ...style, lang: spokenCard.textLang });
        note('readas.spoken-card', { word, text: spokenCard.text });
        return;
      }
      // A screen reader says the accessible name instead of the content (ARIA aria-label).
      const label = ariaLabel(a);
      if (label !== undefined) {
        say(label, style);
        note('readas.aria-label', { word, label });
        return;
      }
      const s = parseDataSsml(a['data-ssml']);
      const alias = s.sub?.alias;
      const interpret = s['say-as']?.['interpret-as'];
      const inner: Style = {
        ...style,
        ...(s.prosody?.rate !== undefined ? { rate: s.prosody.rate } : {}),
        ...(s.phoneme?.ph !== undefined
          ? {
              phoneme: {
                ph: s.phoneme.ph,
                ...(s.phoneme.alphabet !== undefined ? { alphabet: s.phoneme.alphabet } : {}),
              },
            }
          : {}),
      };
      if (alias !== undefined) {
        say(alias, inner);
        note('readas.say-sub', { word, alias });
      } else if (interpret === 'characters' || interpret === 'spell-out') {
        say(word.split('').join(' '), inner);
        note('readas.say-as', { word, as: interpret });
      } else {
        if (interpret !== undefined) note('readas.say-as', { word, as: interpret });
        if (s.phoneme?.ph !== undefined) note('readas.say-phoneme', { word, ph: s.phoneme.ph });
        if (s.prosody?.rate !== undefined) note('readas.say-rate', { word, rate: s.prosody.rate });
        for (const c of e.children) {
          if (c.kind === 'text') say(c.value, inner);
          else if (c.kind === 'element') walk(c, off, inner);
        }
      }
      if (s.break !== undefined) {
        segs.push({
          kind: 'pause',
          ...(s.break.strength !== undefined ? { strength: s.break.strength } : {}),
          ...(s.break.time !== undefined ? { time: s.break.time } : {}),
        });
        note('readas.pause', { word, strength: s.break.strength ?? '', time: s.break.time ?? '' });
      }
    };
    walk(top, false, {});
    const segments = tidy(segs);
    const spoken = clean(segments.map((g) => (g.kind === 'text' ? g.text : ' … ')).join(''));
    blocks.push({
      index,
      element: top,
      path: pathOf(top),
      spoken,
      segments,
      cards,
      quietBlock,
      quiet,
    });
  });

  const tools: ReadAsTool[] = [];
  if (options.tools === true) {
    const cm = elementsOf(root).find((e) => e.name === 'qti-companion-materials-info');
    for (const t of cm ? elementsOf(cm) : []) {
      const kind =
        t.name === 'qti-calculator'
          ? 'calculator'
          : t.name === 'qti-rule'
            ? 'ruler'
            : t.name === 'qti-protractor'
              ? 'protractor'
              : t.name === 'qti-digital-material'
                ? 'digital-material'
                : t.name === 'qti-physical-material'
                  ? 'physical-material'
                  : undefined;
      if (kind === undefined) continue;
      const first = elementsOf(t)[0];
      tools.push({ kind, detail: clean(textOf(first ?? t)) });
      changes.push({
        code: 'readas.tool',
        block: -1,
        params: { kind },
        path: pathOf(t),
        blockPath: '',
      });
    }
  }
  return { blocks, changes, tools };
}

export interface SuppressConflict {
  readonly element: XmlElement;
  readonly value: string;
  readonly ancestor: XmlElement;
  readonly ancestorValue: string;
}

const SUPPRESS_READERS: Readonly<Record<string, readonly string[]>> = {
  all: ['computer-read-aloud', 'screen-reader'],
  'computer-read-aloud': ['computer-read-aloud'],
  'screen-reader': ['screen-reader'],
};

/**
 * info§5.20.9: "Sub-elements should NOT contradict higher-level elements on whether the content
 * should be read or not read out loud." Suppression is inherited (ADR 0048, rule TTS-01): every
 * value turns reading off for a kind of reader, and none turns it back on. An element contradicts
 * when its value does not cover all readers that its ancestors together already suppress
 * (`screen-reader` under `all`, one reader under another). `all` under one reader is a
 * refinement, not a contradiction. `ancestorValue` is the readers suppressed above (`all` for
 * both); `ancestor` is the nearest ancestor with a value. Unknown values are not judged (XSD).
 */
export function suppressConflicts(root: XmlElement): SuppressConflict[] {
  const out: SuppressConflict[] = [];
  const walk = (
    e: XmlElement,
    above: { el: XmlElement; readers: ReadonlySet<string> } | undefined,
  ): void => {
    const v = e.attributes['data-qti-suppress-tts'];
    const readers = v === undefined ? undefined : SUPPRESS_READERS[v];
    let next = above;
    if (v !== undefined && readers) {
      if (above && ![...above.readers].every((r) => readers.includes(r))) {
        out.push({
          element: e,
          value: v,
          ancestor: above.el,
          ancestorValue: above.readers.size > 1 ? 'all' : ([...above.readers][0] ?? ''),
        });
      }
      next = { el: e, readers: new Set([...(above?.readers ?? []), ...readers]) };
    }
    for (const c of elementsOf(e)) walk(c, next);
  };
  walk(root, undefined);
  return out;
}

/** English texts for the `readas.*` codes (same pattern as the other message tables). */
export const readAsMessagesEn: Readonly<Record<string, string>> = {
  'readas.card': 'The block gets an alternative ({support}).',
  'readas.card-word': '"{word}" gets an alternative ({support}).',
  'readas.emphasis': '"{word}" is emphasised.',
  'readas.not-read': 'Not read aloud: "{word}".',
  'readas.formula': 'The equation is read as "{text}" (from {source}).',
  'readas.image-skipped': 'An image without a description is skipped.',
  'readas.spoken-card': 'For "{word}" the voice reads "{text}".',
  'readas.aria-label': 'A screen reader says "{label}" for "{word}".',
  'readas.say-sub': '"{word}" is said as "{alias}".',
  'readas.say-as': '"{word}" is said as {as}.',
  'readas.say-phoneme': '"{word}" is said in the sounds /{ph}/.',
  'readas.say-rate': '"{word}" is said at rate {rate}.',
  'readas.pause': 'A pause after "{word}".',
  'readas.tool': 'The student gets a {kind}.',
};
